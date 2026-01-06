import type { ActivityModel } from "../utils/types/types";

export function useAnalyze() {
  const analyze = async (
    activities: ActivityModel[],
    description?: string,
    date?: {
      calendar: {
        identifier: string;
      };
      day: number;
      era: string;
      month: number;
      year: number;
    },
    days?: number,
    distance?: string
  ) => {
    try {
      const data = await $fetch("/api/analyze", {
        method: "POST",
        body: { activities, description, date, days, distance },
      });
      return { data, error: null };
    } catch (error) {
      return { data: null, error };
    }
  };

  return { analyze };
}
