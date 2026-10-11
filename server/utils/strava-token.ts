import type { H3Event } from "h3";
import { getSecureCookieOptions } from "./cookie-options";
import { clearStravaSession } from "./strava-session";

interface StravaTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  token_type: string;
}

interface TokenResult {
  accessToken: string;
  isRefreshed: boolean;
}

/**
 * Ensures a valid Strava access token is available.
 * If the token is expired, it automatically refreshes it and updates cookies.
 * Throws an error if no valid token can be obtained.
 */
export async function ensureValidStravaToken(
  event: H3Event
): Promise<TokenResult> {
  const accessToken = getCookie(event, "strava_access_token");
  const refreshToken = getCookie(event, "strava_refresh_token");
  const expiresAtRaw = getCookie(event, "strava_expires_at");

  // No tokens at all - user not authenticated
  if (!refreshToken) {
    throw createError({
      statusCode: 401,
      statusMessage: "Not authenticated with Strava",
    });
  }

  const expiresAt = Number(expiresAtRaw);

  // Check if current access token is still valid (with 60s buffer)
  if (accessToken && isTokenValid(expiresAt)) {
    return { accessToken, isRefreshed: false };
  }

  // Token expired or missing - attempt refresh
  try {
    const refreshed = await refreshStravaToken(refreshToken);

    // Update cookies with new tokens
    setCookie(event, "strava_access_token", refreshed.access_token, getSecureCookieOptions());

    setCookie(event, "strava_refresh_token", refreshed.refresh_token, getSecureCookieOptions());

    setCookie(event, "strava_expires_at", String(refreshed.expires_at), getSecureCookieOptions());

    return { accessToken: refreshed.access_token, isRefreshed: true };
  } catch (error) {
    const failure = error as { response?: { status?: number; _data?: { errors?: Array<{ resource?: string; field?: string; code?: string }> } } };
    const status = failure?.response?.status;
    const errors = failure?.response?._data?.errors;
    const rejected = status === 401 || (status === 400 && Array.isArray(errors) && errors.some(
      (item) => item?.resource === "RefreshToken" && item.field === "refresh_token" && item.code === "invalid",
    ));
    if (!rejected) {
      throw createError({
        statusCode: status === 429 ? 429 : 502,
        statusMessage: "Strava is temporarily unavailable. Please try again.",
        data: { retryable: true },
      });
    }
    clearStravaSession(event);
    throw createError({
      statusCode: 401,
      statusMessage: "Strava token expired. Please re-authenticate.",
      data: { requiresReAuth: true },
    });
  }
}

/**
 * Check if an access token is still valid based on expires_at timestamp.
 * Uses a 60-second safety buffer to avoid edge-case expiry during requests.
 */
function isTokenValid(expiresAt: number): boolean {
  if (!Number.isFinite(expiresAt)) return false;
  const now = Math.floor(Date.now() / 1000);
  return expiresAt > now + 60;
}

/**
 * Refresh Strava access token using the refresh token.
 */
async function refreshStravaToken(
  refreshToken: string
): Promise<StravaTokenResponse> {
  const config = useRuntimeConfig();

  const response = await $fetch<StravaTokenResponse>(
    "https://www.strava.com/oauth/token",
    {
      method: "POST",
      timeout: 30_000,
      retry: 0,
      body: {
        client_id: config.stravaClientId,
        client_secret: config.stravaClientSecret,
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      },
    }
  );

  if (typeof response?.access_token !== "string" || !response.access_token
    || typeof response.refresh_token !== "string" || !response.refresh_token
    || !Number.isFinite(response.expires_at)) {
    throw new Error("Invalid token response from Strava");
  }

  return response;
}
