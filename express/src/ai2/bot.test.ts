import { describe, expect, it } from 'vitest';
import { applyIntent2, hasLegalAction2, newGame2, usedDice2 } from '../engine2';
import type { Seat } from '../shared/types';
import type { Expansions, Game2State, Intent2 } from '../shared/types2';
import { botRound2, DEFAULT_WEIGHTS2, evaluate2, VARIANTS2, VARIANT_NAMES2, withNoise } from './index';
import type { BotLevel2 } from './index';

function must(g: Game2State, seat: Seat, i: Intent2): Game2State {
  const r = applyIntent2(g, seat, i);
  if (!r.ok) throw new Error(`rejected ${JSON.stringify(i)}: ${r.error}`);
  return r.state;
}

const W06 = withNoise(DEFAULT_WEIGHTS2, 0.6);

/** Plays a whole game (or up to `stopRound`); `onTurn` sees every state in which a seat is about to receive its intents. */
function playGame(seed: number, a: BotLevel2, b: BotLevel2, o: { w?: typeof W06; stopRound?: number; expansions?: Expansions; onTurn?: (g: Game2State, seat: Seat, intents: Intent2[]) => void } = {}): Game2State {
  let g = newGame2({ seed, expansions: o.expansions });
  const lv = [a, b];
  for (let guard = 0; guard < 100 && g.phase !== 'over' && g.round <= (o.stopRound ?? 99); guard++) {
    for (const seat of [0, 1] as Seat[]) {
      const intents = botRound2(g, seat, lv[seat], o.w ?? W06);
      o.onTurn?.(g, seat, intents);
      for (const i of intents) g = must(g, seat, i);
    }
  }
  return g;
}

describe('botRound2', () => {
  for (const level of ['random', 'greedy', 'strong'] as BotLevel2[]) {
    it(`${level}: every intent list is accepted, no usable die is left unused, special limits hold (50 games)`, () => {
      const t0 = Date.now();
      let turns = 0, specials = 0, sealed = 0;
      for (let seed = 1; seed <= 50; seed++) {
        const g = playGame(seed, level, level, {
          onTurn: (g0, seat, intents) => {
            if (g0.phase === 'sealed') { expect(intents).toEqual([{ t: 'ready' }]); sealed++; return; }
            turns++;
            expect(intents[intents.length - 1]).toEqual({ t: 'done' });
            let t = g0;
            for (const i of intents.slice(0, -1)) t = must(t, seat, i);
            const used = usedDice2(t.players[seat]);
            for (let d = 0; d < 4; d++) if (!used[d]) expect(hasLegalAction2(t, seat, d as 0 | 1 | 2 | 3)).toBe(false);
            const sp = intents.filter((i) => i.t === 'act' && i.action.t === 'special').length;
            expect(sp).toBeLessThanOrEqual(1);
            specials += sp;
          },
        });
        expect(g.phase).toBe('over');
        for (const seat of [0, 1] as Seat[]) {
          expect(g.players[seat].specialsUsed.length).toBeLessThanOrEqual(3);
          expect(new Set(g.players[seat].specialsUsed).size).toBe(g.players[seat].specialsUsed.length);
        }
        expect(botRound2(g, 0, level)).toEqual([]);
      }
      expect(turns).toBe(700);
      expect(sealed).toBe(100);
      expect(specials).toBeGreaterThan(0);
      // performance bound: 50 strong-vs-strong games in well under a minute on a quiet machine; the suite runs in parallel
      if (level === 'strong') expect(Date.now() - t0).toBeLessThan(110_000);
    }, 120_000);
  }

  it('returns nothing when the seat has nothing to do and is deterministic with noise 0', () => {
    let g = newGame2({ seed: 3 });
    expect(botRound2(g, 0, 'strong')).toEqual(botRound2(g, 0, 'strong'));
    expect(botRound2(g, 1, 'greedy')).toEqual(botRound2(g, 1, 'greedy'));
    for (const i of botRound2(g, 0, 'strong')) g = must(g, 0, i);
    expect(botRound2(g, 0, 'strong')).toEqual([]);
  });

  it('with noise 0 two strong bots draw identical boards (why noise exists); with noise 0.6 they differ', () => {
    let same = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const g = playGame(seed, 'strong', 'strong', { w: DEFAULT_WEIGHTS2, stopRound: 3 });
      if (JSON.stringify(g.players[0].pieces) === JSON.stringify(g.players[1].pieces)) same++;
    }
    expect(same).toBeGreaterThanOrEqual(11);
    let differ = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const g = playGame(seed, 'strong', 'strong', { stopRound: 3 });
      if (JSON.stringify(g.players[0].pieces) !== JSON.stringify(g.players[1].pieces)) differ++;
    }
    expect(differ).toBeGreaterThanOrEqual(36);
  }, 120_000);
});

