import { clearStravaSession } from "../../utils/strava-session";

// Logging out does not revoke the athlete's authorization.
export default defineEventHandler((event) => {
  clearStravaSession(event);
  return { success: true };
});
