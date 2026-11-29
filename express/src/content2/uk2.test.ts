import { describe, expect, it } from 'vitest';
import { NETWORK_POINTS, SPECIALS_PER_GAME } from '../shared/constants2';
import { KINDS2, SPECIAL_KINDS } from '../engine2/pieces';
import { errorText2, fmt2, howTo2Cards, specialsCountText, UK2 } from './uk2';

const EMOJI = /\p{Extended_Pictographic}/u;
function strings(x: unknown, out: string[] = []): string[] {
  if (typeof x === 'string') out.push(x);
  else if (x && typeof x === 'object') for (const v of Object.values(x)) strings(v, out);
  return out;
}

describe('UK2', () => {
  it('has no empty strings and no emoji', () => {
    const all = [...strings(UK2), ...howTo2Cards().flatMap((c) => [c.title, c.body])];
    expect(all.length).toBeGreaterThan(80);
    for (const s of all) {
      expect(s.trim().length).toBeGreaterThan(0);
      expect(EMOJI.test(s)).toBe(false);
    }
  });
  it('names every piece kind and every station, overpass and special hint', () => {
    for (const k of KINDS2) expect(UK2.kind[k]).toBeTruthy();
    for (const k of ['stS', 'stC', 'via', ...SPECIAL_KINDS] as const) expect(UK2.hint[k]).toBeTruthy();
  });
  it('has the reveal categories of the classic scoring', () => {
    expect([UK2.revNetworks, UK2.revRoad, UK2.revRail, UK2.revCentre, UK2.revErrors]).toEqual(
      ['Мережі', 'Найдовше шосе', 'Найдовша залізниця', 'Центр', 'Помилки']);
  });
  it('fills placeholders and leaves unknown ones', () => {
    expect(fmt2('{a} - {b}', { a: 1 })).toBe('1 - {b}');
    expect(UK2.popLink).toContain('{a}');
    expect(specialsCountText(1)).toBe(`1 з ${SPECIALS_PER_GAME}`);
  });
  it('renders numbers from the constants', () => {
    const cards = howTo2Cards();
    expect(cards).toHaveLength(6);
    expect(cards[4].body).toContain(`${NETWORK_POINTS[12]}`);
    expect(cards[0].body).toContain('дванадцять');
  });
  it('v2 error texts exist for the v2 errors and fall through for the rest', () => {
    for (const e of ['occupied', 'no_link', 'special_round', 'special_limit', 'special_used', 'bad_kind']) expect(errorText2(e)).toBeTruthy();
    expect(errorText2('must_place')).toBeNull();
    expect(errorText2('mismatch')).toBeNull();
  });
});
