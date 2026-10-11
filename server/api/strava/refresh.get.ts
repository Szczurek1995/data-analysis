import { ensureValidStravaToken } from "../../utils/strava-token";

export default defineEventHandler(async (event) => {
  setHeader(event, "Cache-Control", "no-store");
  try {
    await ensureValidStravaToken(event);
    return { isAuth: true };
  } catch (error) {
    if ((error as { statusCode?: number })?.statusCode === 401) return { isAuth: false };
    throw error;
  }
});
