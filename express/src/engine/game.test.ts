import { describe, expect, it } from 'vitest';
import { GRID, ROUNDS } from '../shared/constants';
import { mulberry32 } from '../shared/rng';
import type { GameState, Intent, RoundScore, Seat } from '../shared/types';
import {
  analyze, applyIntent, decideWinner, decodeGame, encodeGame, finalScore, newGame, redactFor, rollRound,
} from './index';
import {
  H, V, boardOf, clone, deepFreeze, finishRound, findSeed, game, must, ordMap, randomGame, stdPair, usePlanDefaults, withBoard,
} from './testkit';

usePlanDefaults();

const LINE = [H(22), V(16), H(24), V(18)];
const rs = (total: number): RoundScore => ({ round: 1, deliveries: 0, colours: [], halts: 0, orders: [], total });
const ord = (): GameState => ({ ...game(), maps: [ordMap(), ordMap()], orders: ['twoLines', 'threeHalts', 'tidy'] });
const withRounds = (g: GameState, seat: Seat, total: number): GameState => {
  const players = [g.players[0], g.players[1]] as GameState['players'];
  players[seat] = { ...players[seat], rounds: [rs(total)] };
  return { ...g, players };
};

describe('setup and dice', () => {
  it('newGame: seat 0 gets pair.a unless swapped; orders and dice are seeded', () => {
    const p = stdPair();
    const a = newGame({ seed: 5, pair: p, swap: false });
    const b = newGame({ seed: 5, pair: p, swap: true });
    expect(a.maps[0].id).toBe('sa');
    expect(b.maps[0].id).toBe('sb');
    expect(a.pairId).toBe('std');
    expect(a.orders).toEqual(b.orders);
    expect(a.dice).toEqual(rollRound(5, 1));
    expect(a.round).toBe(1);
    expect(a.v).toBe(1);
    expect(a.final).toBeNull();
    expect(newGame({ seed: 6, pair: p, swap: false }).orders).not.toEqual(null);
  });

  it('rollRound is stateless and its faces follow the weights', () => {
    expect(rollRound(9, 3)).toEqual(rollRound(9, 3));
    const tally: Record<string, number> = {};
    const n = 6000;
    for (let s = 1; s <= n; s++) {
      const d = rollRound(s, 2);
      for (const f of d.track) tally[f] = (tally[f] ?? 0) + 1;
    }
    expect(tally.straight / (3 * n)).toBeCloseTo(3 / 12, 1);
    expect(tally.cross / (3 * n)).toBeCloseTo(1 / 12, 1);
  });
});

describe('floo cap and map mode', () => {
  it('floo comes up at most once per game, deterministically, and the other faces stay sane', () => {
    const tally: Record<string, number> = {};
    let games = 0, withFloo = 0;
    for (let seed = 1; seed <= 3000; seed++) {
      let n = 0;
      for (let r = 1; r <= ROUNDS; r++) {
        const d = rollRound(seed, r);
        expect(rollRound(seed, r)).toEqual(d);
        tally[d.magic] = (tally[d.magic] ?? 0) + 1;
        if (d.magic === 'floo') n++;
      }
      expect(n).toBeLessThanOrEqual(1);
      games++;
      if (n === 1) withFloo++;
    }
    // 1 - (5/6)^8 is about 0.77 of games show floo at least once
    expect(withFloo / games).toBeGreaterThan(0.65);
    expect(withFloo / games).toBeLessThan(0.78);
    const total = games * ROUNDS;
    for (const f of ['bridge', 'tunnel', 'wand', 'owl', 'willow']) expect(tally[f] / total).toBeGreaterThan(0.16);
    expect(tally.floo / total).toBeLessThan(0.13);
  });

  it('the track dice are unchanged by the cap', () => {
    // raw track faces come from the same stream as before: round 1 of a seed equals a game start
    expect(newGame({ seed: 77, pair: stdPair(), swap: false }).dice).toEqual(rollRound(77, 1));
  });

  it('sameMap gives both seats the same map (A, or B when swapped); default keeps the pair', () => {
    const pair = stdPair();
    const a = newGame({ seed: 3, pair, swap: false, sameMap: true });
    expect(a.maps[0]).toEqual(pair.a);
    expect(a.maps[1]).toEqual(pair.a);
    const b = newGame({ seed: 3, pair, swap: true, sameMap: true });
    expect(b.maps[0]).toEqual(pair.b);
    expect(b.maps[1]).toEqual(pair.b);
    const d = newGame({ seed: 3, pair, swap: false });
    expect(d.maps[0]).toEqual(pair.a);
    expect(d.maps[1]).toEqual(pair.b);
    expect(decodeGame(encodeGame(a))?.maps[1]).toEqual(pair.a);
  });
});

