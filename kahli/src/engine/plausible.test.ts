import { describe, expect, it } from 'vitest';
import { RULES as R } from '../content/rules.ts';
import { rng } from '../shared/rng.ts';
import type { GameState, Seat } from '../shared/types.ts';
import { applyIntent, legalIntents, newGame } from './engine.ts';
import { plausibleGame } from './plausible.ts';

describe('plausibleGame', () => {
  it('accepts every state of real games, also after a JSON round trip', () => {
    for (const free of [false, true]) {
      let s = newGame(R, 21, { free });
      const rnd = rng(5);
      while (s.phase !== 'done') {
        expect(plausibleGame(R, JSON.parse(JSON.stringify(s)))).toBe(true);
        const seat: Seat = s.phase === 'draft' ? s.turn : (legalIntents(R, s, 0).length > 0 ? 0 : 1);
        const legal = legalIntents(R, s, seat);
        const r = applyIntent(R, s, seat, legal[Math.floor(rnd() * legal.length)], 0);
        if (!r.ok) throw new Error(r.error);
        s = r.state;
      }
      expect(plausibleGame(R, s)).toBe(true);
    }
  });
  it('refuses damaged saves', () => {
    const ok = newGame(R, 22);
    const bad = (f: (s: GameState) => void): boolean => { const s: GameState = JSON.parse(JSON.stringify(ok)); f(s); return plausibleGame(R, s); };
    expect(plausibleGame(R, null)).toBe(false);
    expect(plausibleGame(R, {})).toBe(false);
    expect(bad((s) => { s.bag.pop(); })).toBe(false);                                  // 99 tiles
    expect(bad((s) => { s.bag.push('green'); })).toBe(false);                          // 101
    expect(bad((s) => { (s as { v: number }).v = 2; })).toBe(false);
    expect(bad((s) => { s.trays.pop(); })).toBe(false);
    expect(bad((s) => { s.players[0].score = -1; })).toBe(false);
    expect(bad((s) => { const k = s.bag.pop()!; s.players[0].wall[0][0] = k; s.players[0].wall[0][0] = k === 'green' ? 'ochre' : 'green'; })).toBe(false);
    expect(bad((s) => { s.players[0].floor.push('rooster'); })).toBe(false);           // the rooster is in two places
    expect(bad((s) => { (s as { phase: string }).phase = 'lunch'; })).toBe(false);
  });
});
