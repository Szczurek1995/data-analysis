import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  token: vi.fn(), fetch: vi.fn(), deleteCookie: vi.fn(), signOut: vi.fn(),
  store: { setActivities: vi.fn(), setNewData: vi.fn(), setIsAuth: vi.fn() },
}));
vi.mock("../../server/utils/strava-token", () => ({ ensureValidStravaToken: mocks.token }));
vi.mock("../../server/utils/logger", () => ({ createLogger: () => ({ warn: vi.fn() }) }));
vi.mock("../../app/utils/stores/app", () => ({ useAppStore: () => mocks.store }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("defineEventHandler", (handler: unknown) => handler);
  vi.stubGlobal("deleteCookie", mocks.deleteCookie);
  vi.stubGlobal("setHeader", vi.fn());
  vi.stubGlobal("getHeader", () => undefined);
  vi.stubGlobal("createError", (value: object) => Object.assign(new Error("Request failed"), value));
  vi.stubGlobal("useRuntimeConfig", () => ({ public: { appUrl: "http://localhost:3000" } }));
  vi.stubGlobal("$fetch", mocks.fetch);
  vi.stubGlobal("useFirestoreData", () => ({ disconnect: mocks.signOut }));
  vi.stubGlobal("window", { location: { href: "/analysis" } });
});

describe("Strava logout and disconnection", () => {
  it("logs out locally without contacting Strava, including without a session", async () => {
    const handler = (await import("../../server/api/strava/logout.post")).default;
    expect(await handler({} as never)).toEqual({ success: true });
    expect(mocks.deleteCookie.mock.calls.map((call) => call[1])).toEqual([
      "strava_access_token", "strava_refresh_token", "strava_expires_at", "strava_last_sync", "strava_oauth_state", "strava_oauth_return_to",
    ]);
    expect(mocks.token).not.toHaveBeenCalled();
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it("rejects cross-origin local logout", async () => {
    vi.stubGlobal("getHeader", () => "https://other.example");
    const handler = (await import("../../server/api/strava/logout.post")).default;
    let error: unknown;
    try {
      handler({} as never);
    } catch (cause) {
      error = cause;
    }
    expect(error).toMatchObject({ statusCode: 403 });
    expect(mocks.deleteCookie).not.toHaveBeenCalled();
  });
  it("clears the session only after confirmed deauthorization", async () => {
    mocks.token.mockResolvedValue({ accessToken: "refreshed-token" });
    mocks.fetch.mockResolvedValue({});
    const handler = (await import("../../server/api/strava/disconnect.post")).default;
    expect(await handler({} as never)).toEqual({ success: true, disconnected: true });
    const [url, options] = mocks.fetch.mock.calls[0]!;
    expect(url).toBe("https://www.strava.com/oauth/deauthorize");
    expect(options.body.get("access_token")).toBe("refreshed-token");
    expect(mocks.deleteCookie).toHaveBeenCalledTimes(6);
  });
  it("reports Strava failure and preserves credentials for retry", async () => {
    mocks.token.mockResolvedValue({ accessToken: "token" });
    mocks.fetch.mockRejectedValue(new Error("External error"));
    const handler = (await import("../../server/api/strava/disconnect.post")).default;
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 502 });
    expect(mocks.deleteCookie).not.toHaveBeenCalled();
  });
  it("rejects missing or expired Strava authentication", async () => {
    mocks.token.mockRejectedValue(Object.assign(new Error("Unauthorized"), { statusCode: 401 }));
    const handler = (await import("../../server/api/strava/disconnect.post")).default;
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 401 });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it("rejects cross-origin disconnection", async () => {
    vi.stubGlobal("getHeader", () => "https://other.example");
    const handler = (await import("../../server/api/strava/disconnect.post")).default;
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.token).not.toHaveBeenCalled();
  });
  it("still logs out of Strava and clears Pinia if Firebase sign-out fails", async () => {
    mocks.fetch.mockResolvedValue({ success: true });
    mocks.signOut.mockRejectedValue(new Error("Firebase unavailable"));
    const { useStrava } = await import("../../app/composables/useStrava");
    expect(await useStrava().logout()).toEqual({ success: true });
    expect(mocks.fetch).toHaveBeenCalledWith("/api/strava/logout", { method: "POST" });
    expect(mocks.store.setIsAuth).toHaveBeenCalledWith(false);
    expect(mocks.store.setActivities).toHaveBeenCalledWith([]);
    expect(window.location.href).toBe("/login");
  });
  it("keeps the current session and returns a visible error if disconnection fails", async () => {
    mocks.fetch.mockRejectedValue(new Error("Strava unavailable"));
    const { useStrava } = await import("../../app/composables/useStrava");
    expect(await useStrava().logout({ disconnectStrava: true })).toMatchObject({ success: false });
    expect(mocks.fetch).toHaveBeenCalledWith("/api/strava/disconnect", { method: "POST" });
    expect(mocks.signOut).not.toHaveBeenCalled();
    expect(mocks.store.setIsAuth).not.toHaveBeenCalled();
    expect(window.location.href).toBe("/analysis");
  });
});
