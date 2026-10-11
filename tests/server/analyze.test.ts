import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  body: {} as unknown,
  user: vi.fn(),
  quota: vi.fn(),
  generate: vi.fn(),
  logError: vi.fn(),
}));

vi.mock("@google/generative-ai", () => ({
  GoogleGenerativeAI: class {
    getGenerativeModel() {
      return { generateContent: mocks.generate };
    }
  },
}));
vi.mock("../../server/utils/strava-user", () => ({ requireStravaUser: mocks.user }));
vi.mock("../../server/utils/firebase", () => ({ firebaseAdmin: () => ({ db: {} }) }));
vi.mock("../../server/utils/analysis-quota", () => ({ consumeAnalysisQuota: mocks.quota }));
vi.mock("../../server/utils/logger", () => ({ createLogger: () => ({ error: mocks.logError }) }));

const activity = {
  distance: 5000,
  moving_time: 1500,
  elapsed_time: 1600,
  start_date: "2026-10-01T10:00:00Z",
  sport_type: "Run",
  average_heartrate: 150,
  max_heartrate: 170,
  total_elevation_gain: 42,
};

function validRequest(overrides: Record<string, unknown> = {}) {
  return { activities: [activity], description: "Easy week", days: 3, distance: "10km", ...overrides };
}

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  mocks.body = validRequest();
  mocks.user.mockResolvedValue({ uid: "strava:42" });
  mocks.quota.mockResolvedValue(undefined);
  mocks.generate.mockResolvedValue({ response: { text: () => "<h3>Plan</h3>" } });
  vi.stubGlobal("defineEventHandler", (handler: unknown) => handler);
  vi.stubGlobal("readBody", () => mocks.body);
  vi.stubGlobal("createError", (value: object) => Object.assign(new Error("Request failed"), value));
  vi.stubGlobal("useRuntimeConfig", () => ({ googleApiKey: "test-key" }));
});

async function handler() {
  return (await import("../../server/api/analyze.post")).default;
}

describe("Analysis endpoint", () => {
  it("requires a verified Strava user before processing a request", async () => {
    mocks.user.mockRejectedValueOnce(Object.assign(new Error("Unauthorized"), { statusCode: 401 }));
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 401 });
    expect(mocks.quota).not.toHaveBeenCalled();
  });

  it("rejects payloads over the 1 MB limit", async () => {
    mocks.body = validRequest({ description: "x".repeat(1_000_001) });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 413 });
    expect(mocks.quota).not.toHaveBeenCalled();
  });

  it("rejects invalid activities and inconsistent training preferences", async () => {
    mocks.body = validRequest({
      activities: [{ ...activity, distance: -1 }],
      selectedDays: ["monday", "monday"],
      longRunDay: "sunday",
      trainingGoal: "unsupported",
    });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 400 });
    expect(mocks.quota).not.toHaveBeenCalled();
  });

  it("rejects a day count that disagrees with selected training days", async () => {
    mocks.body = validRequest({ days: 3, selectedDays: ["monday", "wednesday"] });
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 400 });
  });

  it("normalizes activities, consumes quota, and returns Gemini output", async () => {
    mocks.body = validRequest({
      selectedDays: ["monday", "wednesday", "saturday"],
      longRunDay: "saturday",
      trainingGoal: "race",
    });
    await expect((await handler())({} as never)).resolves.toEqual({ analysis: "<h3>Plan</h3>" });
    expect(mocks.quota).toHaveBeenCalledWith({}, "strava:42");
    const contents = mocks.generate.mock.calls[0]![0].contents;
    expect(contents[0].parts[0].text).toContain("Przygotowanie do zawodów");
    expect(contents[1].parts[0].text).toContain('"distanceKm":5');
  });

  it("propagates a quota rejection without invoking Gemini", async () => {
    mocks.quota.mockRejectedValueOnce(Object.assign(new Error("Rate limited"), { statusCode: 429 }));
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 429 });
    expect(mocks.generate).not.toHaveBeenCalled();
  });

  it("maps a Gemini failure to a safe provider error", async () => {
    mocks.generate.mockRejectedValueOnce(new Error("Provider unavailable"));
    await expect((await handler())({} as never)).rejects.toMatchObject({ statusCode: 502 });
    expect(mocks.logError).toHaveBeenCalledWith("Gemini API error", { message: "Provider unavailable" });
  });
});