export default defineEventHandler(async (event) => {
  const accessToken = getCookie(event, "strava_access_token");

  if (!accessToken) {
    return { success: true };
  }

  try {
    await $fetch("https://www.strava.com/oauth/deauthorize", {
      method: "POST",
      body: { access_token: accessToken },
    });
  } catch (e) {
    console.error("Strava logout error:", e);
  }

  deleteCookie(event, "strava_access_token");
  deleteCookie(event, "strava_refresh_token");
  deleteCookie(event, "strava_expires_at");
  deleteCookie(event, "strava_last_sync");

  return { success: true };
});
