import { describe, expect, it, vi } from 'vitest';
import type { Firestore } from 'firebase-admin/firestore';
import { loadTrainingContext, parseTrainingRange } from '../../server/utils/training-context';

describe('Server training context', () => {
  it('bounds unavailable training reads without returning a plan that omits execution data', async () => {
    const query = { where: vi.fn(), orderBy: vi.fn(), limit: vi.fn(), get: vi.fn().mockReturnValue(new Promise(() => {})) };
    query.where.mockReturnValue(query); query.orderBy.mockReturnValue(query); query.limit.mockReturnValue(query);
    const db = { collection: () => ({ doc: () => ({ collection: () => query }) }) };
    vi.useFakeTimers();
    try {
      const response = loadTrainingContext(db as unknown as Firestore, 'strava:42', { start: '2026-10-01', end: '2026-10-24' });
      const assertion = expect(response).rejects.toMatchObject({ statusCode: 503 });
      await vi.advanceTimersByTimeAsync(5000); await assertion;
    } finally { vi.useRealTimers(); }
  });
  it('loads notes and linked execution exclusively from the authenticated user', async () => {
    const row = { id: 'w1', date: '2026-10-24', kind: 'Easy', description: '', distance: 6000, seconds: null, planId: null, activityId: 42, skipped: false, notes: 'Hills', effort: 8 };
    const query = { where: vi.fn(), orderBy: vi.fn(), limit: vi.fn(), get: vi.fn().mockResolvedValue({ docs: [{ id: 'w1', data: () => row }] }) };
    query.where.mockReturnValue(query); query.orderBy.mockReturnValue(query); query.limit.mockReturnValue(query);
    const child = vi.fn().mockReturnValue(query), user = vi.fn().mockReturnValue({ collection: child });
    const db = { collection: vi.fn().mockReturnValue({ doc: user }), doc: vi.fn(path => path), getAll: vi.fn().mockResolvedValue([{ data: () => ({ type: 'Run', start_date: '2026-10-23T10:00:00Z', distance: 5000, moving_time: 1500, average_heartrate: 0, name: 'Private name', start_latlng: [1, 2] }) }]) };
    const context = await loadTrainingContext(db as unknown as Firestore, 'strava:42', { start: '2026-10-01', end: '2026-10-24' });
    expect(user).toHaveBeenCalledWith('strava:42');
    expect(child).toHaveBeenCalledWith('plannedWorkouts');
    expect(db.doc).toHaveBeenCalledWith('users/strava:42/activities/42');
    expect(context.workouts[0]).toMatchObject({ notes: 'Hills', effort: 8 });
    expect(context.completedActivities[0]).toEqual({ sport: 'Run', workoutId: 'w1', activityId: 42, date: '2026-10-23T10:00:00Z', distance: 5000, seconds: 1500, averageHeartrate: null });
    expect(JSON.stringify(context)).not.toContain('Private name');
  });
  it('rejects impossible and reversed dates', () => {
    for (const range of [null, {}, { start: '2026-02-30', end: '2026-03-01' }, { start: '2026-10-02', end: '2026-10-01' }]) expect(() => parseTrainingRange(range)).toThrow();
  });
});
