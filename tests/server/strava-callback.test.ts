import { beforeEach, describe, expect, it, vi } from "vitest";

const fetch = vi.fn();
const remove = vi.fn();
let query: Record<string, unknown>;
let expected: string;
let returnTo: string | undefined;
beforeEach(() => {
  vi.clearAllMocks();
  query = { state: "abc", code: "code" };
  expected = "abc";
  returnTo = undefined;
  vi.stubGlobal("defineEventHandler", (handler: unknown) => handler);
  vi.stubGlobal("getQuery", () => query);
  vi.stubGlobal("getCookie", (_event: unknown, name: string) => name === "strava_oauth_state" ? expected : returnTo);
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
    expect(remove).toHaveBeenCalledWith({}, "strava_oauth_return_to", { path: "/" });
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
  it.each(['/', '/activities/table', '/activities/calendar', '/activities/charts', '/activities/custom'])('returns to %s after a successful login', async (destination) => {
    returnTo = destination;
    fetch.mockResolvedValueOnce({ access_token: 'access', refresh_token: 'refresh', expires_at: 2_000_000_000 });
    const handler = (await import('../../server/api/strava/callback.get')).default;
    await handler({} as never);
    expect(sendRedirect).toHaveBeenCalledWith({}, destination, 302);
    expect(remove).toHaveBeenCalledWith({}, 'strava_oauth_return_to', { path: '/' });
  });
  it.each([undefined, '', 'https://evil.example', '//evil.example', '/activities/unknown', '/activities/calendar?next=evil'])('defaults to home for an absent, expired or invalid destination %j', async (destination) => {
    returnTo = destination;
    fetch.mockResolvedValueOnce({ access_token: 'access', refresh_token: 'refresh', expires_at: 2_000_000_000 });
    const handler = (await import('../../server/api/strava/callback.get')).default;
    await handler({} as never);
    expect(sendRedirect).toHaveBeenCalledWith({}, '/', 302);
  });
  it('clears the destination and does not exchange tokens on access denial', async () => {
    query.error = 'access_denied';
    returnTo = '/activities/calendar';
    const handler = (await import('../../server/api/strava/callback.get')).default;
    await handler({} as never);
    expect(fetch).not.toHaveBeenCalled();
    expect(remove).toHaveBeenCalledWith({}, 'strava_oauth_return_to', { path: '/' });
  });
});
