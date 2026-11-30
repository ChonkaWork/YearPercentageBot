import { describe, expect, it } from 'vitest';
import type { IntentError } from '../shared/types.ts';
import type { RoomError } from '../shared/wire.ts';
import { MOTIFS, PATRONS, RULES } from './cards.ts';
import { BANNER_CODE, cardName, errorText, fmt, MOTIF_UK, NOUNS, PATRON_UK, plural, TOKEN_UK, UK } from './uk.ts';

describe('plural', () => {
  it('follows the Ukrainian rule for 0, 1, 2, 5, 11, 12, 21, 22, 25, 101', () => {
    const w = (n: number): string => plural(n, NOUNS.card, false);
    expect(w(0)).toBe('писанок');
    expect(w(1)).toBe('писанка');
    expect(w(2)).toBe('писанки');
    expect(w(5)).toBe('писанок');
    expect(w(11)).toBe('писанок');
    expect(w(12)).toBe('писанок');
    expect(w(21)).toBe('писанка');
    expect(w(22)).toBe('писанки');
    expect(w(25)).toBe('писанок');
    expect(w(101)).toBe('писанка');
    expect(plural(3, NOUNS.jar)).toBe('3 баночки');
    expect(plural(7, NOUNS.turn)).toBe('7 ходів');
  });
});

describe('copy', () => {
  it('has a text for every IntentError and RoomError', () => {
    const codes: (IntentError | RoomError)[] = [
      'bad_phase', 'not_your_turn', 'discard_first', 'no_discard', 'bad_take', 'bank_empty', 'pair_low', 'no_card', 'reserve_full', 'cannot_pay', 'can_move', 'unknown',
      'bad_version', 'bad_frame', 'no_room', 'room_full', 'bad_token', 'limit_reached', 'rate_limited', 'not_in_room',
    ];
    for (const c of codes) {
      expect(UK.errors[c as keyof typeof UK.errors], c).toBeTruthy();
      expect(errorText(c)).toBe(UK.errors[c as keyof typeof UK.errors]);
    }
    expect(errorText('whatever')).toBe(UK.errors.unknown);
  });
  it('names every motif, every patron and every token', () => {
    for (const m of MOTIFS) {
      expect(MOTIF_UK[m.id].name, m.id).toBeTruthy();
      expect(MOTIF_UK[m.id].about, m.id).toBeTruthy();
    }
    for (const p of PATRONS) {
      expect(PATRON_UK[p.id]?.name, p.id).toBeTruthy();
      expect(PATRON_UK[p.id].role).toBeTruthy();
    }
    for (const t of ['yellow', 'red', 'green', 'blue', 'black', 'wax'] as const) expect(TOKEN_UK[t].sign).toBeTruthy();
    expect(cardName('sosonka', 'green')).toBe('Сосонка · зелена');
  });
  it('the how-to mentions the numbers of RULES', () => {
    const text = UK.how.map((c) => c.p).join(' ');
    expect(text).toContain(String(RULES.target));
    expect(text).toContain('десять');                    // RULES.handLimit
    expect(text).toContain('три');                       // the basket, three different jars, three visitors
    expect(text).toContain('чотири');                    // a pair needs four in the bank (RULES.pairMin)
    expect(RULES.handLimit).toBe(10);
    expect(RULES.pairMin).toBe(4);
    expect(UK.how.length).toBe(8);
  });
  it('fmt fills placeholders and leaves unknown ones alone; the hub banner carries the code', () => {
    expect(fmt('Гра {code} · {name}', { code: '1111', name: 'Оля' })).toBe('Гра 1111 · Оля');
    expect(fmt('{a} {b}', { a: 1 })).toBe('1 {b}');
    expect(fmt(BANNER_CODE, { code: '1111' })).toContain('1111');
  });
});
