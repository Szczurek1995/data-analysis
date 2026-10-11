import type { CalendarDate } from '@internationalized/date';
import type { Weekday, TrainingGoal } from './types';

export interface AnalysisForm {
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