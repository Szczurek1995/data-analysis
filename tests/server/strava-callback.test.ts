import { beforeEach, describe, expect, it, vi } from "vitest";

const fetch = vi.fn();
const remove = vi.fn();
let query: Record<string, unknown>;
let expected: string;
beforeEach(() => {
  vi.clearAllMocks();
  query = { state: "abc", code: "code" };
  expected = "abc";
  vi.stubGlobal("defineEventHandler", (handler: unknown) => handler);
  vi.stubGlobal("getQuery", () => query);
  vi.stubGlobal("getCookie", () => expected);
  vi.stubGlobal("deleteCookie", remove);
  vi.stubGlobal("setCookie", vi.fn());
  vi.stubGlobal("sendRedirect", vi.fn());
  vi.stubGlobal("useRuntimeConfig", () => ({}));
  vi.stubGlobal("$fetch", fetch);
  vi.stubGlobal("createError", (value: object) => Object.assign(new Error("Invalid callback"), value));
});

describe("OAuth callback validation", () => {
  it.each([undefined, ["abc", "abc"], 123, "ąbc", "abd", "x".repeat(101)])("rejects invalid state %j with 400 before token exchange", async (state) => {
    query.state = state;
    const handler = (await import("../../server/api/strava/callback.get")).default;
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 });
    expect(fetch).not.toHaveBeenCalled();
    expect(remove).toHaveBeenCalledWith({}, "strava_oauth_state", { path: "/" });
  });
  it("rejects equal character lengths with unequal UTF-8 byte lengths", async () => {
    expected = "ab";
    query.state = "ąb";
    const handler = (await import("../../server/api/strava/callback.get")).default;
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 });
  });
  it("rejects repeated authorization codes", async () => {
    query.code = ["one", "two"];
    const handler = (await import("../../server/api/strava/callback.get")).default;
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("exchanges a valid code without automatic retries", async () => {
    fetch.mockResolvedValueOnce({ access_token: "access", refresh_token: "refresh", expires_at: 2_000_000_000 });
    const handler = (await import("../../server/api/strava/callback.get")).default;
    await handler({} as never);
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ timeout: 30_000, retry: 0 });
  });
});
