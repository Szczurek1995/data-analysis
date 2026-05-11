import type {
  ActivityModel,
  CalendarDateValue,
  AnalyzeResponse,
  ApiError,
  Weekday,
  TrainingGoal,
} from "../utils/types/types";

export function useAnalyze() {
  const analyze = async (
    activities: ActivityModel[],
    description?: string,
    date?: CalendarDateValue | null,
    days?: number,
    distance?: string,
    selectedDays?: Weekday[],
    longRunDay?: Weekday,
    trainingGoal?: TrainingGoal
  ): Promise<{ data: AnalyzeResponse | null; error: ApiError | null }> => {
    try {
      const data = await $fetch<AnalyzeResponse>("/api/analyze", {
        method: "POST",
        body: {
          activities,
          description,
          date,
          days,
          distance,
          selectedDays,
          longRunDay,
          trainingGoal,
        },
      });
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as ApiError };
    }
  };

  return { analyze };
}
