import type { H3Event} from "h3";
import { sendRedirect } from "h3";

export default defineEventHandler(async (event: H3Event) => {
  const config = useRuntimeConfig();
  const clientId = config.stravaClientId;
  const redirectUri = `${config.public.appUrl}/api/strava/callback`;
  const scope = "activity:read_all,profile:read_all";
  const url = `https://www.strava.com/oauth/authorize?client_id=${clientId}&response_type=code&redirect_uri=${encodeURIComponent(
    redirectUri
  )}&approval_prompt=auto&scope=${encodeURIComponent(scope)}`;

  return sendRedirect(event, url, 302);
});
