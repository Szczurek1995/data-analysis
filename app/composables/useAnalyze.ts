import type {
  ActivityModel,
  AnalysisActivityInput,
  CalendarDateValue,
  AnalyzeResponse,
  ApiError,
  Weekday,
  TrainingGoal,
  ActivitySelection,
} from "#shared/types/domain";
import { currentRange, localDay, shiftDay } from '~/utils/training/metrics';
import { toLocalDate } from '~/utils/activities/activity-dates';

export function nextAnalysisPlanningWeek(now = new Date()) {
  const start = shiftDay(currentRange('week', now).start, 7);
  return { start, end: shiftDay(start, 6) };
}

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
    structuredPlan = false,
    trainingProfile?: import('#shared/utils/training-profile').TrainingProfile,
    ai?: import('#shared/types/ai').AiSelection,
    attempt?: import('#shared/types/analysis-attempt').AnalysisAttemptRequest,
    signal?: AbortSignal,
  ): Promise<{ data: AnalyzeResponse | null; error: ApiError | null }> => {
    try {
      const selected = activities;
      const analysisActivities: AnalysisActivityInput[] = selected.map((activity) => ({
        sport_type: activity.sport_type || activity.type,
        start_date: activity.start_date,
        distance: activity.distance,
        moving_time: activity.moving_time,
        elapsed_time: activity.elapsed_time,
        average_heartrate: activity.average_heartrate ?? null,
        total_elevation_gain: activity.total_elevation_gain ?? null,
      }));
      const dates = selected.map(row => toLocalDate(row.start_date)).filter(Boolean).sort();
      const contextRange = activitySelection.mode === 'range' ? { start: toLocalDate(activitySelection.startAt), end: toLocalDate(activitySelection.endAt) } : { start: dates[0] ?? localDay(new Date()), end: dates.at(-1) ?? localDay(new Date()) };
      const planningWeek = nextAnalysisPlanningWeek();
      const data = await $fetch<AnalyzeResponse>("/api/analyze", {
        method: "POST",
        retry: 0,
        signal,
        body: { ai, attempt, trainingProfile, activities: analysisActivities, activitySelection, description, date, days, distance, selectedDays, longRunDay, trainingGoal,
          ...(structuredPlan ? { structuredPlan: true, trainingContextRange: contextRange, planningWeek } : {}) },
      });
      return { data, error: null };
    } catch (error) {
      return { data: null, error: error as ApiError };
    }
  };

  return { analyze };
}
