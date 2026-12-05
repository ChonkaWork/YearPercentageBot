// The bots (docs/PLAN.md 8, 11.1): legal intents in 30 seeded games with and without charms, determinism, a win taken, a climb blocked,
// strong beats greedy, and the bot works on a state rebuilt from a view.
import { describe, expect, it } from 'vitest';
import { newGame, applyIntent, legalTurns, mulberry32, viewFor } from '../engine/engine.ts';
import { encodeTurn, stepsOf } from '../engine/core.ts';
import { plausibleGame } from '../engine/plausible.ts';
import { stateFromView } from '../engine/stateFromView.ts';
import type { BotLevel, GameState, Seat, Step } from '../shared/types.ts';
import { chooseIntent } from './bot.ts';

const FAST = { depth: 3, nodes: 20000 };

function playOut(seed: number, powers: boolean, levels: [BotLevel, BotLevel], cap = 400): GameState {
  let s = newGame(seed, { powers });
  let n = 0;
  while (s.phase !== 'done') {
    const level = levels[s.turn];
    const intent = chooseIntent(s, s.turn, level, { params: level === 'strong' ? FAST : undefined });
    const r = applyIntent(s, s.turn, intent);
    if (!r.ok) throw new Error(`seed ${seed}: ${JSON.stringify(intent)} rejected: ${r.error}`);
    s = r.state;
    if (++n > cap) throw new Error(`seed ${seed}: endless`);
  }
  return s;
}

describe('bots play legal games', () => {
  it('30 seeded games with and without charms, every combination of levels, ending with a winner', () => {
    const combos: [BotLevel, BotLevel][] = [['greedy', 'greedy'], ['strong', 'greedy'], ['greedy', 'strong'], ['strong', 'strong']];
    for (let g = 0; g < 30; g++) {
      const end = playOut(500 + g, g % 2 === 1, combos[g % 4]);
      expect(end.winner).not.toBeNull();
      expect(plausibleGame(end)).toBe(true);
    }
  });
  it('the bot works on a state rebuilt from a view, in every phase', () => {
    let s = newGame(21, { powers: true });
    for (let n = 0; n < 40 && s.phase !== 'done'; n++) {
      const view = viewFor(s, s.turn);
      const rebuilt = stateFromView(view);
      expect(plausibleGame(rebuilt)).toBe(true);
      expect(viewFor(rebuilt, s.turn)).toEqual(view);
      const intent = chooseIntent(rebuilt, s.turn, 'greedy');
      const r = applyIntent(s, s.turn, intent);
      if (!r.ok) throw new Error(r.error);
      s = r.state;
    }
    expect(s.phase).not.toBe('pick');
  });
  it('is deterministic: the same state, seat and level give the same intent', () => {
    let s = newGame(8, { powers: true });
    for (let n = 0; n < 14; n++) {
      const level: BotLevel = n % 2 === 0 ? 'greedy' : 'strong';
      const a = chooseIntent(s, s.turn, level, { params: FAST });
      expect(chooseIntent(s, s.turn, level, { params: FAST })).toEqual(a);
      const r = applyIntent(s, s.turn, a);
      if (!r.ok) throw new Error(r.error);
      s = r.state;
    }
  });
  it('picks: greedy at random from the offer, strong by rating; places on free cells', () => {
    const s = newGame(5, { powers: true });
    for (const level of ['greedy', 'strong'] as const) {
      const i = chooseIntent(s, s.turn, level);
      expect(i.t).toBe('pick');
      if (i.t === 'pick') expect(s.offer).toContain(i.power);
    }
  });
});

describe('bots read the position', () => {
  const mk = (levels: Record<number, number>, w0: [number, number], w1: [number, number]): GameState => {
    const s = newGame(1, { first: 0 });
    s.phase = 'play'; s.witches = [w0, w1];
    for (const [c, l] of Object.entries(levels)) s.board[Number(c)] = l;
    return s;
  };
  it('takes a win when there is one', () => {
    const s = mk({ 12: 2, 7: 3 }, [12, 4], [20, 24]);
    for (const level of ['greedy', 'strong'] as const) {
      expect(chooseIntent(s, 0, level)).toEqual({ t: 'turn', steps: [{ k: 'move', w: 0, c: 7 }] });
    }
  });
  it('blocks a climb the opponent is about to make', () => {
    // seat 1 stands on a second floor next to a third floor; seat 0 must close it with a pumpkin
    const s = mk({ 18: 2, 17: 3 }, [11, 4], [18, 24]);
    for (const level of ['greedy', 'strong'] as const) {
      const i = chooseIntent(s, 0, level);
      if (i.t !== 'turn') throw new Error('no turn');
      const last = i.steps.at(-1) as Step;
      expect(last).toMatchObject({ k: 'build', c: 17 });
      expect(legalTurns(s).some((t) => stepsOf(t) === encodeTurn(i.steps))).toBe(true);
    }
  });
});

describe('strength', () => {
  it('strong beats greedy in at least 85 of 100 seeded base games at depth 3, from both seats', () => {
    let strongWins = 0;
    for (let g = 0; g < 100; g++) {
      const strongSeat: Seat = g % 2 === 0 ? 0 : 1;
      const end = playOut(1000 + g, false, strongSeat === 0 ? ['strong', 'greedy'] : ['greedy', 'strong'], 300);
      if (end.winner === strongSeat) strongWins++;
    }
    expect(strongWins).toBeGreaterThanOrEqual(85);
  }, 300000);
  it('the rng can be injected', () => {
    const s = newGame(3, {});
    const a = chooseIntent(s, s.turn, 'greedy', { rnd: mulberry32(1) });
    const b = chooseIntent(s, s.turn, 'greedy', { rnd: mulberry32(1) });
    expect(a).toEqual(b);
  });
});
