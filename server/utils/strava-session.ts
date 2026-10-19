import type { H3Event } from "h3";

export function clearStravaSession(event: H3Event) {
  for (const name of ["strava_access_token", "strava_refresh_token", "strava_expires_at", "strava_last_sync", "strava_oauth_state", "strava_oauth_return_to"]) {
    deleteCookie(event, name, { path: "/" });
  }
  setHeader(event, "Cache-Control", "no-store");
}
