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

export interface AnalysisEntry {
  date: string;
  analysis: string;
  description?: string;
  targetDate?: CalendarDateValue;
  targetDistance?: string;
  quantity?: number;
  days?: number;
}

/** Response from the /api/analyze endpoint */
export interface AnalyzeResponse {
  analysis: string;
}

/** Structured API error shape returned by $fetch on failure */
export interface ApiError {
  statusCode?: number;
  status?: number;
  statusMessage?: string;
  message?: string;
  data?: {
    requiresReAuth?: boolean;
    errors?: Array<{ field: string; message: string }>;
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
