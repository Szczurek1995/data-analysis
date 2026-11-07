export interface DateRange { start: string; end: string }
export type GoalMetric = 'distance' | 'seconds' | 'count';
/** A recurring goal for any supported sport; persisted in the legacy runningGoals collection. */
export interface RecurringGoal {
  sport?: string;
  id: string;
  period: 'week' | 'month';
  metric: GoalMetric;
  target: number;
}
export interface ProposedWorkout {
  sport?: string;
  date: string;
  kind: string;
  description: string;
  distance: number | null;
  seconds: number | null;
}
export interface PlannedWorkout extends ProposedWorkout {
  id: string;
  planId: string | null;
  activityId: number | null;
  skipped: boolean;
  notes: string;
  effort: number | null;
}
export interface TrainingPlan {
  id: string;
  createdAt: string;
  title: string;
  /** Missing on legacy plans, which were approved in full. */
  approvedProposalIds?: number[];
  completed?: boolean;
}
export interface PlanApprovalSelection {
  /** Stable positions in the source analysis, independent of edits or removals. */
  proposalIds: number[];
  complete: boolean;
}
export interface AnalysisDeletionOptions {
  /** Present only when the user explicitly confirms these calendar entries. */
  workouts?: PlannedWorkout[];
}
export interface TrainingContext {
  workouts: PlannedWorkout[];
  range: DateRange;
  completedActivities: Array<{ sport?: string; workoutId: string; activityId: number; date: string; distance: number | null; seconds: number | null; averageHeartrate: number | null }>;
}