describe('end of game', () => {
  const lastRound = (): GameState => ({ ...ord(), round: ROUNDS });

  it('the last round produces final scores, winner and phase over', () => {
    let g = withBoard(lastRound(), 0, boardOf(LINE));
    g = finishRound(g);
    expect(g.phase).toBe('over');
    expect(g.round).toBe(ROUNDS);
    expect(g.final).toEqual([
      { rounds: 14, looseEnds: 0, total: 14 },
      { rounds: 0, looseEnds: 0, total: 0 },
    ]);
    expect(g.winner).toBe(0);
    expect(applyIntent(g, 0, { t: 'done' })).toEqual({ ok: false, error: 'wrong_phase' });
  });

  it('loose ends cost 1 each, for every piece, also outside N', () => {
    let g = withBoard(lastRound(), 0, boardOf([...LINE, V(40)]));
    g = finishRound(g);
    expect(g.final?.[0]).toEqual({ rounds: 14, looseEnds: 2, total: 12 });
  });

  it('the total floors at 0', () => {
    const g = withBoard(withRounds(ord(), 0, 1), 0, boardOf([V(40), V(45), V(3)]));
    expect(finalScore(g, 0)).toEqual({ rounds: 1, looseEnds: 6, total: 0 });
  });

  describe('tie-breakers', () => {
    const one = boardOf([H(22)]); // 0 loose, 0 colours, 1 piece
    const red = boardOf([H(22), V(16)]); // 0 loose, 1 colour, 2 pieces
    const mk = (b0: ReturnType<typeof boardOf>, b1: ReturnType<typeof boardOf>, t0: number, t1: number): GameState =>
      withRounds(withRounds(withBoard(withBoard(ord(), 0, b0), 1, b1), 0, t0), 1, t1);

    it('higher total wins', () => {
      expect(decideWinner(mk(one, one, 9, 10))).toBe(1);
      expect(decideWinner(mk(one, one, 11, 10))).toBe(0);
    });
    it('then more colours delivering', () => {
      expect(analyze(ordMap(), red).delivering).toEqual(['r']);
      expect(decideWinner(mk(red, one, 10, 10))).toBe(0);
      expect(decideWinner(mk(one, red, 10, 10))).toBe(1);
    });
    it('then fewer loose ends', () => {
      const messy = boardOf([H(22), V(40)]); // 2 loose ends
      expect(decideWinner(mk(one, messy, 10, 12))).toBe(0); // 10 vs 12-2
      expect(decideWinner(mk(messy, one, 12, 10))).toBe(1);
    });
    it('then more pieces in N', () => {
      const longer = boardOf([H(22), H(24)]); // 0 loose, 0 colours, 2 in N
      expect(decideWinner(mk(longer, one, 10, 10))).toBe(0);
      expect(decideWinner(mk(one, longer, 10, 10))).toBe(1);
    });
    it('otherwise a shared win', () => {
      expect(decideWinner(mk(one, one, 10, 10))).toBe('tie');
    });
    it('is applied when the game ends', () => {
      let g = withRounds(withRounds(lastRound(), 0, 0), 1, 0);
      g = { ...g, players: g.players.map((p) => ({ ...p, rounds: [] })) as unknown as GameState['players'] };
      g = finishRound(g);
      expect(g.winner).toBe('tie');
    });
  });
});

