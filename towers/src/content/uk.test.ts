import { describe, expect, it } from 'vitest';
import { POWERS } from './powers.ts';
import { cellName, errorText, fmt, plural, NOUNS, UK } from './uk.ts';

describe('plural', () => {
  it('Ukrainian forms', () => {
    const f = (n: number): string => plural(n, NOUNS.turn);
    expect([0, 1, 2, 5, 11, 12, 21, 22, 25, 101].map(f)).toEqual(['0 ходів', '1 хід', '2 ходи', '5 ходів', '11 ходів', '12 ходів', '21 хід', '22 ходи', '25 ходів', '101 хід']);
    expect(plural(3, NOUNS.floor, false)).toBe('поверхи');
  });
});
describe('cellName and fmt', () => {
  it('cells', () => { expect([0, 7, 24].map(cellName)).toEqual(['А1', 'В2', 'Д5']); });
  it('fmt keeps unknown placeholders', () => { expect(fmt('{a} {b}', { a: 1 })).toBe('1 {b}'); });
});
describe('texts', () => {
  it('every intent and room error has a text', () => {
    for (const code of ['bad_phase', 'not_your_turn', 'not_on_offer', 'bad_cell', 'illegal_turn', 'unknown', 'bad_version', 'bad_frame', 'no_room', 'room_full', 'bad_token', 'limit_reached', 'rate_limited', 'not_in_room']) {
      expect(UK.errors[code as keyof typeof UK.errors], code).toBeTruthy();
    }
    expect(errorText('nonsense')).toBe(UK.errors.unknown);
  });
  it('every charm is fully written', () => {
    expect(POWERS).toHaveLength(10);
    for (const p of POWERS) for (const k of ['name', 'short', 'rule', 'hint'] as const) expect(p[k].length, `${p.id}.${k}`).toBeGreaterThan(2);
  });
});
