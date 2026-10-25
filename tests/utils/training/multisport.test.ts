import { describe, expect, it } from 'vitest';
import { activitySeconds, matchesSport, sportDefinition, sportId, sportOptions } from '../../../shared/utils/sports';
import { plannedSports, TRIATHLON_PRESETS, validateTrainingProfile } from '../../../shared/utils/training-profile';
import { parsePlanResponse, validateGoal, validateWorkout } from '../../../shared/utils/training';
import { calculatePace, formatSportDistance } from '../../../app/utils/formatting';
import { goalProgress, matchingActivities, weeklyExecution, workoutStatus } from '../../../app/utils/training/metrics';
import type { ActivityModel } from '../../../shared/types/domain';
import type { PlannedWorkout } from '../../../shared/types/training';

const activity = (sport: string, id = 1, extra: Partial<ActivityModel> = {}): ActivityModel => ({
  id, type: sport, sport_type: sport, name: sport, start_date: '2026-10-24T10:00:00Z',
  distance: 5000, moving_time: 1800, elapsed_time: 1900, average_heartrate: 140, max_heartrate: 160, total_elevation_gain: 10, ...extra,
});
const workout = (sport: string, extra: Partial<PlannedWorkout> = {}): PlannedWorkout => ({
  id: 'w1', sport, date: '2026-10-24', kind: 'Session', description: '', distance: null, seconds: 1800,
  activityId: null, planId: null, skipped: false, notes: '', effort: null, ...extra,
});
const now = new Date(2026, 9, 25, 12);

describe('Shared multisport behavior', () => {
  it('recognizes sport families without rewriting imported records and retains unknown sports', () => {
    const row = activity('TrailRun');
    expect(sportId(row)).toBe('Run');
    expect(row.sport_type).toBe('TrailRun');
    expect(matchesSport(activity('GravelRide'), 'Ride')).toBe(true);
    expect(matchesSport(activity('Soccer'), 'Run')).toBe(false);
    expect(sportDefinition('FutureSport')).toMatchObject({ id: 'FutureSport', label: 'FutureSport', motion: null });
    expect(sportOptions([activity('FutureSport')]).some(row => row.id === 'FutureSport')).toBe(true);
    expect(sportOptions().some(row => row.id === 'Tennis')).toBe(true);
  });
  it('formats running, cycling and swimming using their own motion and distance units', () => {
    expect(calculatePace(activity('TrailRun', 1, { distance: 1000, moving_time: 300 }))).toBe('5:00/km');
    expect(calculatePace(activity('Ride', 1, { distance: 10000, moving_time: 1800 }))).toBe('20.0 km/h');
    expect(calculatePace(activity('Swim', 1, { distance: 1000, moving_time: 1200 }))).toBe('2:00/100 m');
    expect(formatSportDistance(1500, 'Swim')).toBe('1500 m');
    expect(calculatePace(activity('Soccer', 1, { distance: 0 }))).toBe('-');
    expect(formatSportDistance(undefined, 'Swim')).toBe('-');
    expect(activitySeconds({ moving_time: 0, elapsed_time: 5400 })).toBe(5400);
    expect(activitySeconds({})).toBeNull();
  });
  it('tracks shared time and session goals separately from sport distance goals', () => {
    const rows = ['Run', 'Ride', 'Swim', 'Soccer'].map((sport, i) => activity(sport, i + 1));
    expect(goalProgress({ id: 'all', sport: 'all', period: 'week', metric: 'count', target: 4 }, rows, now).value).toBe(4);
    expect(goalProgress({ id: 'all', sport: 'all', period: 'week', metric: 'seconds', target: 7200 }, rows, now).value).toBe(7200);
    expect(goalProgress({ id: 'swim', sport: 'Swim', period: 'week', metric: 'distance', target: 5000 }, rows, now).value).toBe(5000);
    expect(validateGoal({ id: 'old', period: 'week', metric: 'distance', target: 5000 }).sport).toBe('Run');
    for (const sport of ['all', 'Soccer']) expect(() => validateGoal({ id: 'invalid', sport, period: 'week', metric: 'distance', target: 5 })).toThrow();
  });
  it('matches only the planned sport, prevents reused suggestions and counts every discipline', () => {
    const rows = ['Run', 'Ride', 'Swim', 'Soccer'].map((sport, i) => activity(sport, i + 1));
    const plan = rows.map(row => workout(row.type, { id: 'w' + row.id, activityId: row.id, distance: row.distance }));
    expect(weeklyExecution(plan, rows, now)).toMatchObject({ completed: 4, seconds: { actual: 7200 }, sports: [{ sport: 'Run' }, { sport: 'Ride' }, { sport: 'Swim' }, { sport: 'Soccer' }] });
    expect(matchingActivities(workout('Ride'), [], rows).map(row => row.id)).toEqual([2]);
    expect(matchingActivities(workout('Ride'), [workout('Ride', { id: 'other', activityId: 2 })], rows)).toEqual([]);
    expect(workoutStatus(workout('Swim', { activityId: 2 }), rows, '2026-10-25')).toBe('Needs review');
    expect(validateWorkout({ ...workout('Run'), sport: undefined }).sport).toBe('Run');
  });
  it('validates triathlon targets, supporting sports and explicit AI sports', () => {
    const profile = validateTrainingProfile({ focus: 'triathlon', primarySport: null, sports: ['Soccer'], event: { name: 'Race', distances: TRIATHLON_PRESETS[0]!.distances } });
    expect(plannedSports(profile)).toEqual(['Swim', 'Ride', 'Run', 'Soccer']);
    expect(() => validateTrainingProfile({ ...profile, event: { name: 'Race', distances: { Swim: 750 } } })).toThrow();
    expect(() => validateTrainingProfile({ focus: 'general', primarySport: null, sports: [], event: null })).toThrow();
    const row = { date: '2026-10-26', kind: 'Session', description: '', distance: null, seconds: 1800 };
    const response = (sport?: string) => JSON.stringify({ analysis: '<p>Plan</p>', workouts: [{ ...row, ...(sport ? { sport } : {}) }] });
    expect(() => parsePlanResponse(response(), ['Ride'])).toThrow();
    expect(() => parsePlanResponse(response('Run'), ['Ride'])).toThrow();
    expect(parsePlanResponse(response('GravelRide'), ['Ride']).proposedWorkouts[0]!.sport).toBe('Ride');
    expect(parsePlanResponse(response()).proposedWorkouts[0]!.sport).toBe('Run');
  });
});
