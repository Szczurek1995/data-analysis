import { useAppStore } from "~/utils/stores/app";

export default defineNuxtRouteMiddleware(async (to) => {
  const { setIsAuth } = useAppStore();

  try {
    const headers = import.meta.server ? useRequestHeaders(["cookie"]) : undefined;

    const session = await $fetch<{ isAuth: boolean }>("/api/strava/refresh", {
      method: "GET",
      headers,
    });

    setIsAuth(session.isAuth);

    if (!session.isAuth) {
      if (to.path !== "/login") {
        return navigateTo("/login", { redirectCode: 302 });
      }
      return;
    }

    if (to.path === "/login") {
      return navigateTo("/", { redirectCode: 302 });
    }
  } catch {
    setIsAuth(false);
    if (to.path !== "/login") {
      return navigateTo("/login", { redirectCode: 302 });
    }
  }
});
