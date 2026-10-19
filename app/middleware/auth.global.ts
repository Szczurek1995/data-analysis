import { useAppStore } from "~/utils/stores/app";
import { refreshSession, forwardSessionCookies } from "~/utils/refresh-session";

import { activityReturnTo } from '#shared/utils/activity-views';

export default defineNuxtRouteMiddleware(async (to) => {
  const store = useAppStore();
  const headers = import.meta.server ? useRequestHeaders(["cookie"]) : undefined;
  const event = import.meta.server ? useRequestEvent() : undefined;
  let session: { isAuth: boolean };
  try {
    session = await refreshSession(
      () => $fetch.raw<{ isAuth: boolean }>("/api/strava/refresh", { method: "GET", headers, retry: 0 }),
      event ? (cookies) => forwardSessionCookies(event.node.res, cookies) : undefined,
    );
  } catch (error) {
    // Keep the current identity and data; a provider outage is not a logout.
    throw createError({
      statusCode: (error as { statusCode?: number; status?: number })?.statusCode === 429
        || (error as { status?: number })?.status === 429 ? 429 : 503,
      statusMessage: "Could not check your Strava session. Please try again.",
      fatal: true,
    });
  }
  store.setIsAuth(session.isAuth);
  if (!session.isAuth && to.path !== "/login") return navigateTo({ path: "/login", query: { returnTo: activityReturnTo(to.path) } }, { redirectCode: 302 });
  if (session.isAuth && to.path === "/login") return navigateTo(activityReturnTo(to.query.returnTo), { redirectCode: 302 });
});
