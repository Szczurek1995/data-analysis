import type { AnalysisDeletionOptions, PlannedWorkout } from '#shared/types/training';
import { validateWorkout } from '#shared/utils/training';

/** Remove only the reviewed calendar entries, then delete the selected analyses. */
export async function deleteAnalysisSelection(ids: string[], options: AnalysisDeletionOptions, source: {
  isCurrent(): boolean;
  trainingLoaded(): boolean;
  workouts(): PlannedWorkout[];
  deleteWorkout(row: PlannedWorkout): Promise<void>;
  deleteEntries(ids: string[]): Promise<void>;
}) {
  const selected = [...new Set(ids)];
  if (!selected.length || selected.some(id => typeof id !== 'string' || !id || id.includes('/') || id === '.' || id === '..')) throw new Error('Select valid analyses to delete.');
  const check = () => { if (!source.isCurrent()) throw new Error('The account has changed.'); };
  check();
  if (options.workouts !== undefined) {
    if (!source.trainingLoaded()) throw new Error('Wait for the calendar workouts to load before deleting them.');
    const reviewed = options.workouts.map(validateWorkout);
    const current = source.workouts().filter(row => row.planId !== null && selected.includes(row.planId));
    const reviewedIds = new Set(reviewed.map(row => row.id));
    if (reviewedIds.size !== reviewed.length || reviewed.length !== current.length || current.some(row => !reviewedIds.has(row.id)) || reviewed.some(row => row.planId === null || !selected.includes(row.planId))) {
      throw new Error('The linked calendar workouts have changed. Review the deletion again.');
    }
    // Reuse reciprocal-link transactions. Keep the analyses if a calendar write fails.
    for (const row of reviewed) { check(); await source.deleteWorkout(row); }
  }
  check();
  await source.deleteEntries(selected);
  check();
}
