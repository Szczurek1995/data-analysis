import type { H3Event } from "h3";
import { getRequestURL, sendRedirect, setHeader } from "h3";
import { randomUUID } from "node:crypto";
import { getSecureCookieOptions } from "../../utils/cookie-options";

import { activityReturnTo } from '#shared/utils/activity-views';

export default defineEventHandler(async (event: H3Event) => {
  const config = useRuntimeConfig();
  const returnTo = activityReturnTo(getQuery(event).returnTo);
  const appUrl = new URL(config.public.appUrl);
  setHeader(event, 'Cache-Control', 'no-store');
  // Host-only state cookies must be created on the same origin as the callback.
  // In particular, localhost and 127.0.0.1 do not share browser cookies.
  if (getRequestURL(event, { xForwardedHost: false, xForwardedProto: false }).origin !== appUrl.origin) {
    const canonicalAuthUrl = new URL('/api/strava/auth', appUrl);
    canonicalAuthUrl.searchParams.set('returnTo', returnTo);
    return sendRedirect(event, canonicalAuthUrl.href, 302);
  }
  setCookie(event, "strava_oauth_return_to", returnTo, getSecureCookieOptions({ maxAge: 600 }));
  const state = randomUUID();
  setCookie(event, "strava_oauth_state", state, getSecureCookieOptions({ maxAge: 600 }));

  const redirectUri = new URL('/api/strava/callback', appUrl).href;
  const url = `https://www.strava.com/oauth/authorize?client_id=${config.stravaClientId}&response_type=code&state=${encodeURIComponent(state)}&redirect_uri=${encodeURIComponent(redirectUri)}&approval_prompt=auto&scope=${encodeURIComponent("activity:read_all,profile:read_all")}`;
  return sendRedirect(event, url, 302);
});
