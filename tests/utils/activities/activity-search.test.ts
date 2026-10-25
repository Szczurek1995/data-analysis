import { describe, expect, it } from 'vitest';
import { searchActivities } from '../../../app/utils/activities/activity-search';
import type { ActivityModel } from '#shared/types/domain';
describe('Activity name search', () => {
  const rows = [{ id: 1, name: 'Łódź — INTERWAŁY' }, { id: 2, name: 'Morning ride' }, { id: 3, name: undefined }] as ActivityModel[];
  it('matches fragments without case, accents or outer spaces and tolerates missing names', () => {
    expect(searchActivities(rows, '  LODZ ').map(row => row.id)).toEqual([1]);
    expect(searchActivities(rows, 'interwaly').map(row => row.id)).toEqual([1]);
    expect(searchActivities(rows, 'ride').map(row => row.id)).toEqual([2]);
    expect(searchActivities(rows, 'missing')).toEqual([]);
    expect(searchActivities(rows, '  ')).toBe(rows);
  });
});
