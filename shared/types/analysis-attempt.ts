import type { AiSelection } from './ai';
import type { ActivitySelection, TrainingPreferences, AnalysisEntry } from './domain';

export const ANALYSIS_ATTEMPT_PAGE_SIZE = 20;
export const ANALYSIS_ATTEMPT_STALE_MS = 300_000;
export const ATTEMPT_STAGES = ['availability', 'context', 'limits', 'generation', 'validation'] as const;
export type AttemptStage = typeof ATTEMPT_STAGES[number];
export type AttemptStatus = 'running' | 'generated' | 'failed' | 'cancelled';

export interface AnalysisRetryMetadata {
  candidateActivityIds: number[];
  selectedActivityIds: number[];
  days: number;
  daysAISuggestion: boolean;
  distance: string;
  customDistance: string;
}
export interface AnalysisAttemptRequest {
  id: string;
  sourceAttemptId?: string;
  retry?: AnalysisRetryMetadata;
}
export type AnalysisAttemptOptions = Omit<TrainingPreferences, 'ai' | 'activitySelection'> & { activitySelection: ActivitySelection };
export interface AnalysisAttempt {
  version: 1;
  id: string;
  rootAttemptId: string;
  sourceAttemptId: string | null;
  createdAt: string;
  finishedAt: string | null;
  durationMs: number | null;
  status: AttemptStatus;
  requestedAi: AiSelection;
  actualAi: AiSelection | null;
  options: AnalysisAttemptOptions;
  candidateActivityIds: number[];
  selectedActivityIds: number[];
  retryAvailable: boolean;
  stages: { name: AttemptStage; startedAt: string; finishedAt: string | null; durationMs: number | null }[];
  error: { code: string; message: string; stage: AttemptStage } | null;
  resultId: string;
  saveConfirmedAt: string | null;
}
export interface AnalysisAttemptFilters {
  status?: AttemptStatus;
  provider?: AiSelection['provider'];
  model?: string;
  from?: string;
  to?: string;
  rootAttemptId?: string;
}
export interface AnalysisAttemptPage { entries: AnalysisAttempt[]; nextCursor: string | null }
export interface AnalysisAttemptDetail {
  attempt: AnalysisAttempt;
  source: AnalysisAttempt | null;
  resultExists: boolean;
  result: AnalysisEntry | null;
}
