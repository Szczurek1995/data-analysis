import { ensureValidStravaToken } from "~/server/utils/strava-token";

export default defineEventHandler(async (event) => {
  const refreshToken = getCookie(event, "strava_refresh_token");
  const expiresAtRaw = getCookie(event, "strava_expires_at");

  if (!refreshToken || !expiresAtRaw) {
    return { isAuth: false };
  }

  const expiresAt = Number(expiresAtRaw);
  if (!Number.isFinite(expiresAt)) {
    // Corrupted cookie - clear everything
    deleteCookie(event, "strava_access_token", { path: "/" });
    deleteCookie(event, "strava_refresh_token", { path: "/" });
    deleteCookie(event, "strava_expires_at", { path: "/" });
    return { isAuth: false };
  }

  try {
    // This will refresh automatically if token is expired
    await ensureValidStravaToken(event);
    return { isAuth: true };
  } catch {
    return { isAuth: false };
  }
});
