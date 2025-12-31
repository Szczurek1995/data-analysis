import { useAppStore } from "~/utils/stores/app";

export default defineNuxtPlugin(async () => {
  const { setIsAuth } = useAppStore();

  try {
    const session = await $fetch("/api/strava/refresh", { method: "GET" });

    setIsAuth(session.isAuth);
  } catch {
    setIsAuth(false);
  }
});
