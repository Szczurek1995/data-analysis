import { ensureValidStravaToken } from "../../utils/strava-token";
import { validateNumber, collectErrors } from "../../utils/validation";
import { getSecureCookieOptions } from "../../utils/cookie-options";

export default defineEventHandler(async (event) => {
  // Automatically refreshes token if expired
  const { accessToken } = await ensureValidStravaToken(event);

  const query = getQuery(event);

  // --- Validate query parameters ---
  const errors = collectErrors([
    validateNumber(query.page, "page", { min: 1, max: 1000 }),
    validateNumber(query.per_page, "per_page", { min: 1, max: 200 }),
  ]);

  if (errors.length > 0) {
    return sendError(
      event,
      createError({
        statusCode: 400,
        statusMessage: "Invalid query parameters",
        data: { errors },
      })
    );
  }

  const page = Number(query.page || 1);
  const per_page = Math.min(Number(query.per_page || 50), 200);

  const lastSync = getCookie(event, "strava_last_sync");
  let after = "";

  if (lastSync) {
    const timestamp = Math.floor(new Date(lastSync).getTime() / 1000);
    // Validate that the timestamp is reasonable (after year 2000)
    if (Number.isFinite(timestamp) && timestamp > 946684800) {
      after = `&after=${timestamp}`;
    }
  }

  const url = `https://www.strava.com/api/v3/athlete/activities?page=${page}&per_page=${per_page}${after}`;

  try {
    const activities: any[] = await $fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (activities && activities.length > 0) {
      const newest = activities[0]?.start_date;
      if (newest) {
        setCookie(event, "strava_last_sync", newest, getSecureCookieOptions({
          httpOnly: false,
        }));
      }
    }

    return activities;
  } catch (e: any) {
    // Handle Strava API errors gracefully
    const statusCode = e?.response?.status || 500;

    if (statusCode === 401) {
      throw createError({
        statusCode: 401,
        statusMessage: "Strava token rejected. Please re-authenticate.",
        data: { requiresReAuth: true },
      });
    }

    throw createError({
      statusCode: statusCode >= 500 ? 502 : statusCode,
      statusMessage: "Failed to fetch activities from Strava",
    });
  }
});
