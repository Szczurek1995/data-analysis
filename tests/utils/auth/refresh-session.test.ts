import { beforeEach, describe, expect, it, vi } from "vitest";
import { refreshSession, forwardSessionCookies } from "../../../app/utils/auth/refresh-session";
const store = vi.hoisted(() => ({ setIsAuth: vi.fn() }));
vi.mock("../../../app/stores/app", () => ({ useAppStore: () => store }));
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("defineNuxtRouteMiddleware", (handler: unknown) => handler);
  vi.stubGlobal("createError", (data: object) => Object.assign(new Error("Session unavailable"), data));
});

describe("Session transport and route middleware", () => {
  it("does not duplicate identical cookies during an SSR redirect", () => {
    let cookies: string[] = ["existing=value; Path=/"];
    const response = { getHeader: () => cookies, setHeader: (_name: string, value: string[]) => { cookies = value; } };
    const cleared = ["strava_access_token=; Max-Age=0; Path=/", "strava_refresh_token=; Max-Age=0; Path=/"];
    forwardSessionCookies(response, cleared);
    forwardSessionCookies(response, cleared);
    expect(cookies).toEqual(["existing=value; Path=/", ...cleared]);
  });
  it("forwards every refreshed cookie from internal SSR responses", async () => {
    const headers = new Headers();
    headers.append("set-cookie", "strava_access_token=new; HttpOnly; Path=/");
    headers.append("set-cookie", "strava_refresh_token=rotated; HttpOnly; Path=/");
    const append = vi.fn();
    expect(await refreshSession(async () => ({ _data: { isAuth: true }, headers }), append)).toEqual({ isAuth: true });
    expect(append).toHaveBeenCalledWith(headers.getSetCookie());
  });
  it("also forwards cleared cookies from an unsuccessful SSR response", async () => {
    const headers = new Headers({ "set-cookie": "strava_access_token=; Max-Age=0" });
    const error = { response: { headers } };
    const append = vi.fn();
    await expect(refreshSession(async () => { throw error; }, append)).rejects.toBe(error);
    expect(append).toHaveBeenCalledWith(headers.getSetCookie());
  });
  it("does not change authentication or redirect to login during an outage", async () => {
    vi.stubGlobal("$fetch", { raw: vi.fn().mockRejectedValue({ statusCode: 502 }) });
    const navigate = vi.fn();
    vi.stubGlobal("navigateTo", navigate);
    const handler = (await import("../../../app/middleware/auth.global")).default;
    await expect(handler({ path: "/analysis" } as never, {} as never)).rejects.toMatchObject({ statusCode: 503 });
    expect(store.setIsAuth).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
  it("redirects unauthenticated users only after a successful session check", async () => {
    vi.stubGlobal("$fetch", { raw: vi.fn().mockResolvedValue({ _data: { isAuth: false }, headers: new Headers() }) });
    const navigate = vi.fn();
    vi.stubGlobal("navigateTo", navigate);
    const handler = (await import("../../../app/middleware/auth.global")).default;
    await handler({ path: "/analysis" } as never, {} as never);
    expect(store.setIsAuth).toHaveBeenCalledWith(false);
    expect(navigate).toHaveBeenCalledWith({ path: "/login", query: { returnTo: "/" } }, { redirectCode: 302 });
  });
  it.each(['/activities/table', '/activities/calendar', '/activities/charts', '/activities/custom'])('preserves the requested view %s before login', async (path) => {
    vi.stubGlobal('$fetch', { raw: vi.fn().mockResolvedValue({ _data: { isAuth: false }, headers: new Headers() }) });
    const navigate = vi.fn();
    vi.stubGlobal('navigateTo', navigate);
    const handler = (await import('../../../app/middleware/auth.global')).default;
    await handler({ path } as never, {} as never);
    expect(navigate).toHaveBeenCalledWith({ path: '/login', query: { returnTo: path } }, { redirectCode: 302 });
  });
  it.each([
    ['/activities/calendar', '/activities/calendar'],
    [undefined, '/'],
    ['https://evil.example', '/'],
    [['/activities/charts', '/activities/calendar'], '/'],
  ])('resolves the login destination %j for an authenticated user', async (returnTo, destination) => {
    vi.stubGlobal('$fetch', { raw: vi.fn().mockResolvedValue({ _data: { isAuth: true }, headers: new Headers() }) });
    const navigate = vi.fn();
    vi.stubGlobal('navigateTo', navigate);
    const handler = (await import('../../../app/middleware/auth.global')).default;
    await handler({ path: '/login', query: { returnTo } } as never, {} as never);
    expect(navigate).toHaveBeenCalledWith(destination, { redirectCode: 302 });
  });
});
