const { isValidTimeZone, dateInZone, addDays, weekday, zonedDateTimeToUtc } = require('../utils/time');
const { normalizeRecurrence, nextOccurrence, describeRecurrence, RecurrenceError } = require('../utils/recurrence');

describe('time zone helpers', () => {
  it('validates IANA zones', () => {
    expect(isValidTimeZone('Asia/Colombo')).toBe(true);
    expect(isValidTimeZone('UTC')).toBe(true);
    expect(isValidTimeZone('Mars/Base')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
  });

  it('gives the local calendar date (Sri Lanka is UTC+05:30)', () => {
    const instant = new Date('2026-12-06T20:00:00Z'); // 01:30 on Dec 7 in Colombo
    expect(dateInZone('UTC', instant)).toBe('2026-12-06');
    expect(dateInZone('Asia/Colombo', instant)).toBe('2026-12-07');
    expect(dateInZone('America/New_York', instant)).toBe('2026-12-06');
  });

  it('converts local date + time to the right UTC instant', () => {
    expect(zonedDateTimeToUtc('2026-12-07', '09:00', 'Asia/Colombo').toISOString()).toBe('2026-12-07T03:30:00.000Z');
    expect(zonedDateTimeToUtc('2026-12-07', '09:00', 'UTC').toISOString()).toBe('2026-12-07T09:00:00.000Z');
  });

  it('handles daylight saving time', () => {
    // New York: UTC-4 in July, UTC-5 in January
    expect(zonedDateTimeToUtc('2026-07-01', '09:00', 'America/New_York').toISOString()).toBe('2026-07-01T13:00:00.000Z');
    expect(zonedDateTimeToUtc('2026-01-15', '09:00', 'America/New_York').toISOString()).toBe('2026-01-15T14:00:00.000Z');
  });

  it('does date arithmetic', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
    expect(weekday('2026-12-06')).toBe(0); // Sunday
  });
});

describe('recurrence rules', () => {
  it('normalises valid input and rejects invalid input', () => {
    expect(normalizeRecurrence(null)).toBeNull();
    expect(normalizeRecurrence({ freq: 'daily' })).toEqual({ freq: 'daily', interval: 1 });
    expect(normalizeRecurrence({ freq: 'weekly', days: [3, 1, 1] })).toEqual({ freq: 'weekly', interval: 1, days: [1, 3] });
    expect(normalizeRecurrence({ freq: 'monthly' }, '2026-01-31')).toEqual({ freq: 'monthly', interval: 1, monthDay: 31 });
    expect(() => normalizeRecurrence({ freq: 'yearly' })).toThrow(RecurrenceError);
    expect(() => normalizeRecurrence({ freq: 'daily', interval: 0 })).toThrow(RecurrenceError);
    expect(() => normalizeRecurrence({ freq: 'weekly', days: [7] })).toThrow(RecurrenceError);
    expect(() => normalizeRecurrence({ freq: 'daily', until: 'soon' })).toThrow(RecurrenceError);
    expect(() => normalizeRecurrence('daily')).toThrow(RecurrenceError);
  });

  it('daily and every-N-days', () => {
    expect(nextOccurrence('2026-12-31', { freq: 'daily', interval: 1 })).toBe('2027-01-01');
    expect(nextOccurrence('2026-12-06', { freq: 'daily', interval: 3 })).toBe('2026-12-09');
  });

  it('weekly on the same weekday and on chosen weekdays', () => {
    expect(nextOccurrence('2026-12-07', { freq: 'weekly', interval: 1 })).toBe('2026-12-14');
    // Mon/Wed/Fri: from Monday -> Wednesday, from Friday -> next Monday
    const mwf = { freq: 'weekly', interval: 1, days: [1, 3, 5] };
    expect(nextOccurrence('2026-12-07', mwf)).toBe('2026-12-09');
    expect(nextOccurrence('2026-12-11', mwf)).toBe('2026-12-14');
  });

  it('every 2 weeks on Mon and Thu skips the off week', () => {
    const rule = { freq: 'weekly', interval: 2, days: [1, 4] };
    expect(nextOccurrence('2026-12-07', rule)).toBe('2026-12-10'); // Mon -> Thu same week
    expect(nextOccurrence('2026-12-10', rule)).toBe('2026-12-21'); // Thu -> Mon two weeks on
  });

  it('monthly keeps the day and clamps to short months', () => {
    expect(nextOccurrence('2026-01-15', { freq: 'monthly', interval: 1 })).toBe('2026-02-15');
    const endOfMonth = { freq: 'monthly', interval: 1, monthDay: 31 };
    expect(nextOccurrence('2026-01-31', endOfMonth)).toBe('2026-02-28');
    expect(nextOccurrence('2026-02-28', endOfMonth)).toBe('2026-03-31');
    expect(nextOccurrence('2026-11-30', { freq: 'monthly', interval: 3, monthDay: 30 })).toBe('2027-02-28');
  });

  it('stops after the end date', () => {
    const rule = { freq: 'daily', interval: 1, until: '2026-12-08' };
    expect(nextOccurrence('2026-12-07', rule)).toBe('2026-12-08');
    expect(nextOccurrence('2026-12-08', rule)).toBeNull();
  });

  it('describes rules', () => {
    expect(describeRecurrence({ freq: 'weekly', interval: 2, days: [1, 3] })).toBe('Every 2 weeks on Mon, Wed');
    expect(describeRecurrence({ freq: 'daily', interval: 1 })).toBe('Every day');
  });
});
