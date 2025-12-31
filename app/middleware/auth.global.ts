export default defineNuxtRouteMiddleware(async (to) => {
  try {
    const headers = process.server ? useRequestHeaders(["cookie"]) : undefined;

    const session = await $fetch<{ isAuth: boolean }>("/api/strava/refresh", {
      method: "GET",
      headers,
    });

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
    if (to.path !== "/login") {
      return navigateTo("/login", { redirectCode: 302 });
    }
  }
});
