import { legacyTrainingProfile, plannedSports, validateTrainingProfile, type TrainingProfile } from '#shared/utils/training-profile';
import { analysisPlanningWindow, analysisScheduleError, competitionDateIso } from '#shared/utils/analysis-planning';
import { hasWorkoutTableAfter, validateAnalysisSchedule } from '../utils/analysis-plan-validation';
import { sportId, activitySeconds } from '#shared/utils/sports';
import { validateArray, validateString, validateNumber, validateDateObject, collectErrors, type ValidationError } from "../utils/validation";
import { requireStravaUser } from "../utils/strava-user";
import { firebaseAdmin } from "../utils/firebase";
import { consumeAnalysisQuota } from "../utils/analysis-quota";
import { loadPreviousAnalysis } from "../utils/analysis-history";

import { readLimitedJsonBody } from "../utils/read-json-body";

import { WEEKDAY_VALUES as WEEKDAYS, TRAINING_GOAL_VALUES as TRAINING_GOALS, type Weekday, type TrainingGoal, type AnalysisRequest, type ActivitySelection } from '#shared/types/domain';
import { generateProviderAnalysis } from '../utils/ai-generation';
import { buildAnalysisPrompt, type AnalysisPreferences } from '../utils/analysis-prompt';
import { parseAiSelection, validateAiSelection } from '../utils/ai-models';
import { loadTrainingContext, parseTrainingRange } from '../utils/training-context';
import { parsePlanResponse } from '#shared/utils/training';
import type { DateRange } from '#shared/types/training';
import { createAnalysisAttempt, parseAttemptRequest } from '../utils/analysis-attempts';
import { analysisRequestCancellation } from '../utils/analysis-cancellation';

type AnalysisActivity = {
  type: string | null;
  distanceKm: number | null;
  movingTimeSeconds: number | null;
  elapsedTimeSeconds: number | null;
  startDate: string;
  averageHeartrate: number | null;
  elevationGainMeters: number | null;
};

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function normalizeActivities(value: unknown): { activities: AnalysisActivity[]; errors: ValidationError[] } {
  if (!Array.isArray(value)) return { activities: [], errors: [] };
  const activities: AnalysisActivity[] = [];
  const errors: ValidationError[] = [];

  value.forEach((raw, index) => {
    if (!raw || typeof raw !== "object") {
      errors.push({ field: `activities[${index}]`, message: "Must be an object" });
      return;
    }
    const item = raw as Record<string, unknown>;
    const distance = finiteNumber(item.distance);
    const movingTime = finiteNumber(item.moving_time);
    const elapsedTime = finiteNumber(item.elapsed_time);
    const startDate = typeof item.start_date === "string" ? new Date(item.start_date) : null;
    const type = item.sport_type ?? item.type;

    if (item.distance != null && (distance === null || distance < 0)) errors.push({ field: `activities[${index}].distance`, message: "Must be a non-negative number" });
    if (item.moving_time != null && (movingTime === null || movingTime < 0)) errors.push({ field: `activities[${index}].moving_time`, message: "Must be a non-negative number" });
    if (item.elapsed_time != null && (elapsedTime === null || elapsedTime < 0)) errors.push({ field: `activities[${index}].elapsed_time`, message: "Must be a non-negative number" });
    if (!startDate || Number.isNaN(startDate.getTime())) errors.push({ field: `activities[${index}].start_date`, message: "Must be a valid date string" });
    if (type !== undefined && (typeof type !== "string" || type.length > 100)) errors.push({ field: `activities[${index}].type`, message: "Must be a string up to 100 characters" });

    if ((item.distance != null && (distance === null || distance < 0)) || (item.moving_time != null && (movingTime === null || movingTime < 0)) || (item.elapsed_time != null && (elapsedTime === null || elapsedTime < 0)) || !startDate || Number.isNaN(startDate.getTime()) || (type !== undefined && typeof type !== "string")) return;
    activities.push({
      type: typeof type === "string" ? type : null,
      distanceKm: distance === null ? null : distance / 1000,
      movingTimeSeconds: activitySeconds(item),
      elapsedTimeSeconds: elapsedTime,
      startDate: startDate.toISOString(),
      averageHeartrate: finiteNumber(item.average_heartrate),
      elevationGainMeters: finiteNumber(item.total_elevation_gain),
    });
  });
  return { activities, errors };
}