describe('bot strength', () => {
  it('strong beats greedy at least 65% over 100 games', () => {
    let wins = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const ss: Seat = seed % 2 === 0 ? 0 : 1;
      const g = playGame(seed, ss === 0 ? 'strong' : 'greedy', ss === 0 ? 'greedy' : 'strong');
      wins += g.winner === ss ? 1 : g.winner === 'tie' ? 0.5 : 0;
    }
    expect(wins / 100).toBeGreaterThanOrEqual(0.65);
  }, 120_000);

  it('greedy beats random at least 90% over 200 games', () => {
    let wins = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const gs: Seat = seed % 2 === 0 ? 0 : 1;
      const g = playGame(seed, gs === 0 ? 'greedy' : 'random', gs === 0 ? 'random' : 'greedy');
      wins += g.winner === gs ? 1 : g.winner === 'tie' ? 0.5 : 0;
    }
    expect(wins / 200).toBeGreaterThanOrEqual(0.9);
  }, 120_000);
});

describe('evaluate2 and variants', () => {
  it('a built board is worth more than an empty one, and variants are distinct weight sets', () => {
    const g0 = newGame2({ seed: 5 });
    let g = g0;
    for (let round = 0; round < 3; round++) for (const seat of [0, 1] as Seat[]) for (const i of botRound2(g, seat, 'strong')) g = must(g, seat, i);
    expect(evaluate2(g, 0)).toBeGreaterThan(evaluate2(g0, 0));
    expect(VARIANT_NAMES2.slice().sort()).toEqual(['centreOnly', 'earlySpecials', 'longOnly', 'netOnly', 'noSpecials', 'tidyOnly']);
    expect(VARIANTS2.earlySpecials.specialHold).toBe(0);
    expect(VARIANTS2.noSpecials.noSpecials).toBe(true);
    expect(VARIANTS2.netOnly.line).toBe(0);
    expect(VARIANTS2.longOnly.net).toBe(0);
    expect(VARIANTS2.centreOnly.future).toBe(0);
    expect(VARIANTS2.tidyOnly.loose.slice(1).every((x) => x === 1.5)).toBe(true);
  });

  it('noSpecials never places a special', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const g = newGame2({ seed });
      for (const i of botRound2(g, 0, 'strong', VARIANTS2.noSpecials)) expect(i.t === 'act' && i.action.t === 'special').toBe(false);
    }
  });
});

