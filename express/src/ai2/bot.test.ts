import { describe, expect, it } from 'vitest';
import { applyIntent2, hasLegalAction2, newGame2, usedDice2 } from '../engine2';
import type { Seat } from '../shared/types';
import type { Game2State, Intent2 } from '../shared/types2';
import { botRound2, DEFAULT_WEIGHTS2, evaluate2, VARIANTS2, VARIANT_NAMES2, withNoise } from './index';
import type { BotLevel2 } from './index';

function must(g: Game2State, seat: Seat, i: Intent2): Game2State {
  const r = applyIntent2(g, seat, i);
  if (!r.ok) throw new Error(`rejected ${JSON.stringify(i)}: ${r.error}`);
  return r.state;
}

const W06 = withNoise(DEFAULT_WEIGHTS2, 0.6);

/** Plays a whole game (or up to `stopRound`); `onTurn` sees every state in which a seat is about to receive its intents. */
function playGame(seed: number, a: BotLevel2, b: BotLevel2, o: { w?: typeof W06; stopRound?: number; onTurn?: (g: Game2State, seat: Seat, intents: Intent2[]) => void } = {}): Game2State {
  let g = newGame2({ seed });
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
    it(`${level}: every intent list is accepted, no usable die is left unused, special limits hold (100 games)`, () => {
      const t0 = Date.now();
      let turns = 0, specials = 0, sealed = 0;
      for (let seed = 1; seed <= 100; seed++) {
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
      expect(turns).toBe(1400);
      expect(sealed).toBe(200);
      expect(specials).toBeGreaterThan(0);
      // performance bound of PLAN-V2 5.2: 100 strong-vs-strong games in under 60 s on a quiet machine; the suite runs in parallel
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
    for (let seed = 1; seed <= 100; seed++) {
      const g = playGame(seed, 'strong', 'strong', { stopRound: 3 });
      if (JSON.stringify(g.players[0].pieces) !== JSON.stringify(g.players[1].pieces)) differ++;
    }
    expect(differ).toBeGreaterThanOrEqual(90);
  }, 120_000);
});

describe('bot strength', () => {
  it('strong beats greedy at least 60% over 200 games', () => {
    let wins = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const ss: Seat = seed % 2 === 0 ? 0 : 1;
      const g = playGame(seed, ss === 0 ? 'strong' : 'greedy', ss === 0 ? 'greedy' : 'strong');
      wins += g.winner === ss ? 1 : g.winner === 'tie' ? 0.5 : 0;
    }
    expect(wins / 200).toBeGreaterThanOrEqual(0.6);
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
    expect(VARIANT_NAMES2.slice().sort()).toEqual(['castleOnly', 'earlySpecials', 'longOnly', 'netOnly', 'noQuests', 'noSpecials', 'railOnly', 'tidyOnly']);
    expect(VARIANTS2.noQuests.quest).toBe(0);
    expect(VARIANTS2.earlySpecials.specialHold).toBe(0);
    expect(VARIANTS2.noSpecials.noSpecials).toBe(true);
    expect(VARIANTS2.railOnly.railOnly).toBe(true);
    expect(VARIANTS2.netOnly.line).toBe(0);
    expect(VARIANTS2.longOnly.net).toBe(0);
    expect(VARIANTS2.castleOnly.future).toBe(0);
    expect(VARIANTS2.tidyOnly.loose.slice(1).every((x) => x === 1.5)).toBe(true);
  });

  it('noSpecials never places a special and railOnly prefers rail on the free die', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const g = newGame2({ seed });
      for (const i of botRound2(g, 0, 'strong', VARIANTS2.noSpecials)) expect(i.t === 'act' && i.action.t === 'special').toBe(false);
      const free = botRound2(g, 0, 'strong', VARIANTS2.railOnly).find((i) => i.t === 'act' && i.action.t === 'die' && i.action.die === 2);
      if (free && free.t === 'act') expect(free.action.t === 'die' && free.action.kind.startsWith('rail')).toBe(true);
    }
  });
});