describe('serialisation', () => {
  const states = (): Record<string, GameState> => {
    const w = game({ seed: findSeed((m) => m === 'willow') });
    const calm = game({ seed: findSeed((m) => m !== 'willow') });
    const kind = calm.dice.track[0];
    let mid = calm;
    for (const rot of [0, 1, 2, 3] as const) {
      const r = applyIntent(calm, 0, { t: 'act', action: { t: 'piece', die: 0, kind, cell: 1, rot } });
      if (r.ok) { mid = r.state; break; }
    }
    return {
      place: calm,
      willow: w,
      willowPickRedacted: redactFor(must(w, 0, { t: 'willow', cell: 24 }), 1),
      midTurn: mid,
      swapped: newGame({ seed: 8, pair: stdPair(), swap: true }),
      over: randomGame(11),
    };
  };

  it('decodeGame(encodeGame(g)) deep-equals g in every phase', () => {
    for (const [name, g] of Object.entries(states())) {
      const back = decodeGame(encodeGame(g));
      expect(back, name).toEqual(g);
    }
    const s = states();
    expect(s.willowPickRedacted.players[0].willowPick).toBe(-1);
    expect(s.over.phase).toBe('over');
    expect(s.willow.phase).toBe('willow');
    expect(s.midTurn.players[0].pending).toHaveLength(1);
  });

  it('rejects malformed input', () => {
    const g = states().over;
    const good = encodeGame(g);
    const text = good;
    expect(decodeGame(text)).not.toBeNull();
    expect(decodeGame(text.slice(0, text.length - 7))).toBeNull(); // truncated
    expect(decodeGame('')).toBeNull();
    expect(decodeGame('null')).toBeNull();
    expect(decodeGame('[]')).toBeNull();
    expect(decodeGame('{}')).toBeNull();
    expect(decodeGame(undefined as unknown as string)).toBeNull();
    const mut = (f: (x: Record<string, any>) => void): string | null => { // eslint-disable-line @typescript-eslint/no-explicit-any
      const x = clone(g) as unknown as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
      f(x);
      return decodeGame(JSON.stringify(x)) === null ? null : 'accepted';
    };
    expect(mut((x) => { x.v = 2; })).toBeNull();
    expect(mut((x) => { x.seed = 'a'; })).toBeNull();
    expect(mut((x) => { x.seed = 1.5; })).toBeNull();
    expect(mut((x) => { x.round = ROUNDS + 1; })).toBeNull();
    expect(mut((x) => { x.round = '3'; })).toBeNull();
    expect(mut((x) => { x.phase = 'zzz'; })).toBeNull();
    expect(mut((x) => { x.phase = 'place'; })).toBeNull(); // final present
    expect(mut((x) => { x.winner = null; })).toBeNull();
    expect(mut((x) => { x.winner = 2; })).toBeNull();
    expect(mut((x) => { x.orders = ['twoLines', 'twoLines', 'tidy']; })).toBeNull();
    expect(mut((x) => { x.orders = ['twoLines', 'nope', 'tidy']; })).toBeNull();
    expect(mut((x) => { x.dice.magic = 'zap'; })).toBeNull();
    expect(mut((x) => { x.dice.track = ['straight']; })).toBeNull();
    expect(mut((x) => { x.players = [x.players[0]]; })).toBeNull();
    expect(mut((x) => { x.players[0].board.pieces.push({ cell: GRID * GRID, kind: 'straight', rot: 0, round: 1 }); })).toBeNull();
    expect(mut((x) => { x.players[0].board.pieces.push({ cell: -1, kind: 'straight', rot: 0, round: 1 }); })).toBeNull();
    expect(mut((x) => { x.players[0].board.pieces.push({ cell: 3, kind: 'straight', rot: 0, round: 1 }); })).toBeNull(); // station
    expect(mut((x) => { x.players[0].board.pieces.push({ cell: 1, kind: 'zig', rot: 0, round: 1 }); })).toBeNull();
    expect(mut((x) => { x.players[0].board.pieces.push({ cell: 1, kind: 'straight', rot: 4, round: 1 }); })).toBeNull();
    expect(mut((x) => { x.players[0].board.floo = [1]; })).toBeNull(); // not a station
    expect(mut((x) => { x.players[0].board.willows = [GRID * GRID + 1]; })).toBeNull();
    expect(mut((x) => { x.players[0].willowPick = 99; })).toBeNull();
    expect(mut((x) => { x.players[0].done = 'yes'; })).toBeNull();
    expect(mut((x) => { x.players[0].ordersDone = { bogus: 1 }; })).toBeNull();
    expect(mut((x) => { x.players[0].rounds = 'x'; })).toBeNull();
    expect(mut((x) => { x.players[0].pending = [{ t: 'floo', die: 1, cell: 3 }]; })).toBeNull();
    expect(mut((x) => { x.maps[0].stations.push({ cell: 1, color: 'r', place: 'privet' }); })).toBeNull(); // 9 stations
    expect(mut((x) => { x.maps[0].stations.pop(); })).toBeNull(); // 7 stations (one too few)
    expect(mut((x) => { x.maps[0].stations[0].cell = 99; })).toBeNull();
    expect(mut((x) => { x.maps[0].stations[1].place = 'hogwarts'; })).toBeNull(); // two Hogwarts
    expect(mut((x) => { x.maps[0].rows[0] = 'short'; })).toBeNull();
    expect(mut((x) => { x.maps[0].rows.pop(); })).toBeNull();
    expect(mut((x) => { x.maps[0].depot = 5; })).toBeNull();
    expect(mut((x) => { x.final = [x.final[0]]; })).toBeNull();
    expect(mut((x) => { x.pairId = 5; })).toBeNull();
    expect(mut(() => undefined)).toBe('accepted'); // control: an unchanged state decodes
  });
});

