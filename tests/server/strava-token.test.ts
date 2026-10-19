import { beforeEach, describe, expect, it, vi } from "vitest";
import { ensureValidStravaToken } from "../../server/utils/strava-token";

const cookies = new Map<string, string>();
const fetch = vi.fn();
const remove = vi.fn();
const set = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  cookies.clear();
  cookies.set("strava_refresh_token", "refresh");
  cookies.set("strava_access_token", "expired");
  cookies.set("strava_expires_at", "1");
  vi.stubGlobal("getCookie", (_event: unknown, name: string) => cookies.get(name));
  vi.stubGlobal("setCookie", set);
  vi.stubGlobal("deleteCookie", remove);
  vi.stubGlobal("setHeader", vi.fn());
  vi.stubGlobal("$fetch", fetch);
  vi.stubGlobal("createError", (data: object) => Object.assign(new Error("Request failed"), data));
  vi.stubGlobal("useRuntimeConfig", () => ({ stravaClientId: "id", stravaClientSecret: "secret" }));
  vi.stubGlobal("defineEventHandler", (handler: unknown) => handler);
});

describe("Strava session refresh", () => {
  it.each([undefined, 429, 500, 503, 400])("preserves credentials after a temporary or ambiguous failure %s", async (status) => {
    fetch.mockRejectedValueOnce(status ? { response: { status } } : new Error("Network timeout"));
    await expect(ensureValidStravaToken({} as never)).rejects.toMatchObject({ statusCode: status === 429 ? 429 : 502, data: { retryable: true } });
    expect(remove).not.toHaveBeenCalled();
  });
  it.each([
    { status: 401 },
    { status: 400, _data: { errors: [{ resource: "RefreshToken", field: "refresh_token", code: "invalid" }] } },
  ])("clears credentials after confirmed token rejection %j", async (response) => {
    fetch.mockRejectedValueOnce({ response });
    await expect(ensureValidStravaToken({} as never)).rejects.toMatchObject({ statusCode: 401, data: { requiresReAuth: true } });
    expect(remove).toHaveBeenCalledTimes(6);
    expect(remove).toHaveBeenCalledWith({}, "strava_oauth_return_to", { path: "/" });
  });
  it("rotates cookies with bounded, non-retried token exchange", async () => {
    fetch.mockResolvedValueOnce({ access_token: "new", refresh_token: "rotated", expires_at: 2_000_000_000 });
    await expect(ensureValidStravaToken({} as never)).resolves.toEqual({ accessToken: "new", isRefreshed: true });
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ timeout: 30_000, retry: 0 });
    expect(set.mock.calls.map((call) => call.slice(1, 3))).toEqual([
      ["strava_access_token", "new"], ["strava_refresh_token", "rotated"], ["strava_expires_at", "2000000000"],
    ]);
  });
  it("preserves cookies for malformed provider error payloads", async () => {
    fetch.mockRejectedValueOnce({ response: { status: 400, _data: { errors: "invalid" } } });
    await expect(ensureValidStravaToken({} as never)).rejects.toMatchObject({ statusCode: 502 });
    expect(remove).not.toHaveBeenCalled();
  });
  it("preserves cookies for malformed provider responses", async () => {
    fetch.mockResolvedValueOnce({ access_token: "new", refresh_token: "rotated" });
    await expect(ensureValidStravaToken({} as never)).rejects.toMatchObject({ statusCode: 502 });
    expect(remove).not.toHaveBeenCalled();
  });
  it("uses valid access tokens and refreshes missing expiry metadata", async () => {
    cookies.set("strava_expires_at", String(Math.floor(Date.now() / 1000) + 3600));
    expect(await ensureValidStravaToken({} as never)).toEqual({ accessToken: "expired", isRefreshed: false });
    expect(fetch).not.toHaveBeenCalled();
    cookies.delete("strava_expires_at");
    fetch.mockResolvedValueOnce({ access_token: "new", refresh_token: "rotated", expires_at: 2_000_000_000 });
    const handler = (await import("../../server/api/strava/refresh.get")).default;
    expect(await handler({} as never)).toEqual({ isAuth: true });
  });
  it("session endpoint propagates provider outages and reports absent authentication", async () => {
    const handler = (await import("../../server/api/strava/refresh.get")).default;
    fetch.mockRejectedValueOnce({ response: { status: 503 } });
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 502 });
    cookies.clear();
    expect(await handler({} as never)).toEqual({ isAuth: false });
  });
});
