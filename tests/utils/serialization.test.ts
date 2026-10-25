import { describe, expect, it } from 'vitest';
import { plainData } from '~/utils/serialization';

describe('Plain data serialization', () => {
  it('converts class objects into plain data and omits undefined fields', () => {
    class DateValue { year = 2026; month = 10; day = 11; }
    const result = plainData({ date: new DateValue(), optional: undefined });
    expect(Object.getPrototypeOf(result.date)).toBe(Object.prototype);
    expect(result).toEqual({ date: { year: 2026, month: 10, day: 11 } });
  });
});
