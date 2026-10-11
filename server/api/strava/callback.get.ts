import { timingSafeEqual } from "node:crypto";
import { validateString, collectErrors } from "../../utils/validation";
import { createLogger } from "../../utils/logger";
import { getSecureCookieOptions } from "../../utils/cookie-options";

const log = createLogger("strava-callback");

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const query = getQuery(event);
  const code = query.code as string | undefined;
  const state = query.state as string | undefined;
  const expectedState = getCookie(event, "strava_oauth_state");
  const stateErrors = collectErrors([validateString(state, "state", { required: true, maxLength: 100 })]);
  const isStateValid = Boolean(state && expectedState && state.length === expectedState.length && timingSafeEqual(Buffer.from(state), Buffer.from(expectedState)));
  deleteCookie(event, "strava_oauth_state", { path: "/" });
  if (stateErrors.length > 0 || !isStateValid) throw createError({ statusCode: 400, statusMessage: "Invalid OAuth state" });
  if (query.error) return sendRedirect(event, "/?auth_error=access_denied", 302);

  const errors = collectErrors([validateString(code, "code", { required: true, maxLength: 200 })]);
  if (errors.length > 0) throw createError({ statusCode: 400, statusMessage: "Invalid callback parameters", data: { errors } });

  try {
    const tokenResp = await $fetch<{ access_token: string; refresh_token: string; expires_at: number }>("https://www.strava.com/oauth/token", {
      method: "POST",
      body: { client_id: config.stravaClientId, client_secret: config.stravaClientSecret, code, grant_type: "authorization_code" },
    });
    if (!tokenResp?.access_token || !tokenResp?.refresh_token) {
      throw createError({ statusCode: 502, statusMessage: "Invalid response from Strava OAuth" });
    }
    setCookie(event, "strava_access_token", tokenResp.access_token, getSecureCookieOptions());
    setCookie(event, "strava_refresh_token", tokenResp.refresh_token, getSecureCookieOptions());
    setCookie(event, "strava_expires_at", String(tokenResp.expires_at), getSecureCookieOptions());
    return sendRedirect(event, "/", 302);
  } catch (error: unknown) {
    log.error("Token exchange failed", { message: error instanceof Error ? error.message : "Unknown error" });
    throw createError({ statusCode: 502, statusMessage: "Failed to exchange authorization code" });
  }
});