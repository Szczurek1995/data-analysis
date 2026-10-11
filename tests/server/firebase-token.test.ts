import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ token: vi.fn(), fetch: vi.fn(), customToken: vi.fn() }));
vi.mock("../../server/utils/strava-token", () => ({ ensureValidStravaToken: mocks.token }));
vi.mock("../../server/utils/firebase", () => ({ firebaseAdmin: () => ({ auth: { createCustomToken: mocks.customToken } }) }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("defineEventHandler", (handler: unknown) => handler);
  vi.stubGlobal("createError", (value: object) => Object.assign(new Error("Request failed"), value));
  vi.stubGlobal("getHeader", () => undefined);
  vi.stubGlobal("setHeader", vi.fn());
  vi.stubGlobal("useRuntimeConfig", () => ({ public: { appUrl: "http://localhost:3000" } }));
  vi.stubGlobal("$fetch", mocks.fetch);
});

describe("Firebase token endpoint", () => {
  it("rejects a request without a valid Strava session", async () => {
    mocks.token.mockRejectedValueOnce(Object.assign(new Error("Not authenticated"), { statusCode: 401 }));
    const handler = (await import("../../server/api/firebase/token.post")).default;
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 401 });
    expect(mocks.customToken).not.toHaveBeenCalled();
  });
  it("uses verified athlete ID instead of client data and stays stable after token rotation", async () => {
    mocks.token.mockResolvedValueOnce({ accessToken: "first" }).mockResolvedValueOnce({ accessToken: "rotated" });
    mocks.fetch.mockResolvedValue({ id: 42 });
    mocks.customToken.mockResolvedValue("custom-token");
    const handler = (await import("../../server/api/firebase/token.post")).default;
    for (let attempt = 0; attempt < 2; attempt++) {
      expect(await handler({ body: { uid: "attacker" } } as never)).toEqual({ uid: "strava:42", token: "custom-token" });
    }
    expect(mocks.customToken.mock.calls).toEqual([["strava:42"], ["strava:42"]]);
  });
  it("rejects a cross-origin token request", async () => {
    vi.stubGlobal("getHeader", () => "https://other.example");
    const handler = (await import("../../server/api/firebase/token.post")).default;
    await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.token).not.toHaveBeenCalled();
  });
});