describe('bots with the expansions', () => {
  const COMBOS: Expansions[] = [{ rivers: true, lakes: false }, { rivers: false, lakes: true }, { rivers: true, lakes: true }];
  for (const level of ['random', 'greedy', 'strong'] as BotLevel2[]) {
    it(`${level}: plays whole 6-round games, every intent is legal, every route die is drawn when it can be, expansion dice are optional`, () => {
      let drawn = 0, skipped = 0, rolled = 0;
      for (const [k, expansions] of COMBOS.entries()) {
        for (let seed = 1; seed <= 4; seed++) {
          const g = playGame(seed + 10 * k, level, level, {
            expansions,
            onTurn: (g0, seat, intents) => {
              if (g0.phase !== 'place') return;
              let t = g0;
              for (const i of intents.slice(0, -1)) t = must(t, seat, i);
              const used = usedDice2(t.players[seat]);
              for (let d = 0; d < 4; d++) if (!used[d]) expect(hasLegalAction2(t, seat, d as 0 | 1 | 2 | 3)).toBe(false);
              for (const d of [4, 5, 6, 7]) {
                if (!((d < 6 ? g0.dice.rivers : g0.dice.lakes))) { expect(used[d]).toBe(false); continue; }
                rolled++;
                if (used[d]) drawn++; else skipped++;
              }
            },
          });
          expect(g.phase).toBe('over');
          expect(g.round).toBe(6);
          expect(g.final?.[0].river !== undefined).toBe(expansions.rivers);
          expect(g.final?.[0].lake !== undefined).toBe(expansions.lakes);
        }
      }
      expect(rolled).toBeGreaterThan(0);
      if (level !== 'random') {
        // a bot draws an expansion die when it helps and skips it when it does not: both happen
        expect(drawn).toBeGreaterThan(0);
        expect(skipped).toBeGreaterThan(0);
      }
    }, 120_000);
  }

  it('places a route die that a bridge or pier of the same round made placeable (done is refused while a route die can be drawn)', () => {
    // this game found by the balance sim: an expansion piece gave a route end to a route die that had no place before
    const g = playGame(500295, 'strong', 'strong', { expansions: { rivers: true, lakes: true } });
    expect(g.phase).toBe('over');
  }, 60_000);

  it('strong beats greedy clearly with each expansion on', () => {
    for (const expansions of COMBOS) {
      let wins = 0;
      const n = 20;
      for (let seed = 1; seed <= n; seed++) {
        const ss: Seat = seed % 2 === 0 ? 0 : 1;
        const g = playGame(seed, ss === 0 ? 'strong' : 'greedy', ss === 0 ? 'greedy' : 'strong', { expansions });
        wins += g.winner === ss ? 1 : g.winner === 'tie' ? 0.5 : 0;
      }
      expect(wins / n, JSON.stringify(expansions)).toBeGreaterThanOrEqual(0.65);
    }
  }, 120_000);

  it('draws an expansion die only when it improves the evaluation, and never worsens the board', () => {
    let steps = 0;
    for (const expansions of COMBOS) {
      for (let seed = 1; seed <= 4; seed++) {
        const g0 = playGame(seed, 'strong', 'strong', { expansions, stopRound: 4, w: DEFAULT_WEIGHTS2 });
        if (g0.phase !== 'place') continue;
        let g = g0;
        for (const i of botRound2(g0, 0, 'strong', DEFAULT_WEIGHTS2)) {
          const before = evaluate2(g, 0, DEFAULT_WEIGHTS2);
          g = must(g, 0, i);
          if (i.t === 'act' && i.action.t === 'die' && i.action.die >= 4) {
            expect(evaluate2(g, 0, DEFAULT_WEIGHTS2), `${JSON.stringify(i)}`).toBeGreaterThan(before);
            steps++;
          }
        }
      }
    }
    expect(steps).toBeGreaterThan(0);
  }, 60_000);

  it('does not count on a river that cannot be finished any more: a half-edge river is worth little in the last round', () => {
    const g = { ...newGame2({ seed: 9, expansions: { rivers: true, lakes: false } }), round: 6 };
    const withRiver = { ...g, players: [{ ...g.players[0], pieces: [{ cell: 2, kind: 'riverS' as const, rot: 0 as const, flip: false, round: 6 }] }, g.players[1]] as Game2State['players'] };
    const early = { ...withRiver, round: 2 };
    // one end at the edge and one open end: worth more early (it may still be finished) than in the last round, where the open end is an error
    expect(evaluate2(early, 0, DEFAULT_WEIGHTS2) - evaluate2({ ...g, round: 2 }, 0, DEFAULT_WEIGHTS2))
      .toBeGreaterThan(evaluate2(withRiver, 0, DEFAULT_WEIGHTS2) - evaluate2(g, 0, DEFAULT_WEIGHTS2));
  });
});
