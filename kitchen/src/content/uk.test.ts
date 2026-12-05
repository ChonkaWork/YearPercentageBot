import { describe, expect, it } from 'vitest';
import { CONTENT } from './cards';
import { BANNER_CODE, BANNER_HELP, BANNER_RESTORED, BANNER_TITLE, CARD_TEXT, effectText, errorText, fmt, howVars, MARK_TEXT, markText, numsText, signed, UK } from './uk';
import type { IntentError } from '../shared/types';
import type { RoomError } from '../shared/wire';

function strings(x: unknown, path = ''): [string, string][] {
  if (typeof x === 'string') return [[path, x]];
  if (Array.isArray(x)) return x.flatMap((v, i) => strings(v, `${path}[${i}]`));
  if (x && typeof x === 'object') return Object.entries(x).flatMap(([k, v]) => strings(v, `${path}.${k}`));
  return [];
}

describe('uk copy', () => {
  it('has no empty string', () => {
    for (const [p, s] of [...strings(UK, 'UK'), ...strings(CARD_TEXT, 'CARD_TEXT'), ...strings(MARK_TEXT, 'MARK_TEXT'), ...strings([BANNER_TITLE, BANNER_HELP, BANNER_CODE, BANNER_RESTORED], 'BANNER')]) {
      expect(s.trim().length, p).toBeGreaterThan(0);
    }
  });

  it('has a text for every IntentError and RoomError', () => {
    const codes: (IntentError | RoomError)[] = ['bad_phase', 'not_your_turn', 'bad_step', 'no_second_die', 'no_card', 'sold_out', 'one_only', 'no_coins', 'built', 'star_last', 'unknown',
      'bad_version', 'bad_frame', 'no_room', 'room_full', 'bad_token', 'limit_reached', 'rate_limited', 'not_in_room'];
    for (const c of codes) {
      expect((UK.errors as Record<string, string>)[c], c).toBeTruthy();
      expect(errorText(c)).toBe((UK.errors as Record<string, string>)[c]);
    }
    expect(errorText('nonsense')).toBe(UK.errors.unknown);
  });

  it('describes every card and every upgrade', () => {
    for (const d of CONTENT.cards) {
      expect(effectText(d).length, d.id).toBeGreaterThan(0);
      expect(CARD_TEXT[d.id], d.id).toBeTruthy();
      expect(numsText(d.nums)).toMatch(/^\d+(–\d+)?$/);
    }
    for (const m of CONTENT.landmarks) {
      expect(markText(CONTENT, m.id).length, m.id).toBeGreaterThan(0);
      expect(MARK_TEXT[m.id], m.id).toBeTruthy();
    }
  });

  it('fills every placeholder of the how-to', () => {
    const vars = howVars(CONTENT);
    for (const s of UK.how) {
      const out = fmt(s.p, vars);
      expect(out, s.h).not.toMatch(/\{\w+\}/);
    }
  });

  it('formats', () => {
    expect(fmt('Гра {code}', { code: '1111' })).toBe('Гра 1111');
    expect(fmt('{x}', {})).toBe('{x}');
    expect(signed(3)).toBe('+3');
    expect(signed(-2)).toBe('−2');
    expect(signed(0)).toBe('0');
    expect(numsText([5, 6])).toBe('5–6');
  });
});
