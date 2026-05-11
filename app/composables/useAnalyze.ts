import type {
  ActivityModel,
  CalendarDateValue,
  AnalyzeResponse,
  ApiError,
} from "../utils/types/types";

export function useAnalyze() {
  const analyze = async (
    activities: ActivityModel[],
    description?: string,
    date?: CalendarDateValue | null,
    days?: number,
    distance?: string
  ): Promise<{ data: AnalyzeResponse | null; error: ApiError | null }> => {
    try {
      const data = await $fetch<AnalyzeResponse>("/api/analyze", {
        method: "POST",
        body: { activities, description, date, days, distance },
      });
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as ApiError };
    }
  };

  return { analyze };
}
