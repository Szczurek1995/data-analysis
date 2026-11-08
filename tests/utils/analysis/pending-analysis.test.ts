import { describe, expect, it, vi } from "vitest";
import { createPendingAnalysis } from "../../../app/utils/analysis/pending-analysis";
import type { AnalysisEntry } from "#shared/types/domain";
function storage() {
  const entries = new Map<string, string>();
  return { get length() { return entries.size; }, key: (index: number) => [...entries.keys()][index] ?? null, getItem: (key: string) => entries.get(key) ?? null, setItem: (key: string, value: string) => { entries.set(key, value); }, removeItem: (key: string) => { entries.delete(key); } };
}
const draft: AnalysisEntry = { id: "stable-id", attemptId: 'original-attempt', date: "2026-10-11", analysis: "<p>Polski plan</p>", description: "Original preferences", selectedDays: ["monday"], ai: { provider: 'openai', model: 'gpt-6-luna' } };
describe("Pending analysis recovery", () => {
  it("clears only analysis drafts even before account initialization", () => {
    const session = storage();
    session.setItem("strava_pending_analysis:strava:42", JSON.stringify(draft));
    session.setItem("strava_pending_analysis:strava:99", JSON.stringify(draft));
    session.setItem("unrelated", "keep");
    const pending = createPendingAnalysis(session);
    pending.logout();
    expect(session.length).toBe(1);
    expect(session.getItem("unrelated")).toBe("keep");
  });
  it("recovers the same ID after reload and isolates accounts", () => {
    const session = storage();
    const first = createPendingAnalysis(session);
    first.activate("strava:42");
    first.remember(draft);
    const reloaded = createPendingAnalysis(session);
    reloaded.activate("strava:99");
    expect(reloaded.entry.value).toBeNull();
    reloaded.activate("strava:42");
    expect(reloaded.entry.value).toEqual(draft);
    reloaded.clear();
    const afterSave = createPendingAnalysis(session);
    afterSave.activate("strava:42");
    expect(afterSave.entry.value).toBeNull();
  });
  it("keeps an immutable copy of preferences", () => {
    const pending = createPendingAnalysis(storage());
    pending.activate("strava:42");
    const input = { ...draft, selectedDays: [...draft.selectedDays!] };
    pending.remember(input);
    input.description = "Changed";
    input.selectedDays.push("friday");
    expect(pending.entry.value).toEqual(draft);
  });
  it("blocks duplicate operations across navigation and invalidates old account completions", () => {
    const pending = createPendingAnalysis(storage());
    pending.activate("strava:42");
    const first = pending.begin()!;
    expect(pending.begin()).toBeNull();
    pending.activate("strava:99");
    const second = pending.begin()!;
    expect(first.isCurrent()).toBe(false);
    first.finish();
    expect(pending.busy.value).toBe(true);
    second.finish();
    expect(pending.busy.value).toBe(false);
  });
  it("retains drafts after failed saves and retries the same document", async () => {
    const pending = createPendingAnalysis(storage());
    pending.activate("strava:42");
    pending.remember(draft);
    const save = vi.fn().mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce(undefined);
    const first = pending.begin()!;
    await expect(save(pending.entry.value)).rejects.toThrow("Offline");
    first.finish();
    expect(pending.entry.value?.id).toBe(draft.id);
    const retry = pending.begin()!;
    await save(pending.entry.value);
    pending.clear();
    retry.finish();
    expect(save.mock.calls.map((call) => call[0].id)).toEqual([draft.id, draft.id]);
    expect(pending.entry.value).toBeNull();
  });
  it("handles unavailable and malformed storage without losing an in-memory draft", () => {
    const pending = createPendingAnalysis({ getItem: () => "invalid JSON", setItem: () => { throw new Error("Blocked"); }, removeItem: () => { throw new Error("Blocked"); } });
    pending.activate("strava:42");
    pending.remember(draft);
    expect(pending.entry.value).toEqual(draft);
    pending.clear();
    pending.activate(null);
    expect(pending.entry.value).toBeNull();
  });
});
