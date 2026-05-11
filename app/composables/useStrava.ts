import type { ActivityModel, ApiError } from "../utils/types/types";

export function useStrava() {
  const fetchActivities = async (
    params: { page?: number; per_page?: number } = {}
  ): Promise<{ data: ActivityModel[] | null; error: ApiError | null }> => {
    try {
      const { page = 1, per_page = 50 } = params;
      const data = await $fetch<ActivityModel[]>(
        `/api/strava/activities?page=${page}&per_page=${per_page}`
      );
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as ApiError };
    }
  };

  const auth = async () => {
    window.location.href = "/api/strava/auth";
  };

  const logout = async () => {
    try {
      await $fetch("/api/strava/logout", { method: "POST" });
      window.location.href = "/";
    } catch (error) {
      return { success: false, error: "Logout failed" };
    }
  };

  return { fetchActivities, auth, logout };
}
