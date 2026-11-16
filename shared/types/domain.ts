/** Only these activity fields are sent to the analysis API. */
export interface AnalysisActivityInput {
  sport_type: string;
  start_date: string;
  distance: number;
  moving_time: number;
  elapsed_time: number;
  average_heartrate: number | null;
  total_elevation_gain: number | null;
}
export interface ActivityModel {
  id: number;
  name: string;
  start_date: string;
  sport_type: string;
  distance: number;
  type: string;
  elapsed_time: number;
  moving_time: number;
  max_heartrate: number;
  average_heartrate: number;
  total_elevation_gain: number;
}

/**
 * Represents a calendar date value from @internationalized/date.
 * Used for date picker values and API payloads.
 */
export interface CalendarDateValue {
  calendar: {
    identifier: string;
  };
  day: number;
  era: string;
  month: number;
  year: number;
}

/** Days of the week */
export type Weekday = "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";

export const WEEKDAYS: { value: Weekday; label: string; short: string }[] = [
  { value: "monday", label: "Monday", short: "Mon" },
  { value: "tuesday", label: "Tuesday", short: "Tue" },
  { value: "wednesday", label: "Wednesday", short: "Wed" },
  { value: "thursday", label: "Thursday", short: "Thu" },
  { value: "friday", label: "Friday", short: "Fri" },
  { value: "saturday", label: "Saturday", short: "Sat" },
  { value: "sunday", label: "Sunday", short: "Sun" },
];

/** Training goal for the analysis */
export type TrainingGoal = "race" | "endurance" | "speed" | "weight_loss" | "general_fitness";

export const TRAINING_GOALS: { value: TrainingGoal; label: string }[] = [
  { value: "race", label: "Race preparation" },
  { value: "endurance", label: "Build endurance" },
  { value: "speed", label: "Improve speed" },
  { value: "weight_loss", label: "Weight loss" },
  { value: "general_fitness", label: "General fitness" },
];

/** Preset race distances */
export const DISTANCE_PRESETS: { value: string; label: string }[] = [
  { value: "5km", label: "5K" },
  { value: "10km", label: "10K" },
  { value: "21.1km", label: "Half Marathon" },
  { value: "42.2km", label: "Marathon" },
];

export interface AnalysisEntry {
  attemptId?: string;
  rejectedProposalIds?: number[];
  ai?: import('./ai').AiSelection;
  trainingProfile?: import('../utils/training-profile').TrainingProfile;
  proposedWorkouts?: import('./training').ProposedWorkout[];
  /** Stable key for list rendering and delete (backfilled on load if missing). */
  id?: string;
  date: string;
  analysis: string;
  description?: string;
  targetDate?: CalendarDateValue;
  targetDistance?: string;
  quantity?: number;
  days?: number;
  /** Available weekdays; the requested number of training days is stored separately in days. */
  selectedDays?: Weekday[];
  longRunDay?: Weekday;
  trainingGoal?: TrainingGoal;
  activitySelection?: ActivitySelection;
}

export type ActivitySelection =
  | { mode: "latest"; limit: number }
  | { mode: "range"; startAt: string; endAt: string };

/** Response from the /api/analyze endpoint */
export interface AnalyzeResponse {
  attemptId?: string;
  ai?: import('./ai').AiSelection;
  analysis: string;
  proposedWorkouts?: import('./training').ProposedWorkout[];
}

/** Structured API error shape returned by $fetch on failure */
export interface ApiError {
  statusCode?: number;
  status?: number;
  statusMessage?: string;
  message?: string;
  data?: {
    statusMessage?: string;
    requiresReAuth?: boolean;
    retryAfterSeconds?: number;
    data?: { retryAfterSeconds?: number; code?: string };
    errors?: Array<{ field: string; message: string }>;
    code?: string;
  };
}

export interface ActivityTypeWithCount {
  type: string;
  count: number;
}

export type WeekBucket = ActivityModel[] & {
  summary: Record<string, number>;
};

export interface TableColumnsHr {
  name: ColumnsHr;
  label: string;
  width?: number;
  show: boolean;
  edit?: boolean;
  showOnlyForActivities?: string[];
  hideOnlyForActivities?: string[];
}

export enum ColumnsHr {
  WEEK = "week",
  WEEK_DISTANCE = "week_distance",
  PROGRESS = "progress",
  LP = "lp",
  DATE = "date",
  NAME = "name",
  TYPE = "type",
  DISTANCE = "distance",
  TIME = "time",
  PACE = "pace",
  AVG_MAX_HR = "avg_max_hr",
  ELEV_GAIN = "elev_gain",
}

export const ColumnsHrLabels: Record<ColumnsHr, string> = {
  [ColumnsHr.WEEK]: "Week",
  [ColumnsHr.WEEK_DISTANCE]: "Week distance",
  [ColumnsHr.PROGRESS]: "Progress",
  [ColumnsHr.LP]: "Lp",
  [ColumnsHr.DATE]: "Date",
  [ColumnsHr.NAME]: "Name",
  [ColumnsHr.TYPE]: "Type",
  [ColumnsHr.DISTANCE]: "Distance",
  [ColumnsHr.TIME]: "Time",
  [ColumnsHr.PACE]: "Pace",
  [ColumnsHr.AVG_MAX_HR]: "AVG/MAX HR",
  [ColumnsHr.ELEV_GAIN]: "Elev gain",
};

export interface TrainingPreferences {
  ai?: import('./ai').AiPreferences;
  trainingProfile?: import('../utils/training-profile').TrainingProfile;
  days: number; daysAISuggestion: boolean; distance: string; customDistance: string;
  date: CalendarDateValue | null; description: string; selectedDays: Weekday[];
  longRunDay: Weekday | null; trainingGoal: TrainingGoal; activitySelection?: ActivitySelection;
}
export interface AnalysisRequest {
  attempt?: unknown;
  ai?: unknown;
  trainingProfile?: unknown;
  structuredPlan?: unknown;
  trainingContextRange?: unknown;
  planningWeek?: unknown;
  activities: unknown; description?: unknown; date?: unknown; days?: unknown; distance?: unknown;
  selectedDays?: unknown; longRunDay?: unknown; trainingGoal?: unknown; activitySelection?: unknown;
}
export const WEEKDAY_VALUES = WEEKDAYS.map(day => day.value);
export const TRAINING_GOAL_VALUES = TRAINING_GOALS.map(goal => goal.value);
