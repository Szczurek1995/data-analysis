import { describe, expect, it } from 'vitest';
import { copyWeekStart, defaultCopyDate, workoutCopyProposals } from '../../../app/utils/training/workout-copy';
import type { PlannedWorkout } from '#shared/types/training';
const workout = (date: string, sport = 'Run'): PlannedWorkout => ({ id: date, date, sport, kind: 'Easy', description: 'Plan', distance: null, seconds: 1800, activityId: 10, planId: 'analysis', skipped: false, notes: 'tired', effort: 8 });
describe('Workout copying', () => {
  it('preserves weekday offsets across DST and strips execution and source-plan fields for every sport', () => {
    const rows = ['Run', 'Ride', 'Swim', 'Soccer'].map((sport, index) => workout(`2025-03-${25 + index}`, sport));
    const copies = workoutCopyProposals(rows, '2025-04-03', true);
    expect(copies.map(row => row.date)).toEqual(['2025-04-01', '2025-04-02', '2025-04-03', '2025-04-04']);
    copies.forEach((row, index) => expect(row).toEqual({ sport: rows[index]!.sport, date: row.date, kind: 'Easy', description: 'Plan', distance: null, seconds: 1800 }));
    expect(rows[0]!.activityId).toBe(10);
  });
  it('advances old sources by whole weeks and supports single, empty and invalid selections', () => {
    expect(copyWeekStart('2026-10-25')).toBe('2026-10-19');
    const rows = [workout('2025-01-01')];
    expect(defaultCopyDate(rows, '2026-10-25')).toBe('2026-10-28');
    expect(copyWeekStart(defaultCopyDate(rows, '2026-10-25'))).toBe('2026-10-26');
    expect(workoutCopyProposals(rows, '2026-10-25', false)[0]!.date).toBe('2026-10-25');
    expect(workoutCopyProposals([], '2026-10-25', true)).toEqual([]);
    expect(workoutCopyProposals(rows, 'invalid', true)).toEqual([]);
  });
});