describe('determinism and fuzz', () => {
  it('same seed and intents give byte-identical states', () => {
    for (const seed of [1, 2, 3]) {
      expect(encodeGame(randomGame(seed))).toBe(encodeGame(randomGame(seed)));
    }
    expect(encodeGame(randomGame(1))).not.toBe(encodeGame(randomGame(2)));
  });

  it('300 random games finish in phase over without errors or input mutation', () => {
    let willowGames = 0;
    for (let seed = 1; seed <= 300; seed++) {
      let sawWillow = false;
      const g = randomGame(seed, (before) => {
        deepFreeze(before);
        if (before.phase === 'willow') sawWillow = true;
      });
      if (sawWillow) willowGames++;
      expect(g.phase).toBe('over');
      expect(g.round).toBe(ROUNDS);
      expect(g.final).not.toBeNull();
      expect(g.winner).not.toBeNull();
      for (const s of [0, 1] as const) {
        const p = g.players[s];
        expect(p.rounds).toHaveLength(ROUNDS);
        expect(p.pending).toEqual([]);
        expect(p.done).toBe(false);
        expect(g.final?.[s]).toEqual(finalScore(g, s));
        expect(g.final?.[s].total).toBe(Math.max(0, p.rounds.reduce((a, r) => a + r.total, 0) - g.final![s].looseEnds));
        for (const r of p.rounds) expect(r.total).toBe(r.deliveries + r.halts + r.orders.reduce((a, o) => a + o.points, 0));
      }
      // every placed piece is on a legal cell: re-decode validates the board
      expect(decodeGame(encodeGame(g))).toEqual(g);
    }
    expect(willowGames).toBeGreaterThan(50);
  });

  it('redactFor never reveals the other pick', () => {
    const g = must(game({ seed: findSeed((m) => m === 'willow') }), 1, { t: 'willow', cell: 30 });
    expect(JSON.stringify(redactFor(g, 0))).not.toContain('"willowPick":30');
    expect(redactFor(g, 1).players[1].willowPick).toBe(30);
    expect(g.players[1].willowPick).toBe(30);
  });

  it('5000 garbage intents never throw', () => {
    const rng = mulberry32(99);
    const seeds = [game({ seed: 3 }), game({ seed: findSeed((m) => m === 'willow') }), randomGame(4)];
    const pick = <T,>(a: T[]): T => a[Math.floor(rng() * a.length)];
    const junk = (): unknown => pick<unknown>([
      null, undefined, 0, -1, 1, 3, 48, 49, 1.5, NaN, Infinity, '', 'x', 'straight', 'floo', [], {}, true, () => 1,
      { t: 'piece' }, { t: 'floo' }, 'piece',
    ]);
    const kinds = ['straight', 'curve', 'switch', 'cross', 'dcurve', 'halt', 'bridge', 'tunnelS', 'tunnelC', 'zzz', junk()];
    let accepted = 0;
    for (let i = 0; i < 5000; i++) {
      const g = deepFreeze(pick(seeds));
      const t = pick<unknown>(['willow', 'act', 'undo', 'reset', 'done', 'zap', junk()]);
      const action = rng() < 0.5 ? junk() : { t: pick<unknown>(['piece', 'floo', junk()]), die: pick<unknown>([0, 1, 2, 3, 4, junk()]), kind: pick<unknown>(kinds), cell: pick<unknown>([1, 2, 3, 10, 17, 24, 48, 49, junk()]), rot: pick<unknown>([0, 1, 2, 3, 4, junk()]) };
      const intent = pick<unknown>([{ t, cell: junk(), action }, { t, action }, { t }, junk(), { t: 'act', action }, { t: 'willow', cell: pick<unknown>([1, 2, 24, 30, junk()]) }]);
      const seat = pick<unknown>([0, 1, 0, 1, 2, -1, junk()]);
      const r = applyIntent(g, seat as Seat, intent as Intent);
      expect(typeof r.ok).toBe('boolean');
      if (r.ok) accepted++;
    }
    expect(accepted).toBeGreaterThan(0);
    // null / junk states are tolerated as well
    expect(applyIntent(null as unknown as GameState, 0, { t: 'done' }).ok).toBe(false);
  });
});
