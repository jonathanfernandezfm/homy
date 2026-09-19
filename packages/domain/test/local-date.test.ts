import { afterEach, describe, expect, it, vi } from 'vitest';
import * as domain from '../src/index.js';

const date = (value: string) => domain.parseLocalDate(value);

describe('local dates', () => {
  it.each(['2024-02-29', '2000-02-29', '0001-01-01', '0099-12-31', '9999-12-31'])(
    'parses calendar date %s without timezone conversion',
    (value) => {
      expect(date(value)).toBe(value);
      expect(domain.isLocalDate(value)).toBe(true);
    },
  );
  it.each([
    '2023-02-29',
    '1900-02-29',
    '2024-04-31',
    '2024-00-01',
    '2024-13-01',
    '2024-01-00',
    '24-01-01',
    '2024-1-01',
    '0000-01-01',
    ' 2024-01-01',
    '2024-01-01T00:00:00Z',
  ])('rejects %s', (value) => {
    expect(domain.isLocalDate(value)).toBe(false);
    expect(() => date(value)).toThrow(RangeError);
  });
  it('rejects non-strings', () => {
    expect(domain.isLocalDate(null)).toBe(false);
    expect(domain.isLocalDate(new Date())).toBe(false);
  });
  it('adds days across leap days and year boundaries', () => {
    expect(domain.addDays(date('2024-02-28'), 1)).toBe('2024-02-29');
    expect(domain.addDays(date('2023-02-28'), 1)).toBe('2023-03-01');
    expect(domain.addDays(date('2024-12-31'), 1)).toBe('2025-01-01');
    expect(domain.addDays(date('0100-01-01'), -1)).toBe('0099-12-31');
    expect(() => domain.addDays(date('9999-12-31'), 1)).toThrow(RangeError);
    expect(() => domain.addDays(date('2024-01-01'), 1.5)).toThrow(RangeError);
  });
  it('computes signed date differences and comparison', () => {
    expect(domain.diffDays(date('2024-02-28'), date('2024-03-01'))).toBe(2);
    expect(domain.diffDays(date('2024-03-01'), date('2024-02-28'))).toBe(-2);
    expect(domain.compareLocalDate(date('2024-01-01'), date('2024-01-02'))).toBe(-1);
    expect(domain.compareLocalDate(date('2024-01-02'), date('2024-01-01'))).toBe(1);
    expect(domain.compareLocalDate(date('2024-01-01'), date('2024-01-01'))).toBe(0);
  });
  it('uses Gregorian month lengths', () => {
    expect(domain.daysInMonth(2024, 2)).toBe(29);
    expect(domain.daysInMonth(1900, 2)).toBe(28);
    expect(domain.daysInMonth(2000, 2)).toBe(29);
    expect(domain.daysInMonth(2024, 4)).toBe(30);
    expect(() => domain.daysInMonth(2024, 13)).toThrow(RangeError);
  });
  it('counts calendar months and Monday-based ISO week boundaries', () => {
    expect(domain.isoWeekday(date('2021-01-03'))).toBe(7);
    expect(domain.isoWeekday(date('2021-01-04'))).toBe(1);
    expect(domain.startOfIsoWeek(date('2021-01-01'))).toBe('2020-12-28');
    expect(domain.isoWeeksBetween(date('2020-12-31'), date('2021-01-03'))).toBe(0);
    expect(domain.isoWeeksBetween(date('2020-12-31'), date('2021-01-04'))).toBe(1);
    expect(domain.isoWeeksBetween(date('2021-01-04'), date('2020-12-31'))).toBe(-1);
    expect(domain.monthsBetween(date('2023-12-31'), date('2024-02-01'))).toBe(2);
    expect(domain.monthsBetween(date('2024-02-01'), date('2023-12-31'))).toBe(-2);
  });
  it.each([
    ['Europe/Madrid', '2024-03-31T00:30:00Z', '2024-03-31', '01:30'],
    ['Europe/Madrid', '2024-03-31T01:30:00Z', '2024-03-31', '03:30'],
    ['Europe/Madrid', '2024-10-27T00:30:00Z', '2024-10-27', '02:30'],
    ['Europe/Madrid', '2024-10-27T01:30:00Z', '2024-10-27', '02:30'],
    ['America/New_York', '2024-03-10T06:30:00Z', '2024-03-10', '01:30'],
    ['America/New_York', '2024-03-10T07:30:00Z', '2024-03-10', '03:30'],
    ['America/New_York', '2024-11-03T05:30:00Z', '2024-11-03', '01:30'],
    ['America/New_York', '2024-11-03T06:30:00Z', '2024-11-03', '01:30'],
    ['America/New_York', '2025-01-01T02:00:00Z', '2024-12-31', '21:00'],
    ['Europe/Madrid', '2024-12-31T23:00:00Z', '2025-01-01', '00:00'],
  ])('projects %s at %s', (zone, instant, expectedDate, expectedTime) => {
    expect(domain.toLocalDate(new Date(instant), zone)).toBe(expectedDate);
    expect(domain.localTimeOf(new Date(instant), zone)).toBe(expectedTime);
  });
  it('rejects invalid instants and zones', () => {
    expect(() => domain.toLocalDate(new Date(Number.NaN), 'UTC')).toThrow();
    expect(() => domain.localTimeOf(new Date(), 'Not/A_Zone')).toThrow();
  });

  describe('localTimeOf hardening against an engine that ignores hourCycle', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('folds an hour of 24 back to 00, never returning "24:00"', () => {
      vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts').mockReturnValue([
        { type: 'year', value: '2024' },
        { type: 'month', value: '01' },
        { type: 'day', value: '01' },
        { type: 'hour', value: '24' },
        { type: 'minute', value: '00' },
      ] as Intl.DateTimeFormatPart[]);

      expect(domain.localTimeOf(new Date('2024-01-01T00:00:00Z'), 'UTC')).toBe('00:00');
    });

    it('throws a clear error when a dayPeriod part shows the clock is 12-hour', () => {
      vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts').mockReturnValue([
        { type: 'year', value: '2024' },
        { type: 'month', value: '01' },
        { type: 'day', value: '01' },
        { type: 'dayPeriod', value: 'AM' },
        { type: 'hour', value: '12' },
        { type: 'minute', value: '00' },
      ] as Intl.DateTimeFormatPart[]);

      expect(() => domain.localTimeOf(new Date('2024-01-01T00:00:00Z'), 'UTC')).toThrow(RangeError);
    });
  });
});
