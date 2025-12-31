import { readBody, setCookie } from "h3";

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const query = getQuery(event);
  const code = query.code as string | undefined;
  if (!code) {
    return sendError(
      event,
      createError({ statusCode: 400, statusMessage: "No code" })
    );
  }

  const tokenResp = await $fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    body: {
      client_id: config.stravaClientId,
      client_secret: config.stravaClientSecret,
      code,
    },
  });

  const accessToken = (tokenResp as any).access_token;
  const refreshToken = (tokenResp as any).refresh_token;
  const expiresAt = (tokenResp as any).expires_at;

  setCookie(event, "strava_access_token", accessToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });

  setCookie(event, "strava_refresh_token", refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });

  setCookie(event, "strava_expires_at", expiresAt, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });

  return sendRedirect(event, "/");
});
