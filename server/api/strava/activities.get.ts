export default defineEventHandler(async (event) => {
  const accessToken = getCookie(event, "strava_access_token");
  if (!accessToken) {
    return sendError(
      event,
      createError({
        statusCode: 401,
        statusMessage: "Not authenticated with Strava",
      })
    );
  }

  const lastSync = getCookie(event, "strava_last_sync");
  let after = "";

  if (lastSync) {
    after = `&after=${Math.floor(new Date(lastSync).getTime() / 1000)}`;
  }

  const query = getQuery(event);
  const page = Number(query.page || 1);
  const per_page = Number(query.per_page || 50);

  const url = `https://www.strava.com/api/v3/athlete/activities?page=${page}&per_page=${per_page}${after}`;

  const activities: any[] = await $fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (activities && activities.length > 0) {
    const newest = activities[0]?.start_date;
    if (newest) {
      setCookie(event, "strava_last_sync", newest, {
        httpOnly: false,
        sameSite: "lax",
        path: "/",
      });
    }
  }

  return activities;
});
