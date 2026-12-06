import { describe, expect, it } from 'vitest';
import type { IntentError } from '../shared/types.ts';
import type { RoomError } from '../shared/wire.ts';
import { MANNER_IDS, MOTIF_IDS, PALETTE_IDS, RULES } from './features.ts';
import { BANNER_CODE, dreamCaption, errorText, fmt, MANNER_UK, MOTIF_UK, NOUNS, PALETTE_UK, plural, UK } from './uk.ts';

describe('copy', () => {
  it('plural follows the Ukrainian rule', () => {
    const w = (n: number) => plural(n, NOUNS.notch, false);
    expect([0, 1, 2, 5, 11, 12, 21, 22, 25].map(w)).toEqual(['поділок', 'поділка', 'поділки', 'поділок', 'поділок', 'поділок', 'поділка', 'поділки', 'поділок']);
    expect(plural(3, NOUNS.dream)).toBe('3 сни');
  });
  it('has a text for every IntentError and RoomError', () => {
    const codes: (IntentError | RoomError)[] = ['bad_phase', 'not_your_role', 'not_in_hand', 'no_drafts', 'no_card', 'unknown',
      'bad_version', 'bad_frame', 'no_room', 'room_full', 'bad_token', 'limit_reached', 'rate_limited', 'not_in_room'];
    for (const c of codes) expect(errorText(c)).toBe(UK.errors[c as keyof typeof UK.errors]);
    expect(errorText('whatever')).toBe(UK.errors.unknown);
  });
  it('names every fragment, all names different', () => {
    for (const m of MOTIF_IDS) expect(MOTIF_UK[m], m).toBeTruthy();
    for (const p of PALETTE_IDS) expect(PALETTE_UK[p], p).toBeTruthy();
    for (const m of MANNER_IDS) { expect(MANNER_UK[m].name, m).toBeTruthy(); expect(MANNER_UK[m].about, m).toBeTruthy(); }
    const all = [...Object.values(MOTIF_UK), ...Object.values(PALETTE_UK), ...Object.values(MANNER_UK).map((m) => m.name)];
    expect(new Set(all).size).toBe(all.length);
    expect(dreamCaption('moth', 'honey', 'swarm')).toBe('метелик · мед · рій');
  });
  it('the how-to and the result copy agree with RULES', () => {
    const text = UK.how.map((c) => c.p).join(' ');
    expect(RULES).toMatchObject({ memories: 5, spread: 6, candle: 10, drafts: 2 });
    for (const word of ['п\'ять', 'шість', 'десять', 'Двічі']) expect(text).toContain(word);
    expect(UK.how).toHaveLength(8);
    expect(UK.lastWords).toHaveLength(4);
    for (const row of UK.lastWords) expect(row).toHaveLength(4);       // Result.words is 0..3
    expect(UK.resultStarTitles).toHaveLength(4);
    expect(UK.galleryText).toContain('двадцять чотири'); expect(MOTIF_IDS).toHaveLength(24); expect(PALETTE_IDS).toHaveLength(8); expect(MANNER_IDS).toHaveLength(8);
  });
  it('fmt fills placeholders and leaves unknown ones alone', () => {
    expect(fmt('Гра {code} · {name}', { code: '1111', name: 'Оля' })).toBe('Гра 1111 · Оля');
    expect(fmt('{a} {b}', { a: 1 })).toBe('1 {b}');
    expect(fmt(BANNER_CODE, { code: '1111' })).toContain('1111');
  });
});
