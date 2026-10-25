import { describe, expect, it } from 'vitest';
import { groupActivitiesByWeek, localISOWeekKey } from '../../../app/utils/activities/activity-dates';
import { weeklyActivityProgress } from '../../../app/utils/activities/activity-progress';
import type { ActivityModel } from '#shared/types/domain';

const activity = (date: string, type: string, distance: number, sport_type = type) => ({ start_date: date + 'T12:00:00Z', type, sport_type, distance }) as ActivityModel;
describe('weekly sport comparisons', () => {
  it('compares each summary with the same sport, regardless of the first activity or sport subtype', () => {
    const groups = groupActivitiesByWeek([activity('2026-10-20', 'Run', 6000, 'TrailRun'), activity('2026-10-20', 'Ride', 10000), activity('2026-10-13', 'Run', 3000), activity('2026-10-13', 'Ride', 20000)]);
    const week = localISOWeekKey('2026-10-20T12:00:00Z')!;
    expect(weeklyActivityProgress(groups, week, 'Run')).toMatchObject({ percentage: 100, direction: 'up' });
    expect(weeklyActivityProgress(groups, week, 'Ride')).toMatchObject({ percentage: -50, direction: 'down' });
  });
  it('does not compare against a more distant week or invent a percentage without a baseline', () => {
    const groups = groupActivitiesByWeek([activity('2026-10-20', 'Run', 5000), activity('2026-10-06', 'Run', 1000)]);
    expect(weeklyActivityProgress(groups, localISOWeekKey('2026-10-20T12:00:00Z')!, 'Run')).toBeNull();
  });
  it('handles the ISO year boundary and unchanged distance neutrally', () => {
    const groups = groupActivitiesByWeek([activity('2026-01-01', 'Run', 5000), activity('2025-12-25', 'Run', 5000)]);
    expect(weeklyActivityProgress(groups, localISOWeekKey('2026-01-01T12:00:00Z')!, 'Run')).toMatchObject({ percentage: 0, direction: 'same', label: '0.0%' });
  });
});
