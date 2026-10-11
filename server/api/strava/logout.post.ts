import { clearStravaSession } from "../../utils/strava-session";

// Logging out does not revoke the athlete's authorization.
export default defineEventHandler((event) => {
  const origin = getHeader(event, "origin");
  if (origin && origin !== new URL(useRuntimeConfig().public.appUrl).origin) {
    throw createError({ statusCode: 403, statusMessage: "Invalid origin" });
  }
  clearStravaSession(event);
  return { success: true };
});
