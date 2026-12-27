import { describe, expect, it } from 'vitest';
import { RULES as R } from '../content/cards.ts';
import { rng } from '../shared/rng.ts';
import type { GameState } from '../shared/types.ts';
import { applyIntent, legalIntents, newGame } from './engine.ts';
import { plausibleGame } from './plausible.ts';
import { scene } from './testkit.ts';

describe('plausibleGame', () => {
  it('accepts every state of real games, also after a JSON round trip', () => {
    for (let seed = 1; seed <= 25; seed++) {
      let s = newGame(R, seed);
      const rnd = rng(seed);
      while (s.phase === 'play') {
        expect(plausibleGame(R, JSON.parse(JSON.stringify(s)))).toBe(true);
        const legal = legalIntents(R, s, s.turn);
        const r = applyIntent(R, s, s.turn, legal[Math.floor(rnd() * legal.length)], 7);
        if (!r.ok) throw new Error(r.error);
        s = r.state;
      }
      expect(plausibleGame(R, JSON.parse(JSON.stringify(s)))).toBe(true);
    }
  });
  it('accepts the scenes of the test kit', () => {
    expect(plausibleGame(R, scene({ row: ['p01', 'l1'], mine: ['p15'], theirs: ['p28'], done: [['t01'], []] }))).toBe(true);
    expect(plausibleGame(R, scene({ row: [], deckLeft: 0 }))).toBe(true);
  });
  it('refuses damaged saves', () => {
    const ok = scene({ row: ['p01', 'p02', 'l1'], mine: ['p15'], theirs: ['p28'], done: [['t01'], ['t02']] });
    expect(plausibleGame(R, ok)).toBe(true);
    const bad = (f: (s: GameState) => void): boolean => { const s: GameState = JSON.parse(JSON.stringify(ok)); f(s); return plausibleGame(R, s); };
    for (const x of [null, undefined, 5, 'x', [], {}]) expect(plausibleGame(R, x)).toBe(false);
    const cases: Record<string, (s: GameState) => void> = {
      'another version': (s) => { (s as { v: number }).v = 2; },
      'an unknown phase': (s) => { (s as { phase: string }).phase = 'lunch'; },
      'a lost card': (s) => { s.deck.pop(); },
      'a card twice': (s) => { s.deck[0] = 'p01'; },
      'a made-up card': (s) => { s.deck[0] = 'p99'; },
      'a cake at a fire': (s) => { s.row.pop(); s.camps[0].home.push('l1'); },
      'a path over its limit': (s) => { for (let i = 0; i < 6; i++) s.row.push(s.deck.pop() as string); },
      'a fire over its limit': (s) => { for (let i = 0; i < 12; i++) s.camps[0].home.push(s.deck.splice(s.deck.findIndex((c) => c[0] === 'p'), 1)[0]); },
      'a lost job': (s) => { s.pile.pop(); },
      'a job twice': (s) => { s.pile[0] = 't01'; },
      'a missing slot': (s) => { s.pile.push(s.tasks.pop() as string); },
      'an empty slot with jobs left': (s) => { s.pile.push(s.tasks[0] as string); s.tasks[0] = null; },
      'a wrong score': (s) => { s.camps[0].score = 30; },
      'the wrong player to move': (s) => { s.turn = 1; },
      'too many looks': (s) => { s.flipsLeft = 2; },
      'a last round with cards left': (s) => { s.lastRound = true; },
      'done with cards left': (s) => { s.phase = 'done'; s.finishedAt = 5; },
      'finished but still playing': (s) => { s.finishedAt = 5; },
      'a broken log': (s) => { s.log.push({ k: 'dance' } as never); },
      'a seat that is no seat': (s) => { (s as { opener: number }).opener = 3; },
      'no camps': (s) => { (s as { camps: unknown }).camps = []; },
      'a turn number that is no number': (s) => { (s as { turnNo: unknown }).turnNo = 'x'; },
    };
    for (const [name, f] of Object.entries(cases)) expect(bad(f), name).toBe(false);
  });
});