function parseActivitySelection(value: unknown): { selection: ActivitySelection | null; errors: ValidationError[] } {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { selection: null, errors: [{ field: "activitySelection", message: "Must select latest activities or a date range" }] };
  }
  const input = value as Record<string, unknown>;
  if (input.mode === "latest") {
    const limit = input.limit;
    if (!Number.isSafeInteger(limit) || (limit as number) < 1 || (limit as number) > 100) {
      return { selection: null, errors: [{ field: "activitySelection.limit", message: "Must be an integer from 1 to 100" }] };
    }
    return { selection: { mode: "latest", limit: limit as number }, errors: [] };
  }
  if (input.mode === "range") {
    const startAt = typeof input.startAt === "string" ? new Date(input.startAt) : null;
    const endAt = typeof input.endAt === "string" ? new Date(input.endAt) : null;
    if (!startAt || !endAt || Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime()) || startAt > endAt) {
      return { selection: null, errors: [{ field: "activitySelection", message: "Must contain a valid chronological date range" }] };
    }
    return { selection: { mode: "range", startAt: startAt.toISOString(), endAt: endAt.toISOString() }, errors: [] };
  }
  return { selection: null, errors: [{ field: "activitySelection.mode", message: "Must be latest or range" }] };
}

function selectActivities(activities: AnalysisActivity[], selection: ActivitySelection): { activities: AnalysisActivity[]; errors: ValidationError[] } {
  const newestFirst = [...activities].sort((left, right) => Date.parse(right.startDate) - Date.parse(left.startDate));
  if (selection.mode === "latest") {
    if (newestFirst.length > selection.limit) {
      return { activities: [], errors: [{ field: "activities", message: "Must not exceed the selected latest activity limit" }] };
    }
    return { activities: newestFirst, errors: [] };
  }
  const start = Date.parse(selection.startAt);
  const end = Date.parse(selection.endAt);
  if (newestFirst.some((activity) => Date.parse(activity.startDate) < start || Date.parse(activity.startDate) > end)) {
    return { activities: [], errors: [{ field: "activities", message: "All activities must be inside the selected date range" }] };
  }
  return { activities: newestFirst, errors: [] };
}
function parsePreferences(body: AnalysisRequest): { preferences: AnalysisPreferences | null; errors: ValidationError[] } {
  const errors: ValidationError[] = [];
  let trainingProfile: TrainingProfile;
  try { trainingProfile = body.trainingProfile === undefined ? legacyTrainingProfile(typeof body.distance === 'string' ? body.distance : undefined) : validateTrainingProfile(body.trainingProfile); }
  catch (cause) { return { preferences: null, errors: [{ field: 'trainingProfile', message: cause instanceof Error ? cause.message : 'Invalid profile' }] }; }
  const selectedDays = body.selectedDays === undefined
    ? []
    : Array.isArray(body.selectedDays)
      ? body.selectedDays.filter((day): day is Weekday => typeof day === "string" && WEEKDAYS.includes(day as Weekday))
      : [];

  if (body.selectedDays !== undefined) {
    if (!Array.isArray(body.selectedDays) || body.selectedDays.length > WEEKDAYS.length || selectedDays.length !== body.selectedDays.length || new Set(selectedDays).size !== selectedDays.length) {
      errors.push({ field: "selectedDays", message: "Must contain unique valid weekdays" });
    }
  }

  const longRunDay = body.longRunDay === undefined || body.longRunDay === null
    ? null
    : typeof body.longRunDay === "string" && WEEKDAYS.includes(body.longRunDay as Weekday)
      ? body.longRunDay as Weekday
      : null;
  if (body.longRunDay !== undefined && body.longRunDay !== null && longRunDay === null) {
    errors.push({ field: "longRunDay", message: "Must be a valid weekday" });
  }
  if (longRunDay && trainingProfile.focus !== 'triathlon' && trainingProfile.primarySport !== 'Run') errors.push({ field: 'longRunDay', message: 'Only available for running preparation' });
  if (longRunDay && !selectedDays.includes(longRunDay)) {
    errors.push({ field: "longRunDay", message: "Must be included in selectedDays" });
  }

  const trainingGoal = body.trainingGoal === undefined || body.trainingGoal === null
    ? null
    : typeof body.trainingGoal === "string" && TRAINING_GOALS.includes(body.trainingGoal as TrainingGoal)
      ? body.trainingGoal as TrainingGoal
      : null;
  if (body.trainingGoal !== undefined && body.trainingGoal !== null && trainingGoal === null) {
    errors.push({ field: "trainingGoal", message: "Must be a supported training goal" });
  }

  const days = body.days === undefined || body.days === null ? null : Number(body.days);
  const scheduleError = analysisScheduleError(days, selectedDays);
  if (scheduleError) errors.push({ field: 'selectedDays', message: scheduleError });

  if (errors.length > 0) return { preferences: null, errors };
  const date = body.date && typeof body.date === 'object' ? body.date as NonNullable<AnalysisPreferences['date']> : null;
  return {
    preferences: {
      trainingProfile,
      description: typeof body.description === "string" ? body.description : "",
      date: date ? { day: date.day, month: date.month, year: date.year } : null,
      days,
      distance: typeof body.distance === "string" ? body.distance : null,
      selectedDays,
      longRunDay,
      trainingGoal,
    },
    errors,
  };
}

