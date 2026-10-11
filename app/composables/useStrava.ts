import type { ActivityModel, ApiError } from "../utils/types/types";
import { useAppStore } from "../utils/stores/app";

export function useStrava() {
  const store = useAppStore();
  const firestoreData = useFirestoreData();
  const fetchActivities = async (
    params: { mode?: "sync" | "history"; quantity?: number } = {}
  ): Promise<{ data: ActivityModel[] | null; error: ApiError | null }> => {
    try {
      const { mode = "sync", quantity = 100 } = params;
      const data = await $fetch<ActivityModel[]>(
        `/api/strava/activities?mode=${mode}&quantity=${quantity}`
      );
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as ApiError };
    }
  };

  const auth = async () => {
    window.location.href = "/api/strava/auth";
  };

  const logout = async (options: { disconnectStrava?: boolean } = {}) => {
    try {
      await $fetch(options.disconnectStrava ? "/api/strava/disconnect" : "/api/strava/logout", { method: "POST" });
    } catch {
      return { success: false, error: options.disconnectStrava
        ? "Could not disconnect your Strava account. Please try again or revoke access in your Strava settings."
        : "Could not log out. Check your connection to the app and try again." };
    }
    // Strava cookies have been cleared. Firebase failure must not stop logout.
    try { await firestoreData.disconnect(); }
    catch { /* Full reload also discards Firebase's in-memory session. */ }
    store.setActivities([]);
    store.setNewData(false);
    store.setIsAuth(false);
    window.location.href = "/login";
    return { success: true };
  };

  return { fetchActivities, auth, logout };
}
