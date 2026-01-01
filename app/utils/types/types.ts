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

export interface AnalysisEntry {
  date: string;
  analysis: string;
  description?: string;
  targetDate?: string;
  targetDistance?: number;
  quantity?: number;
  days?: number;
}

export interface ActivityTypeWithCount {
  type: string;
  count: number;
}

export type WeekBucket = ActivityModel[] & {
  summary: Record<string, number>;
};
