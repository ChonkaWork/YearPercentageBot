import { describe, expect, it } from 'vitest';
import { TERRAINS } from '../shared/types';
import type { BonusId, BotKind, IntentError } from '../shared/types';
import type { RoomError } from '../shared/wire';
import { BANNER_CODE, BANNER_HELP, BANNER_RESTORED, BANNER_TITLE, errorText, fmt, UK } from './uk';

const KNOWN = new Set(['name', 'n', 'code', 'a', 'b', 'value', 'terrain', 'size', 'wisps', 'points', 'bonus', 'head', 'cosy', 'frugal',
  'rounds', 'row', 'tiles', 'total']);

function strings(v: unknown, path: string, out: [string, string][]): void {
  if (typeof v === 'string') out.push([path, v]);
  else if (Array.isArray(v)) v.forEach((x, i) => strings(x, `${path}[${i}]`, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) strings(x, `${path}.${k}`, out);
}

describe('uk copy', () => {
  const all: [string, string][] = [];
  strings(UK, 'UK', all);
  strings([BANNER_TITLE, BANNER_HELP, BANNER_CODE, BANNER_RESTORED], 'BANNER', all);

  it('has no empty string', () => {
    expect(all.length).toBeGreaterThan(100);
    for (const [path, s] of all) expect(s.trim().length, path).toBeGreaterThan(0);
  });
  it('uses only known placeholders', () => {
    for (const [path, s] of all) for (const m of s.matchAll(/\{(\w+)\}/g)) expect(KNOWN.has(m[1]), `${path}: {${m[1]}}`).toBe(true);
  });
  it('names every terrain, bonus, bot and error code', () => {
    for (const t of TERRAINS) { expect(UK.terrains[t]).toBeTruthy(); expect(UK.terrainNotes[t]).toBeTruthy(); }
    for (const b of ['cosy', 'frugal'] as BonusId[]) { expect(UK.bonuses[b]).toBeTruthy(); expect(UK.bonusNotes[b]).toBeTruthy(); }
    for (const b of ['toad', 'crone'] as BotKind[]) expect(UK.bots[b]).toBeTruthy();
    const codes: (IntentError | RoomError)[] = ['bad_phase', 'not_your_turn', 'no_tile', 'illegal_spot', 'can_place', 'unknown',
      'bad_version', 'bad_frame', 'no_room', 'room_full', 'bad_token', 'limit_reached', 'rate_limited', 'not_in_room'];
    for (const c of codes) expect(UK.errors[c], c).toBeTruthy();
    for (const k of ['score', 'region', 'wisps', 'draw'] as const) expect(UK.decidedBy[k]).toBeTruthy();
    for (const k of ['occupied', 'too_wide', 'no_match', 'off_board'] as const) expect(UK.spotProblems[k]).toBeTruthy();
  });
  it('fmt fills placeholders and keeps unknown ones; errorText falls back', () => {
    expect(fmt('Гра {code} {x}', { code: '1111' })).toBe('Гра 1111 {x}');
    expect(errorText('no_room')).toBe(UK.errors.no_room);
    expect(errorText('???')).toBe(UK.errors.unknown);
  });
});
