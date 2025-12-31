export default defineEventHandler(async (event) => {
  const access = getCookie(event, "strava_access_token");
  const refresh = getCookie(event, "strava_refresh_token");
  const expiresAtRaw = getCookie(event, "strava_expires_at");

  if (!refresh || !expiresAtRaw) {
    return { isAuth: false };
  }

  const expiresAt = Number(expiresAtRaw);
  if (!Number.isFinite(expiresAt)) {
    // cookie uszkodzone
    deleteCookie(event, "strava_access_token", { path: "/" });
    deleteCookie(event, "strava_refresh_token", { path: "/" });
    deleteCookie(event, "strava_expires_at", { path: "/" });
    return { isAuth: false };
  }

  // access token nadal ważny
  if (access && isAccessTokenValid(expiresAt)) {
    return { isAuth: true };
  }

  // access wygasł, ale refresh jest → odśwież
  try {
    const refreshed = await refreshWithStrava(refresh);

    setCookie(event, "strava_access_token", refreshed.access_token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });

    setCookie(event, "strava_refresh_token", refreshed.refresh_token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });

    setCookie(event, "strava_expires_at", String(refreshed.expires_at), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });

    return { isAuth: true };
  } catch {
    deleteCookie(event, "strava_access_token", { path: "/" });
    deleteCookie(event, "strava_refresh_token", { path: "/" });
    deleteCookie(event, "strava_expires_at", { path: "/" });
    return { isAuth: false };
  }
});

function isAccessTokenValid(expiresAt: number): boolean {
  const now = Math.floor(Date.now() / 1000);

  // bufor bezpieczeństwa 60s
  return expiresAt > now + 60;
}

function refreshWithStrava(refreshTokenCookie: string): any {
  const config = useRuntimeConfig();

  const response = $fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    body: {
      client_id: config.stravaClientId,
      client_secret: config.stravaClientSecret,
      grant_type: "refresh_token",
      refresh_toke: refreshTokenCookie,
    },
  });

  console.log(response);
  
  return response;
}
