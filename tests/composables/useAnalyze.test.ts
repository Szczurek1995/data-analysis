import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAnalyze } from "../../app/composables/useAnalyze";
import type { ActivityModel } from "#shared/types/domain";

const fetch = vi.fn();
const activity = {
  id: 42,
  name: "Private activity name",
  sport_type: "TrailRun",
  type: "Run",
  start_date: "2026-10-01T10:00:00Z",
  distance: 5000,
  moving_time: 1500,
  elapsed_time: 1600,
  average_heartrate: 145,
  max_heartrate: 180,
  total_elevation_gain: 100,
  athlete: { id: 123 },
  start_latlng: [49, 20],
  map: { summary_polyline: "private route" },
  device_name: "Watch",
  kudos_count: 10,
};

beforeEach(() => {
  fetch.mockReset().mockResolvedValue({ analysis: "<h3>Plan</h3>" });
  vi.stubGlobal("$fetch", fetch);
});
afterEach(() => vi.unstubAllGlobals());

describe("Analysis activity payload", () => {
  it('passes cancellation to the request and does not retry an aborted fetch', async () => {
    const controller = new AbortController();
    fetch.mockImplementationOnce((_url: string, options: { signal: AbortSignal }) => new Promise((_, reject) => {
      options.signal.addEventListener('abort', () => reject(new DOMException('Cancelled', 'AbortError')), { once: true });
    }));
    const result = useAnalyze().analyze([activity], { mode: 'latest', limit: 1 }, undefined, undefined, undefined, undefined, undefined, undefined, undefined, false, undefined, undefined, undefined, controller.signal);
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ signal: controller.signal, retry: 0 });
    controller.abort();
    expect((await result).error).toMatchObject({ name: 'AbortError' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('sends the explicit AI selection and returns backend model metadata', async () => {
    const ai = { provider: 'openai', model: 'gpt-6-luna' } as const;
    fetch.mockResolvedValueOnce({ analysis: '<p>Plan</p>', ai: { ...ai, model: 'resolved-model' } });
    const result = await useAnalyze().analyze([activity], { mode: 'latest', limit: 1 }, undefined, undefined, undefined, undefined, undefined, undefined, undefined, false, undefined, ai);
    expect(fetch.mock.calls[0]?.[1].body.ai).toEqual(ai);
    expect(result.data?.ai?.model).toBe('resolved-model');
  });
  it('requests next week as a structured multisport plan without sending client notes or private activity data', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-28T12:00:00Z'));
    try {
      await useAnalyze().analyze([activity, { ...activity, id: 43, type: 'Ride', sport_type: 'Ride' }], { mode: 'latest', limit: 2 }, undefined, undefined, 3, '10km', undefined, undefined, 'endurance', true);
      const body = fetch.mock.calls[0]![1].body;
      expect(body.structuredPlan).toBe(true);
      expect(body.planningWeek).toEqual({ start: '2026-11-02', end: '2026-11-08' });
      expect(body.trainingContextRange).toEqual({ start: '2026-10-01', end: '2026-10-01' });
      expect(body.activities).toHaveLength(2);
      expect(Object.keys(body.activities[0])).toHaveLength(7);
      expect(JSON.stringify(body)).not.toContain('Private activity name');
    } finally { vi.useRealTimers(); }
  });
  it("sends exactly seven fields without mutating source activity records", async () => {
    const source = [activity];
    const original = structuredClone(source);
    const selection = { mode: "latest", limit: 1 } as const;
    await useAnalyze().analyze(source, selection, "Easy week");
    expect(fetch).toHaveBeenCalledWith("/api/analyze", expect.objectContaining({
      body: expect.objectContaining({
        activities: [{
          sport_type: "TrailRun",
          start_date: activity.start_date,
          distance: 5000,
          moving_time: 1500,
          elapsed_time: 1600,
          average_heartrate: 145,
          total_elevation_gain: 100,
        }],
        activitySelection: selection,
        description: "Easy week",
      }),
    }));
    expect(source).toEqual(original);
  });

  it("falls back to type and sends null for unavailable optional measurements", async () => {
    const legacy = { ...activity, sport_type: undefined, average_heartrate: undefined, total_elevation_gain: undefined };
    await useAnalyze().analyze([legacy as unknown as ActivityModel], { mode: "latest", limit: 1 });
    const sent = fetch.mock.calls[0]![1].body.activities[0];
    expect(sent.sport_type).toBe("Run");
    expect(sent.average_heartrate).toBeNull();
    expect(sent.total_elevation_gain).toBeNull();
    expect(Object.keys(sent)).toHaveLength(7);
  });

  it("preserves zero-valued measurements", async () => {
    await useAnalyze().analyze([{ ...activity, average_heartrate: 0, total_elevation_gain: 0 }], { mode: "latest", limit: 1 });
    const sent = fetch.mock.calls[0]![1].body.activities[0];
    expect(sent.average_heartrate).toBe(0);
    expect(sent.total_elevation_gain).toBe(0);
  });
});
