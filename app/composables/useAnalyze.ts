import type {
  ActivityModel,
  AnalysisActivityInput,
  CalendarDateValue,
  AnalyzeResponse,
  ApiError,
  Weekday,
  TrainingGoal,
  ActivitySelection,
} from "../utils/types/types";

export function useAnalyze() {
  const analyze = async (
    activities: ActivityModel[],
    activitySelection: ActivitySelection,
    description?: string,
    date?: CalendarDateValue | null,
    days?: number,
    distance?: string,
    selectedDays?: Weekday[],
    longRunDay?: Weekday,
    trainingGoal?: TrainingGoal,
  ): Promise<{ data: AnalyzeResponse | null; error: ApiError | null }> => {
    try {
      const analysisActivities: AnalysisActivityInput[] = activities.map((activity) => ({
        sport_type: activity.sport_type || activity.type,
        start_date: activity.start_date,
        distance: activity.distance,
        moving_time: activity.moving_time,
        elapsed_time: activity.elapsed_time,
        average_heartrate: activity.average_heartrate ?? null,
        total_elevation_gain: activity.total_elevation_gain ?? null,
      }));
      const data = await $fetch<AnalyzeResponse>("/api/analyze", {
        method: "POST",
        body: { activities: analysisActivities, activitySelection, description, date, days, distance, selectedDays, longRunDay, trainingGoal },
      });
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as ApiError };
    }
  };

  return { analyze };
}