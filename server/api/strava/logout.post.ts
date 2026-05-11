import { ensureValidStravaToken } from "~/server/utils/strava-token";
import { createLogger } from "~/server/utils/logger";

const log = createLogger("strava-logout");

export default defineEventHandler(async (event) => {
  try {
    // Ensure valid token before deauthorizing
    const { accessToken } = await ensureValidStravaToken(event);

    await $fetch("https://www.strava.com/oauth/deauthorize", {
      method: "POST",
      body: { access_token: accessToken },
    });
  } catch (e: any) {
    // If token refresh fails, we still want to clear local cookies
    log.error("Deauthorize failed", { message: e?.message });
  }

  // Always clear cookies regardless of deauthorize success
  deleteCookie(event, "strava_access_token", { path: "/" });
  deleteCookie(event, "strava_refresh_token", { path: "/" });
  deleteCookie(event, "strava_expires_at", { path: "/" });
  deleteCookie(event, "strava_last_sync", { path: "/" });

  return { success: true };
});
