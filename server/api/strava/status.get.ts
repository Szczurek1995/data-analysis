export default defineEventHandler(async (event) => {
  const accessToken = getCookie(event, "strava_access_token");

  return { authenticated: !!accessToken };
});
