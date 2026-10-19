import type { H3Event } from "h3";
import { sendRedirect } from "h3";
import { randomUUID } from "node:crypto";
import { getSecureCookieOptions } from "../../utils/cookie-options";

import { activityReturnTo } from '#shared/utils/activity-views';

export default defineEventHandler(async (event: H3Event) => {
  const config = useRuntimeConfig();
  const returnTo = activityReturnTo(getQuery(event).returnTo);
  setCookie(event, "strava_oauth_return_to", returnTo, getSecureCookieOptions({ maxAge: 600 }));
  const state = randomUUID();
  setCookie(event, "strava_oauth_state", state, getSecureCookieOptions({ maxAge: 600 }));

  const redirectUri = `${config.public.appUrl}/api/strava/callback`;
  const url = `https://www.strava.com/oauth/authorize?client_id=${config.stravaClientId}&response_type=code&state=${encodeURIComponent(state)}&redirect_uri=${encodeURIComponent(redirectUri)}&approval_prompt=auto&scope=${encodeURIComponent("activity:read_all,profile:read_all")}`;
  return sendRedirect(event, url, 302);
});