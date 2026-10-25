import { describe, expect, it, vi } from 'vitest';
import type { PlannedWorkout } from '../../../shared/types/training';
import { deleteAnalysisSelection } from '../../../app/services/analysis/analysis-deletion';

const row = (id: string, planId: string | null = 'analysis', activityId: number | null = null): PlannedWorkout => ({ id, planId, activityId, date: '2026-10-24', kind: 'Run', description: '', distance: null, seconds: null, notes: 'Keep unless confirmed', effort: 5, skipped: false });
function setup(rows: PlannedWorkout[]) {
  const state = { rows, current: true, loaded: true };
  const calls: string[] = [];
  const deleteWorkout = vi.fn(async (workout: PlannedWorkout) => { calls.push(workout.id); state.rows = state.rows.filter(item => item.id !== workout.id); });
  const deleteEntries = vi.fn(async () => { calls.push('analyses'); });
  const source = { isCurrent: () => state.current, trainingLoaded: () => state.loaded, workouts: () => state.rows, deleteWorkout, deleteEntries };
  return { state, source, calls, deleteWorkout, deleteEntries };
}
describe('Analysis deletion selection', () => {
  it('keeps all calendar entries by default and deletes each selected analysis once', async () => {
    const { state, source, deleteWorkout, deleteEntries } = setup([row('linked')]);
    await deleteAnalysisSelection(['analysis', 'analysis'], {}, source);
    expect(deleteEntries).toHaveBeenCalledWith(['analysis']); expect(deleteWorkout).not.toHaveBeenCalled(); expect(state.rows).toHaveLength(1);
  });
  it('retains support for legacy Firestore analysis IDs with punctuation', async () => {
    const { source, deleteEntries } = setup([]);
    await deleteAnalysisSelection(['2026-10-24T12:30:00'], {}, source);
    expect(deleteEntries).toHaveBeenCalledWith(['2026-10-24T12:30:00']);
  });
  it('deletes only explicitly confirmed related workouts, including completed ones, before analyses', async () => {
    const selected = [row('planned'), row('completed', 'analysis', 1)];
    const { state, source, calls } = setup([...selected, row('manual', null), row('unrelated', 'other-analysis')]);
    await deleteAnalysisSelection(['analysis'], { workouts: selected }, source);
    expect(calls).toEqual(['planned', 'completed', 'analyses']);
    expect(state.rows.map(item => item.id)).toEqual(['manual', 'unrelated']);
  });
  it('keeps analyses after a calendar deletion fails and can retry the remaining entries', async () => {
    const selected = [row('first'), row('second')];
    const { state, source, deleteWorkout, deleteEntries } = setup(selected);
    deleteWorkout.mockImplementationOnce(async workout => { state.rows = state.rows.filter(item => item.id !== workout.id); }).mockRejectedValueOnce(new Error('Network failed'));
    await expect(deleteAnalysisSelection(['analysis'], { workouts: selected }, source)).rejects.toThrow('Network failed');
    expect(deleteEntries).not.toHaveBeenCalled(); expect(state.rows.map(item => item.id)).toEqual(['second']);
    await deleteAnalysisSelection(['analysis'], { workouts: state.rows }, source);
    expect(deleteEntries).toHaveBeenCalledOnce();
  });
  it('requires a fresh review if the associated selection changed or includes a manual workout', async () => {
    const { source, deleteWorkout, deleteEntries } = setup([row('new')]);
    for (const reviewed of [[], [row('old')], [row('new', null)]]) await expect(deleteAnalysisSelection(['analysis'], { workouts: reviewed }, source)).rejects.toThrow('changed');
    expect(deleteWorkout).not.toHaveBeenCalled(); expect(deleteEntries).not.toHaveBeenCalled();
  });
  it('allows deleting only the analysis when calendar data is unavailable', async () => {
    const { state, source, deleteEntries } = setup([]); state.loaded = false;
    await expect(deleteAnalysisSelection(['analysis'], { workouts: [] }, source)).rejects.toThrow('load');
    expect(deleteEntries).not.toHaveBeenCalled();
    await deleteAnalysisSelection(['analysis'], {}, source); expect(deleteEntries).toHaveBeenCalledOnce();
  });
  it('stops deletion before touching another account after a delayed calendar write', async () => {
    const selected = [row('first'), row('second')];
    const { state, source, deleteWorkout, deleteEntries } = setup(selected);
    deleteWorkout.mockImplementationOnce(async () => { state.current = false; });
    await expect(deleteAnalysisSelection(['analysis'], { workouts: selected }, source)).rejects.toThrow('account');
    expect(deleteWorkout).toHaveBeenCalledTimes(1); expect(deleteEntries).not.toHaveBeenCalled();
  });
});
