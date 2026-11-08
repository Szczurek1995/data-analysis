import type { CalendarDate } from '@internationalized/date';
import type { Weekday, TrainingGoal } from '#shared/types/domain';

export interface AnalysisForm {
  trainingProfile?: import('#shared/utils/training-profile').TrainingProfile;
  days: number;
  daysAISuggestion: boolean;
  distance: string;
  customDistance: string;
  date: CalendarDate | null;
  description: string;
  selectedDays: Weekday[];
  longRunDay: Weekday | null;
  trainingGoal: TrainingGoal;
  activitySelectionMode: 'latest' | 'range';
  activityLimit: number;
  activityRangeStart: string;
  activityRangeEnd: string;
}
