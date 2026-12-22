import { NOW } from '@lendshelf/core/features/loans/__fixtures__/loans';

import { DUE_TOO_EARLY, dueTooLate, parseDueInput } from './due-date-input';

describe('parseDueInput', () => {
  it('reads a day in range as a local date', () => {
    const res = parseDueInput('2026-12-05', NOW);
    expect(res.error).toBeUndefined();
    expect(res.date).toEqual(new Date(2026, 11, 5));
  });

  it('accepts today and the last allowed day', () => {
    expect(parseDueInput('2026-11-21', NOW).date).toEqual(new Date(2026, 10, 21));
    expect(parseDueInput('2027-11-21', NOW).date).toEqual(new Date(2027, 10, 21));
  });

  it('rejects days before today', () => {
    expect(parseDueInput('2026-11-20', NOW).error).toBe(DUE_TOO_EARLY);
  });

  it('rejects days more than a year ahead', () => {
    expect(parseDueInput('2027-11-22', NOW).error).toBe(dueTooLate(NOW));
    expect(dueTooLate(NOW)).toBe('Pick a day up to 21 Nov 2027.');
  });

  it('rejects text and days that do not exist', () => {
    expect(parseDueInput('', NOW).error).toBe('Pick a date.');
    expect(parseDueInput('next week', NOW).error).toBe('Pick a date.');
    expect(parseDueInput('2027-02-30', NOW).error).toBe('Pick a date.');
  });
});
