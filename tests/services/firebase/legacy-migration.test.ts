import { describe, expect, it } from "vitest";
import { legacyAnalysisId, readLegacyData } from "~/services/firebase/legacy-migration";

describe("Legacy Firestore import", () => {
  it("assigns deterministic IDs when legacy analyses have no ID", async () => {
    const entry = { date: "2026-10-11", analysis: "Polski plan" };
    expect(await legacyAnalysisId(entry)).toBe(await legacyAnalysisId({ ...entry }));
    expect(await legacyAnalysisId({ ...entry, analysis: "Inny plan" })).not.toBe(await legacyAnalysisId(entry));
    expect(await legacyAnalysisId({ ...entry, id: "existing" })).toBe("existing");
  });
  it("does not mutate or delete the backup and rejects malformed JSON", () => {
    const backup = { getItem: (key: string) => key === "strava_activities" ? "[]" : '[{"date":"2026-10-11","analysis":"Plan"}]' };
    expect(readLegacyData(backup).analyses).toHaveLength(1);
    expect(() => readLegacyData({ getItem: () => "{bad" })).toThrow();
    expect(() => readLegacyData({ getItem: () => "{}" })).toThrow();
    expect(readLegacyData(backup).analyses).toHaveLength(1);
  });
});
