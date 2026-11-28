import { describe, expect, it } from 'vitest';
import { clamp01, formatClock, formatGap, formatKm, formatPlace, formatTime, initials } from './format';

describe('formatTime', () => {
  it('formats m:ss.cc', () => {
    expect(formatTime(0)).toBe('0:00.00');
    expect(formatTime(65_432)).toBe('1:05.43');
    expect(formatTime(59_999)).toBe('0:59.99');
    expect(formatTime(723_050)).toBe('12:03.05');
  });
  it('dashes for DNF and bad input', () => {
    expect(formatTime(-1)).toBe('-:--.--');
    expect(formatTime(NaN)).toBe('-:--.--');
  });
  it('clock clamps the countdown', () => {
    expect(formatClock(-3000)).toBe('0:00.00');
    expect(formatClock(1234)).toBe('0:01.23');
  });
});

describe('formatGap', () => {
  it('signs and rounds', () => {
    expect(formatGap(120.4)).toBe('+120 m');
    expect(formatGap(-45.6)).toBe('-46 m');
    expect(formatGap(0.2)).toBe('0 m');
    expect(formatGap(-0.4)).toBe('0 m');
  });
  it('switches to km', () => {
    expect(formatGap(1250)).toBe('+1.3 km');
    expect(formatGap(-2400)).toBe('-2.4 km');
  });
  it('is safe on NaN', () => {
    expect(formatGap(NaN)).toBe('0 m');
  });
});

describe('formatPlace', () => {
  it('uses English ordinals', () => {
    expect([1, 2, 3, 4, 8, 11, 12, 13, 21, 22, 23, 101, 111].map(formatPlace)).toEqual([
      '1st', '2nd', '3rd', '4th', '8th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th',
    ]);
  });
});

describe('misc', () => {
  it('initials', () => {
    expect(initials('Mako')).toBe('MA');
    expect(initials('Ana Lee')).toBe('AL');
    expect(initials('  ')).toBe('?');
  });
  it('clamp01 and km', () => {
    expect(clamp01(-1)).toBe(0);
    expect(clamp01(2)).toBe(1);
    expect(clamp01(0.4)).toBe(0.4);
    expect(formatKm(3.44)).toBe('3.4 km');
  });
});
