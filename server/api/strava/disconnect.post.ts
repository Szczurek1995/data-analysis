import { ensureValidStravaToken } from "../../utils/strava-token";
import { clearStravaSession } from "../../utils/strava-session";
import { createLogger } from "../../utils/logger";

const log = createLogger("strava-disconnect");

export default defineEventHandler(async (event) => {
  const origin = getHeader(event, "origin");
  if (origin && origin !== new URL(useRuntimeConfig().public.appUrl).origin) {
    throw createError({ statusCode: 403, statusMessage: "Invalid origin" });
  }
  const { accessToken } = await ensureValidStravaToken(event);
  try {
    await $fetch("https://www.strava.com/oauth/deauthorize", {
      method: "POST",
      body: new URLSearchParams({ access_token: accessToken }),
      timeout: 10000,
      retry: 0,
    });
  } catch {
    // Never log tokens or the external request body. Keep the session for retry.
    log.warn("Strava deauthorization failed");
    throw createError({
      statusCode: 502,
      statusMessage: "Strava deauthorization failed",
      data: { message: "Could not disconnect your Strava account. Please try again or revoke access in your Strava settings." },
    });
  }
  clearStravaSession(event);
  return { success: true, disconnected: true };
});
