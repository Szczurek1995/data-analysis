import { validateString, collectErrors } from "~/server/utils/validation";
import { createLogger } from "~/server/utils/logger";

const log = createLogger("strava-callback");

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const query = getQuery(event);

  // --- Validate query parameters ---
  const code = query.code as string | undefined;
  const errors = collectErrors([
    validateString(code, "code", { required: true, maxLength: 200 }),
  ]);

  if (errors.length > 0) {
    return sendError(
      event,
      createError({
        statusCode: 400,
        statusMessage: "Invalid callback parameters",
        data: { errors },
      })
    );
  }

  // Check for error response from Strava (user denied access)
  const error = query.error as string | undefined;
  if (error) {
    return sendRedirect(event, "/?auth_error=access_denied", 302);
  }

  try {
    const tokenResp = await $fetch<{
      access_token: string;
      refresh_token: string;
      expires_at: number;
    }>("https://www.strava.com/oauth/token", {
      method: "POST",
      body: {
        client_id: config.stravaClientId,
        client_secret: config.stravaClientSecret,
        code,
        grant_type: "authorization_code",
      },
    });

    if (!tokenResp?.access_token || !tokenResp?.refresh_token) {
      return sendError(
        event,
        createError({
          statusCode: 502,
          statusMessage: "Invalid response from Strava OAuth",
        })
      );
    }

    setCookie(event, "strava_access_token", tokenResp.access_token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });

    setCookie(event, "strava_refresh_token", tokenResp.refresh_token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });

    setCookie(event, "strava_expires_at", String(tokenResp.expires_at), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });

    return sendRedirect(event, "/", 302);
  } catch (e: any) {
    log.error("Token exchange failed", {
      message: e?.message,
    });

    return sendError(
      event,
      createError({
        statusCode: 502,
        statusMessage: "Failed to exchange authorization code",
      })
    );
  }
});
