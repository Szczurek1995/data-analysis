import { timingSafeEqual } from "node:crypto";
import { validateString, collectErrors } from "../../utils/validation";
import { createLogger } from "../../utils/logger";
import { getSecureCookieOptions } from "../../utils/cookie-options";

import { activityReturnTo } from '#shared/utils/activity-views';

const log = createLogger("strava-callback");

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const query = getQuery(event);
  const code = query.code;
  const state = query.state;
  const returnTo = activityReturnTo(getCookie(event, "strava_oauth_return_to"));
  deleteCookie(event, "strava_oauth_return_to", { path: "/" });
  const expectedState = getCookie(event, "strava_oauth_state");
  const stateErrors = collectErrors([validateString(state, "state", { required: true, maxLength: 100 })]);
  const stateBuffer = typeof state === "string" ? Buffer.from(state) : null;
  const expectedBuffer = expectedState ? Buffer.from(expectedState) : null;
  const isStateValid = Boolean(stateErrors.length === 0 && stateBuffer && expectedBuffer
    && stateBuffer.length === expectedBuffer.length && timingSafeEqual(stateBuffer, expectedBuffer));
  deleteCookie(event, "strava_oauth_state", { path: "/" });
  if (stateErrors.length > 0 || !isStateValid) throw createError({ statusCode: 400, statusMessage: "Invalid OAuth state" });
  if (query.error) return sendRedirect(event, "/?auth_error=access_denied", 302);

  const errors = collectErrors([validateString(code, "code", { required: true, maxLength: 200 })]);
  if (errors.length > 0) throw createError({ statusCode: 400, statusMessage: "Invalid callback parameters", data: { errors } });

  try {
    const tokenResp = await $fetch<{ access_token: string; refresh_token: string; expires_at: number }>("https://www.strava.com/oauth/token", {
      method: "POST",
      timeout: 30_000,
      retry: 0,
      body: { client_id: config.stravaClientId, client_secret: config.stravaClientSecret, code, grant_type: "authorization_code" },
    });
    if (typeof tokenResp?.access_token !== "string" || !tokenResp.access_token
      || typeof tokenResp.refresh_token !== "string" || !tokenResp.refresh_token
      || !Number.isFinite(tokenResp.expires_at)) {
      throw createError({ statusCode: 502, statusMessage: "Invalid response from Strava OAuth" });
    }
    setCookie(event, "strava_access_token", tokenResp.access_token, getSecureCookieOptions());
    setCookie(event, "strava_refresh_token", tokenResp.refresh_token, getSecureCookieOptions());
    setCookie(event, "strava_expires_at", String(tokenResp.expires_at), getSecureCookieOptions());
    return sendRedirect(event, returnTo, 302);
  } catch (error: unknown) {
    log.error("Token exchange failed", { message: error instanceof Error ? error.message : "Unknown error" });
    throw createError({ statusCode: 502, statusMessage: "Failed to exchange authorization code" });
  }
});