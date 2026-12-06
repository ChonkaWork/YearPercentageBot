import { describe, expect, it } from 'vitest';
import { RULES } from '../content/features.ts';
import { legalIntents, newGame, applyIntent } from '../engine/engine.ts';
import { viewFor } from '../engine/view.ts';
import { rng } from '../shared/rng.ts';
import type { BotLevel, GameState, GameView, Seat } from '../shared/types.ts';
import { chooseDream } from './ghostBot.ts';
import { choosePick, READERS, type Reader } from './mediumBot.ts';

/** Plays a whole game with the bots; reports the intents the bots chose and whether each was legal. */
function play(seed: number, level: BotLevel, reader: Reader, check?: (s: GameState, intent: unknown, legal: boolean) => void): GameState {
  let s = newGame(RULES, seed, { now: 0 });
  for (let i = 0; i < 300 && s.phase !== 'done'; i++) {
    const seat: Seat = s.phase === 'dream' ? s.ghost : ((1 - s.ghost) as Seat);
    const v = viewFor(RULES, s, seat);
    const rnd = rng(seed * 1000 + i);
    const intent = s.phase === 'dream' ? chooseDream(v, level, rnd) : choosePick(v, reader, rnd);
    const legal = legalIntents(s, seat).some((l) => JSON.stringify(l) === JSON.stringify(intent));
    check?.(s, intent, legal);
    const r = applyIntent(RULES, s, seat, intent, 0);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
  }
  return s;
}

describe('ghostBot', () => {
  it('chooses only legal intents along 50 seeded games, both levels', () => {
    let n = 0;
    for (let seed = 1; seed <= 50; seed++) {
      play(seed, seed % 2 ? 'kind' : 'sly', READERS.usual, (_s, intent, legal) => { n++; expect(legal, JSON.stringify(intent)).toBe(true); });
    }
    expect(n).toBeGreaterThan(400);
  });

  it('is deterministic for a seeded rnd, and answers the same for a view and for its JSON round trip', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = newGame(RULES, seed, { now: 0 });
      const v = viewFor(RULES, s, s.ghost);
      const back = JSON.parse(JSON.stringify(v)) as GameView;
      for (const level of ['kind', 'sly'] as const) {
        const a = chooseDream(v, level, rng(seed));
        expect(chooseDream(v, level, rng(seed))).toEqual(a);
        expect(chooseDream(back, level, rng(seed))).toEqual(a);
      }
    }
  });

  it('kind + a sharp reader wins at least 95 of 100 games; kind + a blind reader at most 15', () => {
    let sharp = 0; let blind = 0;
    for (let seed = 1; seed <= 100; seed++) {
      if (play(seed, 'kind', READERS.sharp).outcome === 'won') sharp++;
      if (play(seed, 'kind', READERS.blind).outcome === 'won') blind++;
    }
    expect(sharp).toBeGreaterThanOrEqual(95);
    expect(blind).toBeLessThanOrEqual(15);
  }, 120000);
});
