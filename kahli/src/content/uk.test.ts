import { describe, expect, it } from 'vitest';
import { COLORS, type IntentError } from '../shared/types.ts';
import type { RoomError } from '../shared/wire.ts';
import { RULES } from './rules.ts';
import { BANNER_CODE, errorText, fmt, KIND_UK, NOUNS, plural, tilesText, UK } from './uk.ts';

describe('plural', () => {
  it('follows the Ukrainian rule for 0, 1, 2, 5, 11, 12, 21, 22, 25, 101', () => {
    const w = (n: number): string => plural(n, NOUNS.tile, false);
    expect([0, 1, 2, 5, 11, 12, 21, 22, 25, 101].map(w)).toEqual(['кахель', 'кахля', 'кахлі', 'кахель', 'кахель', 'кахель', 'кахля', 'кахлі', 'кахель', 'кахля']);
    expect(plural(3, NOUNS.point)).toBe('3 бали');
    expect(plural(5, NOUNS.point)).toBe('5 балів');
    expect(tilesText(1, 'cobalt')).toBe('1 риба');
    expect(tilesText(3, 'terra')).toBe('3 олені');
    expect(tilesText(5, 'green')).toBe('5 пташок');
  });
});

describe('copy', () => {
  it('has a text for every IntentError and RoomError', () => {
    const codes: (IntentError | RoomError)[] = [
      'bad_phase', 'not_your_turn', 'no_source', 'no_tiles', 'bad_target', 'shelf_full', 'shelf_color', 'row_has', 'no_place', 'bad_col', 'unknown',
      'bad_version', 'bad_frame', 'no_room', 'room_full', 'bad_token', 'limit_reached', 'rate_limited', 'not_in_room',
    ];
    for (const c of codes) {
      expect(UK.errors[c as keyof typeof UK.errors], c).toBeTruthy();
      expect(errorText(c)).toBe(UK.errors[c as keyof typeof UK.errors]);
    }
    expect(errorText('whatever')).toBe(UK.errors.unknown);
  });
  it('names every kind of tile, with three plural forms', () => {
    for (const k of COLORS) {
      expect(KIND_UK[k].name).toBeTruthy();
      expect(KIND_UK[k].forms.length).toBe(3);
      expect(KIND_UK[k].acc).toBeTruthy();
    }
    expect(new Set(COLORS.map((k) => KIND_UK[k].name)).size).toBe(5);
  });
  it('the how-to states the numbers of the rules', () => {
    const all = UK.how.map((x) => x.p).join(' ');
    expect(all).toContain(RULES.floor.map((n) => `−${n}`).join(', '));
    expect(all).toContain(`+${RULES.bonusRow} за повний ряд`);
    expect(all).toContain(`+${RULES.bonusCol} за повний стовпець`);
    expect(all).toContain(`+${RULES.bonusColor} за всі п'ять`);
    expect(UK.how.length).toBeLessThanOrEqual(5);
    for (const page of UK.how) expect(page.p.length, page.id).toBeLessThan(330);
    expect(UK.revealRows).toContain(`× ${RULES.bonusRow}`);
    expect(UK.revealCols).toContain(`× ${RULES.bonusCol}`);
    expect(UK.revealColors).toContain(`× ${RULES.bonusColor}`);
  });
  it('fmt fills placeholders and keeps unknown ones', () => {
    expect(fmt(BANNER_CODE, { code: '1111' })).toContain('1111');
    expect(fmt('{a} {b}', { a: 1 })).toBe('1 {b}');
  });
  it('has ten short first-game hints and five master titles', () => {
    const tips = Object.values(UK.tips);
    expect(tips.length).toBe(10);
    for (const t of tips) { expect(t.h.length).toBeLessThanOrEqual(24); expect(t.p.length).toBeLessThanOrEqual(190); }
    expect(UK.masterTitles.length).toBe(5);
  });
});
