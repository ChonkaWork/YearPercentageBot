import { describe, expect, it } from 'vitest';
import { chooseDream } from '../ai/ghostBot.ts';
import { RULES } from '../content/features.ts';
import { rng } from '../shared/rng.ts';
import type { GameState, Seat } from '../shared/types.ts';
import { applyIntent, newGame } from './engine.ts';
import { plausibleGame } from './plausible.ts';
import { viewFor } from './view.ts';

/** A real game, a few moves in: the second memory, a wrong pick behind us, a dream on the table. */
function midGame(): GameState {
  let s = newGame(RULES, 17, { now: 5 });
  const step = (seat: Seat, intent: Parameters<typeof applyIntent>[3]): void => {
    const r = applyIntent(RULES, s, seat, intent, 6);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
  };
  const dream = () => step(s.ghost, chooseDream(viewFor(RULES, s, s.ghost), 'kind', rng(s.seq + 1)));
  const med = (1 - s.ghost) as Seat;
  const round = () => s.rounds[s.rounds.length - 1];
  dream();
  step(med, { t: 'pick', card: round().cards.findIndex((_, i) => i !== round().target) });   // wrong
  dream();
  step(med, { t: 'pick', card: round().target });                                            // right: the next memory
  dream();
  step(med, { t: 'eye', card: round().cards.findIndex((_, i) => i !== round().target) });
  return s;
}
const clone = (s: GameState): GameState => JSON.parse(JSON.stringify(s)) as GameState;
const broken = (fn: (g: any) => void): boolean => { const g = clone(midGame()); fn(g); return plausibleGame(RULES, g); };

describe('plausibleGame', () => {
  it('accepts a real mid-game state, its JSON round trip, a fresh game and a finished one', () => {
    const s = midGame();
    expect(s.rounds).toHaveLength(2);
    expect(s.phase).toBe('guess');
    expect(plausibleGame(RULES, s)).toBe(true);
    expect(plausibleGame(RULES, clone(s))).toBe(true);
    expect(plausibleGame(RULES, newGame(RULES, 1, { now: 0 }))).toBe(true);
    let g = newGame(RULES, 4, { now: 0 });
    for (let i = 0; i < 100 && g.phase !== 'done'; i++) {
      const seat: Seat = g.phase === 'dream' ? g.ghost : ((1 - g.ghost) as Seat);
      const r = g.rounds[g.rounds.length - 1];
      const intent = g.phase === 'dream' ? chooseDream(viewFor(RULES, g, seat), 'kind', rng(i)) : { t: 'pick' as const, card: r.target };
      const out = applyIntent(RULES, g, seat, intent, 9);
      if (!out.ok) throw new Error(out.error);
      g = out.state;
    }
    expect(g.phase).toBe('done');
    expect(plausibleGame(RULES, g)).toBe(true);
  });

  it('rejects junk', () => {
    for (const x of [null, undefined, 0, 'x', [], {}, { v: 1 }]) expect(plausibleGame(RULES, x)).toBe(false);
  });

  it('breaks on each rule in turn', () => {
    expect(broken((g) => { g.v = 2; })).toBe(false);
    expect(broken((g) => { g.phase = 'play'; })).toBe(false);
    expect(broken((g) => { g.ghost = 2; })).toBe(false);
    expect(broken((g) => { g.rounds = []; })).toBe(false);
    expect(broken((g) => { g.rounds.push(g.rounds[0], g.rounds[0], g.rounds[0], g.rounds[0]); })).toBe(false);   // more than `memories`
    expect(broken((g) => { g.rounds[1].cards[1] = g.rounds[1].cards[0]; })).toBe(false);                      // a duplicated card id
    expect(broken((g) => { g.rounds[1].cards[0] = 'm-nonsense'; })).toBe(false);
    expect(broken((g) => { g.rounds[1].cards.pop(); })).toBe(false);
    expect(broken((g) => { g.rounds[1].visions[0] = 'v-dog-sea-swarm-1'; })).toBe(false);                     // a bad vision id
    expect(broken((g) => { g.rounds[1].target = 6; })).toBe(false);
    expect(broken((g) => { g.rounds[0].found = false; })).toBe(false);                                        // only the last may be unfound
    expect(broken((g) => { g.rounds[0].out = [g.rounds[0].target]; })).toBe(false);                           // target inside out
    expect(broken((g) => { g.rounds[0].out = [(g.rounds[0].target + 1) % 6, (g.rounds[0].target + 1) % 6]; })).toBe(false);
    expect(broken((g) => { g.candle = 5; })).toBe(false);                                                     // disagrees with the dreams
    expect(broken((g) => { g.candle = 7.5; })).toBe(false);
    expect(broken((g) => { g.drafts = 3; })).toBe(false);
    expect(broken((g) => { g.drafts = -1; })).toBe(false);
    expect(broken((g) => { g.hand.motifs.push(g.hand.motifs[0]); })).toBe(false);                             // a hand with a duplicate
    expect(broken((g) => { g.hand.motifs = ['moon', 'star', 'cloud', 'bird', 'moth']; })).toBe(false);        // longer than its size
    expect(broken((g) => { g.hand.palettes = ['purple']; })).toBe(false);
    expect(broken((g) => { g.hand = null; })).toBe(false);
    expect(broken((g) => { g.eye = 9; })).toBe(false);
    expect(broken((g) => {                                                                                     // an eye on a face-down card
      const r = g.rounds[1]; const down = (r.target + 1) % 6; r.out = [down]; g.eye = down; g.candle = 10 - (g.rounds[0].visions.length + r.visions.length);
    })).toBe(false);
    expect(broken((g) => { g.rounds[1].visions = []; g.candle += 1; })).toBe(false);                          // guess without a dream
    expect(broken((g) => { g.outcome = 'won'; })).toBe(false);                                                // done iff outcome
    expect(broken((g) => { g.phase = 'done'; })).toBe(false);
    expect(broken((g) => { g.seed = 1.5; })).toBe(false);
    expect(broken((g) => { g.events = 'x'; })).toBe(false);
    expect(broken((g) => { g.again = [true]; })).toBe(false);
  });
});