export default defineEventHandler(async (event) => {
  const { uid } = await requireStravaUser(event);
  const rawBody = await readLimitedJsonBody(event);
  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    throw createError({ statusCode: 400, statusMessage: "Validation failed", data: { errors: [{ field: "body", message: "Must be an object" }] } });
  }
  const body = rawBody as AnalysisRequest;
  let contextRange: DateRange | null = null, planningWeek: DateRange | null = null;
  if (body.structuredPlan !== undefined && typeof body.structuredPlan !== 'boolean') throw createError({ statusCode: 400, statusMessage: 'Invalid structured plan option' });
  if (body.structuredPlan) {
    try {
      contextRange = parseTrainingRange(body.trainingContextRange);
      planningWeek = parseTrainingRange(body.planningWeek);
      const days = (Date.parse(planningWeek.end) - Date.parse(planningWeek.start)) / 86_400_000;
      if (days !== 6) throw new Error('Invalid planning week.');
    } catch { throw createError({ statusCode: 400, statusMessage: 'Choose a valid analysis period and a seven-day planning week' }); }
  }

  const errors = collectErrors([
    validateArray(body.activities, "activities", { maxLength: 100, minLength: 1 }),
    validateString(body.description, "description", { maxLength: 2000 }),
    validateDateObject(body.date, "date"),
    validateNumber(body.days, "days", { min: 1, max: 7, integer: true }),
    validateString(body.distance, "distance", { maxLength: 10 }),
  ]);
  const { preferences, errors: preferenceErrors } = parsePreferences(body);
  const { selection, errors: selectionErrors } = parseActivitySelection(body.activitySelection);
  errors.push(...preferenceErrors, ...selectionErrors);
  if (errors.length > 0 || !preferences || !selection) throw createError({ statusCode: 400, statusMessage: "Validation failed", data: { errors } });

  if (body.trainingProfile !== undefined && preferences.trainingGoal === 'race' && (!preferences.trainingProfile.event || !preferences.date || Date.UTC(preferences.date.year, preferences.date.month - 1, preferences.date.day + 1) <= Date.now())) throw createError({ statusCode: 400, statusMessage: 'Choose a valid event and a current or future date' });
  let planningWindow: DateRange | null = null;
  if (planningWeek) {
    try { planningWindow = analysisPlanningWindow(planningWeek, preferences.trainingGoal, preferences.date); }
    catch (cause) { throw createError({ statusCode: 400, statusMessage: cause instanceof Error ? cause.message : 'Choose a valid competition date.' }); }
  }
  const normalized = normalizeActivities(body.activities);
  if (normalized.errors.length > 0) {
    throw createError({ statusCode: 400, statusMessage: "Invalid activity data", data: { errors: normalized.errors } });
  }
  const chosenActivities = selectActivities(normalized.activities, selection);
  if (chosenActivities.errors.length > 0) {
    throw createError({ statusCode: 400, statusMessage: "Invalid activity selection", data: { errors: chosenActivities.errors } });
  }

  const config = useRuntimeConfig();
  const ai = parseAiSelection(body.ai);
  const db = firebaseAdmin().db;
  const metadata = parseAttemptRequest(body.attempt, chosenActivities.activities.length);
  if (metadata.retry && metadata.retry.daysAISuggestion !== (preferences.days === null)) throw createError({ statusCode: 400, statusMessage: 'Inconsistent AI day suggestion' });
  const attempt = await createAnalysisAttempt(db, uid, metadata, { requestedAi: ai, options: {
    trainingProfile: preferences.trainingProfile, days: metadata.retry?.days ?? preferences.days ?? 3,
    daysAISuggestion: preferences.days === null, distance: metadata.retry?.distance ?? preferences.distance ?? '',
    customDistance: metadata.retry?.customDistance ?? '', date: preferences.date ? { ...preferences.date, calendar: { identifier: 'gregory' }, era: 'AD' } : null, description: preferences.description,
    selectedDays: preferences.selectedDays, longRunDay: preferences.longRunDay, trainingGoal: preferences.trainingGoal ?? 'endurance', activitySelection: selection,
  } });
  const cancellation = analysisRequestCancellation(event);
  const checkCancellation = () => cancellation.signal.throwIfAborted();
  try {
    checkCancellation();
    await attempt.stage('availability');
    await validateAiSelection(ai, config, body.ai === undefined);
    checkCancellation();
    await attempt.stage('context');
    const trainingContext = contextRange ? await loadTrainingContext(db, uid, contextRange) : null;
    const upcomingContext = planningWindow ? await loadTrainingContext(db, uid, planningWindow) : null;
    const previousAnalysis = await loadPreviousAnalysis(db, uid);
    checkCancellation();
    await attempt.stage('limits');
    checkCancellation();
    try {
      await consumeAnalysisQuota(db, uid);
    } catch (cause) {
      const failure = cause as { statusCode?: number; data?: { retryAfterSeconds?: number } };
      if (failure.statusCode === 429 && failure.data?.retryAfterSeconds) {
        setHeader(event, 'Retry-After', failure.data.retryAfterSeconds);
      }
      throw cause;
    }
    const prompt = buildAnalysisPrompt({ preferences, activities: chosenActivities.activities, structuredPlan: Boolean(body.structuredPlan), planningWeek: planningWindow, trainingContext, upcomingContext, previousAnalysis });
    await attempt.stage('generation');
    checkCancellation();
    const generated = await generateProviderAnalysis(ai, config, prompt, cancellation.signal);
    const analysis = generated.text;
    await attempt.stage('validation', generated.ai);
    checkCancellation();
    if (body.structuredPlan) {
      let result: ReturnType<typeof parsePlanResponse>;
      try {
        const allowedSports = plannedSports(preferences.trainingProfile);
        result = parsePlanResponse(analysis, body.trainingProfile !== undefined ? allowedSports : undefined);
        if (result.proposedWorkouts.some(row => !allowedSports.includes(sportId(row.sport ?? 'Run')))) throw new Error('Plan contains a sport outside the training profile.');
        if (result.proposedWorkouts.length > 14) throw new Error('Too many proposed workouts.');
      } catch { throw createError({ statusCode: 502, statusMessage: 'AI returned an invalid training plan. Please try again.', data: { code: 'ai_invalid_plan' } }); }
      if (result.proposedWorkouts.some(row => row.date < planningWindow!.start || row.date > planningWindow!.end)) {
        throw createError({ statusCode: 502, statusMessage: `AI returned workouts outside the planning period (${planningWindow!.start} to ${planningWindow!.end}). ${preferences.trainingGoal === 'race' ? 'Race preparation must end on the competition date. ' : ''}Please generate a new analysis.`, data: { code: 'ai_invalid_plan_dates' } });
      }
      if (preferences.trainingGoal === 'race' && hasWorkoutTableAfter(result.analysis, planningWindow!.end)) {
        throw createError({ statusCode: 502, statusMessage: `AI returned a training table after the preparation period ending on ${planningWindow!.end}. Please generate a new analysis.`, data: { code: 'ai_invalid_plan_dates' } });
      }
      validateAnalysisSchedule(result, planningWindow!, planningWeek!, preferences.days, preferences.selectedDays, preferences.trainingGoal === 'race' ? competitionDateIso(preferences.date) : null);
      await attempt.finish(generated.ai);
      return { ...result, ai: generated.ai, attemptId: attempt.id };
    }
    await attempt.finish(generated.ai);
    return { analysis, ai: generated.ai, attemptId: attempt.id };
  } catch (cause) {
    const failure = cancellation.signal.aborted ? cancellation.signal.reason : cause;
    await attempt.finish(undefined, failure);
    throw failure;
  } finally {
    cancellation.dispose();
  }
});
