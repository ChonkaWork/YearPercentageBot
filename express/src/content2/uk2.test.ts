import { describe, expect, it } from 'vitest';
import { NET_SCALE, QUEST_FIRST, QUEST_SECOND, SPECIALS_PER_GAME } from '../shared/constants2';
import { KINDS2 } from '../engine2/pieces';
import { castleFullText, errorText2, fmt2, howTo2Cards, questRewardText, specialsCountText, UK2 } from './uk2';

const EMOJI = /\p{Extended_Pictographic}/u;
function strings(x: unknown, out: string[] = []): string[] {
  if (typeof x === 'string') out.push(x);
  else if (x && typeof x === 'object') for (const v of Object.values(x)) strings(v, out);
  return out;
}

describe('UK2', () => {
  it('has no empty strings and no emoji', () => {
    const all = [...strings(UK2), ...howTo2Cards().flatMap((c) => [c.title, c.body])];
    expect(all.length).toBeGreaterThan(150);
    for (const s of all) {
      expect(s.trim().length).toBeGreaterThan(0);
      expect(EMOJI.test(s)).toBe(false);
    }
  });
  it('names every piece kind, quest, magic face and hint', () => {
    for (const k of KINDS2) expect(UK2.kind[k]).toBeTruthy();
    expect(Object.keys(UK2.questTitle)).toHaveLength(10);
    expect(Object.keys(UK2.questDesc)).toHaveLength(10);
    for (const k of ['stS', 'stC', 'via', 'owl', 'wand'] as const) expect(UK2.face[k]).toBeTruthy();
    for (const k of ['free', 'stS', 'stC', 'via', 'owl', 'wand', 'kingsX', 'kazan', 'weave', 'twinRail', 'twinRoad', 'duo'] as const) expect(UK2.hint[k]).toBeTruthy();
  });
  it('fills placeholders and leaves unknown ones', () => {
    expect(fmt2('{a} - {b}', { a: 1 })).toBe('1 - {b}');
    expect(UK2.popLink).toContain('{a}');
    expect(specialsCountText(1)).toBe(`1 з ${SPECIALS_PER_GAME}`);
  });
  it('renders numbers from the constants', () => {
    expect(questRewardText()).toContain(String(QUEST_FIRST));
    expect(questRewardText()).toContain(String(QUEST_SECOND));
    expect(castleFullText()).toContain('+2');
    const cards = howTo2Cards();
    expect(cards).toHaveLength(6);
    expect(cards[4].body).toContain(`${NET_SCALE[10]}`);
    expect(UK2.questDesc.tidy.startsWith('Дванадцять')).toBe(true);
    expect(UK2.questDesc.threeTransfers.startsWith('Три пересадки')).toBe(true);
  });
  it('v2 error texts exist for the v2 errors and fall through for the rest', () => {
    for (const e of ['occupied', 'mismatch', 'no_link', 'special_round', 'special_limit', 'special_used', 'bad_kind']) expect(errorText2(e)).toBeTruthy();
    expect(errorText2('must_place')).toBeNull();
  });
});
