import { beforeEach, describe, expect, it, vi } from "vitest";
import { collectActivityPages } from "../../server/utils/strava-pagination";
import type { ActivityModel } from "../../app/utils/types/types";

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), get: vi.fn(), query: {}, user: vi.fn() }));
vi.mock("ofetch", () => ({ $fetch: mocks.fetch }));
vi.mock("../../server/utils/strava-user", () => ({ requireStravaUser: mocks.user }));
vi.mock("../../server/utils/firebase", () => ({ firebaseAdmin: () => ({ db: { doc: () => ({ get: mocks.get }) } }) }));
const activity = (id: number) => ({ id, start_date: "2026-10-11T10:00:00Z", distance: 1000 }) as ActivityModel;

beforeEach(() => {
  vi.resetAllMocks();
  mocks.query = {};
  mocks.user.mockResolvedValue({ uid: "strava:42", accessToken: "token" });
  mocks.get.mockResolvedValue({ data: () => ({ lastSync: "2026-10-10T10:00:00Z" }) });
  vi.stubGlobal("defineEventHandler", (handler: unknown) => handler);
  vi.stubGlobal("getQuery", () => mocks.query);
  vi.stubGlobal("setHeader", vi.fn());
  vi.stubGlobal("createError", (value: object) => Object.assign(new Error("Request failed"), value));
});

describe("Complete Strava pagination", () => {
  it("collects more than the old 200-activity limit without skipping records", async () => {
    const items = Array.from({ length: 451 }, (_, index) => activity(index + 1));
    const fetch = vi.fn(async (page: number, perPage: number) => items.slice((page - 1) * perPage, page * perPage));
    expect(await collectActivityPages(fetch)).toEqual(items);
    expect(fetch).toHaveBeenCalledTimes(4);
  });
  it("collects multiple pages and continues after a short non-empty page", async () => {
    const fetch = vi.fn().mockResolvedValueOnce([activity(1), activity(2)])
      .mockResolvedValueOnce([activity(3)]).mockResolvedValueOnce([]);
    expect((await collectActivityPages(fetch)).map((item) => item.id)).toEqual([1, 2, 3]);
    expect(fetch.mock.calls).toEqual([[1, 200], [2, 200], [3, 200]]);
  });
  it("keeps a fixed page size, stops at the history limit and deduplicates IDs", async () => {
    const fetch = vi.fn().mockResolvedValueOnce([activity(1), activity(2)])
      .mockResolvedValueOnce([activity(2), activity(3), activity(4)]);
    expect((await collectActivityPages(fetch, 3)).map((item) => item.id)).toEqual([1, 2, 3]);
    expect(fetch.mock.calls).toEqual([[1, 3], [2, 3]]);
  });
  it("does not return partial results when a later page fails", async () => {
    const fetch = vi.fn().mockResolvedValueOnce([activity(1)]).mockRejectedValueOnce(new Error("Quota exceeded"));
    await expect(collectActivityPages(fetch)).rejects.toThrow("Quota exceeded");
  });
  it("fails safely when the API never finishes pagination", async () => {
    const fetch = vi.fn().mockResolvedValue([activity(1)]);
    await expect(collectActivityPages(fetch)).rejects.toThrow("pagination limit");
    expect(fetch).toHaveBeenCalledTimes(1000);
  });
});

describe("Strava synchronization endpoint", () => {
  it("uses a 30-day overlap and a fixed upper bound on every page", async () => {
    mocks.fetch.mockResolvedValueOnce([activity(1)]).mockResolvedValueOnce([activity(2)]).mockResolvedValueOnce([]);
    const handler = (await import("../../server/api/strava/activities.get")).default;
    expect(await handler({} as never)).toHaveLength(2);
    const urls = mocks.fetch.mock.calls.map(([url]) => new URL(url));
    expect(urls.map((url) => url.searchParams.get("page"))).toEqual(["1", "2", "3"]);
    expect(new Set(urls.map((url) => url.searchParams.get("before"))).size).toBe(1);
    const boundary = Math.floor(new Date("2026-10-10T10:00:00Z").getTime() / 1000) - 30 * 86_400 - 1;
    expect(urls.every((url) => url.searchParams.get("after") === String(boundary))).toBe(true);
    expect(mocks.get).toHaveBeenCalledTimes(1);
  });
  it("includes delayed uploads from the overlap period", async () => {
    const delayed = { ...activity(2), start_date: '2026-09-25T10:00:00Z' };
    mocks.fetch.mockImplementation(async (raw: string) => {
      const url = new URL(raw);
      if (url.searchParams.get('page') !== '1') return [];
      return [delayed].filter(item => Date.parse(item.start_date) / 1000 > Number(url.searchParams.get('after')));
    });
    const handler = (await import('../../server/api/strava/activities.get')).default;
    expect(await handler({} as never)).toEqual([delayed]);
  });
  it("ignores the cursor when refreshing a limited history", async () => {
    mocks.query = { mode: "history", quantity: "1" };
    mocks.fetch.mockResolvedValueOnce([activity(1)]);
    const handler = (await import("../../server/api/strava/activities.get")).default;
    expect(await handler({} as never)).toHaveLength(1);
    expect(new URL(mocks.fetch.mock.calls[0]![0]).searchParams.has("after")).toBe(false);
  });
  it("fetches all available pages when there is no cursor", async () => {
    mocks.get.mockResolvedValue({ data: () => undefined });
    mocks.fetch.mockResolvedValueOnce([activity(1)]).mockResolvedValueOnce([]);
    const handler = (await import("../../server/api/strava/activities.get")).default;
    expect(await handler({} as never)).toHaveLength(1);
    expect(new URL(mocks.fetch.mock.calls[0]![0]).searchParams.has("after")).toBe(false);
  });
  it("rejects fractional quantities and unknown modes before requesting Strava activities", async () => {
    const handler = (await import("../../server/api/strava/activities.get")).default;
    for (const query of [{ mode: "history", quantity: "1.5" }, { mode: "unknown" }, { mode: "history", quantity: "10001" }]) {
      mocks.query = query;
      await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 });
    }
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it("propagates rate limiting on a later page instead of reporting partial success", async () => {
    mocks.fetch.mockResolvedValueOnce([activity(1)]).mockRejectedValueOnce({ response: { status: 429 } });
    const handler = (await import("../../server/api/strava/activities.get")).default;
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 429 });
  });
});
