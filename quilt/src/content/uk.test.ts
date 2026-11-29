import { describe, expect, it } from 'vitest';
import { PIECES } from './pieces';
import { errorText, fmt, plural, NOUNS, UK } from './uk';
import type { IntentError } from '../shared/types';
import type { RoomError } from '../shared/wire';

describe('plural', () => {
  const cases: [number, string][] = [[0, 'мотків'], [1, 'моток'], [2, 'мотки'], [5, 'мотків'], [11, 'мотків'], [12, 'мотків'], [21, 'моток'], [22, 'мотки'], [25, 'мотків'], [101, 'моток']];
  for (const [n, word] of cases) it(`${n} ${word}`, () => expect(plural(n, NOUNS.thread)).toBe(`${n} ${word}`));
  it('without the number', () => expect(plural(3, NOUNS.step, false)).toBe('кроки'));
});

describe('texts', () => {
  const codes: (IntentError | RoomError)[] = ['bad_phase', 'not_your_turn', 'patch_first', 'no_patch', 'not_for_sale', 'no_thread', 'no_fit', 'unknown',
    'bad_version', 'bad_frame', 'no_room', 'room_full', 'bad_token', 'limit_reached', 'rate_limited', 'not_in_room'];
  for (const c of codes) it(`error ${c} has a text`, () => { expect(UK.errors[c]).toBeTruthy(); expect(errorText(c)).toBe(UK.errors[c]); });
  it('an unknown code falls back', () => expect(errorText('???')).toBe(UK.errors.unknown));
  it('every patch has a name and an accusative', () => { for (const p of PIECES) { expect(p.name.length).toBeGreaterThan(0); expect(p.acc.length).toBeGreaterThan(0); } });
  it('fmt fills and keeps unknown placeholders', () => expect(fmt('Гра {code} {x}', { code: '1111' })).toBe('Гра 1111 {x}'));
});
