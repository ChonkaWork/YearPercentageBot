// Reference tests written with the plan. WS1 extends this file (docs/PLAN.md 11.1); do not delete these.
import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot.ts';
import { PIECES, RULES } from '../content/pieces.ts';
import type { GameState, Intent, IntentError, Seat } from '../shared/types.ts';
import { applyIntent, CONTENT, newGame, offersOf, passGain, resultOf, scoreOf } from './engine.ts';
import { firstSpot, orientations } from './geometry.ts';
import { viewFor } from './view.ts';

function must(s: GameState, seat: Seat, intent: Parameters<typeof applyIntent>[3]): GameState {
  const r = applyIntent(CONTENT, s, seat, intent, 1000);
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

describe('content', () => {
  it('has 30 distinct connected patches with sane numbers', () => {
    expect(PIECES.length).toBe(30);
    expect(new Set(PIECES.map((p) => p.id)).size).toBe(30);
    for (const p of PIECES) {
      expect(p.cells.length).toBeGreaterThanOrEqual(2);
      expect(p.cost).toBeGreaterThanOrEqual(0);
      expect(p.time).toBeGreaterThanOrEqual(1);
      const key = (x: number, y: number): string => x + ',' + y;
      const all = new Set(p.cells.map(([x, y]) => key(x, y)));
      const seen = new Set([key(p.cells[0][0], p.cells[0][1])]);
      const todo = [p.cells[0]];
      while (todo.length) {
        const [x, y] = todo.pop()!;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const k = key(x + dx, y + dy);
          if (all.has(k) && !seen.has(k)) { seen.add(k); todo.push([x + dx, y + dy]); }
        }
      }
      expect(seen.size, p.id).toBe(p.cells.length);
    }
    // no two patches are the same shape
    const shapes = PIECES.map((p) => orientations(p).map((o) => o.w + '|' + o.rows.join(',')).sort()[0]);
    expect(new Set(shapes).size).toBe(30);
  });
  it('has an ordered track', () => {
    for (const list of [RULES.bells, RULES.latky]) {
      expect([...list].sort((a, b) => a - b)).toEqual([...list]);
      expect(list[0]).toBeGreaterThan(0);
      expect(list[list.length - 1]).toBeLessThanOrEqual(RULES.end);
    }
  });
});

describe('engine', () => {
  it('starts with the moth right after the start piece', () => {
    const s = newGame(CONTENT, 42, { first: 0 });
    expect(s.circle.length).toBe(30);
    expect(s.circle[s.circle.length - 1]).toBe(RULES.startPiece);
    expect(s.turn).toBe(0);
    expect(s.players[0].thread).toBe(RULES.startThread);
  });

  it('pass: one step past the opponent, a skein per step, the turn goes over', () => {
    let s = newGame(CONTENT, 42, { first: 0 });
    expect(passGain(CONTENT, s)).toBe(1);
    s = must(s, 0, { t: 'pass' });
    expect(s.players[0].pos).toBe(1);
    expect(s.players[0].thread).toBe(RULES.startThread + 1);
    expect(s.turn).toBe(1);
    expect(passGain(CONTENT, s)).toBe(2);
  });

  it('buy: pays, sews, moves the moth, rejects bad requests and never mutates the input', () => {
    const s0 = newGame(CONTENT, 42, { first: 0 });
    const frozen = JSON.stringify(s0);
    const cost = (pid: string): number => PIECES.find((p) => p.id === pid)!.cost;
    const id = [...s0.circle.slice(0, RULES.window)].sort((x, y) => cost(x) - cost(y))[0];
    const d = PIECES.find((p) => p.id === id)!;
    const idx = s0.circle.indexOf(id);
    expect(d.cost).toBeLessThanOrEqual(s0.players[0].thread);
    expect(applyIntent(CONTENT, s0, 1, { t: 'pass' }, 0)).toEqual({ ok: false, error: 'not_your_turn' });
    expect(applyIntent(CONTENT, s0, 0, { t: 'buy', piece: s0.circle[3], rot: 0, flip: false, x: 0, y: 0 }, 0)).toEqual({ ok: false, error: 'not_for_sale' });
    expect(applyIntent(CONTENT, s0, 0, { t: 'buy', piece: id, rot: 0, flip: false, x: 7, y: 7 }, 0)).toEqual({ ok: false, error: 'no_fit' });
    expect(applyIntent(CONTENT, s0, 0, { t: 'patch', x: 0, y: 0 }, 0)).toEqual({ ok: false, error: 'no_patch' });
    const s1 = must(s0, 0, { t: 'buy', piece: id, rot: 0, flip: false, x: 0, y: 0 });
    expect(s1.players[0].thread).toBe(s0.players[0].thread - d.cost + s1.last!.income);
    expect(s1.players[0].pos).toBe(d.time);
    expect(s1.players[0].spiders).toBe(d.spiders);
    expect(s1.players[0].placed).toHaveLength(1);
    // the moth lands where the patch was: the skipped patches go to the far end, in order
    expect(s1.circle).toEqual([...s0.circle.slice(idx + 1), ...s0.circle.slice(0, idx)]);
    expect(JSON.stringify(s0)).toBe(frozen);
  });

  it('bots play whole games to a result with legal moves only', () => {
    for (const seed of [1, 2, 3]) {
      let s = newGame(CONTENT, seed);
      let guard = 0;
      while (s.phase === 'play') {
        expect(++guard).toBeLessThan(300);
        s = must(s, s.turn, chooseIntent(CONTENT, s, s.turn, s.turn === 0 ? 'strong' : 'greedy', { depth: 2 }));
        const v = viewFor(CONTENT, s, 0);
        expect(v.players[0].score).toBe(v.players[0].thread + (s.cat === 0 ? RULES.catBonus : 0) - 2 * v.players[0].holes);
      }
      const r = resultOf(CONTENT, s);
      expect(s.players[0].pos).toBe(RULES.end);
      expect(s.players[1].pos).toBe(RULES.end);
      expect(s.latky).toEqual([]);
      expect(r.scores[r.winner].total).toBeGreaterThanOrEqual(r.scores[r.winner === 0 ? 1 : 0].total);
      const again = must(must(s, 0, { t: 'again', on: true }), 1, { t: 'again', on: true });
      expect(again.phase).toBe('play');
      expect(again.game).toBe(1);
      expect(again.first).toBe(r.winner === 0 ? 1 : 0);
    }
  });
});

// ---------- WS1 additions (PLAN 12.1) ----------

const FULL = (1 << RULES.grid) - 1;

/** A fresh game (seat 0 first) tweaked by `f`. The circle can be set so that `offer` is on sale in that order. */
function game(f: (s: GameState) => void = () => {}, offer: string[] = []): GameState {
  const s = newGame(CONTENT, 5, { first: 0 });
  if (offer.length > 0) s.circle = [...offer, ...s.circle.filter((id) => !offer.includes(id))];
  f(s);
  return s;
}
const buy = (piece: string, x = 0, y = 0, rot: 0 | 1 | 2 | 3 = 0, flip = false): Intent => ({ t: 'buy', piece, rot, flip, x, y });
const err = (s: GameState, seat: Seat, i: Intent): IntentError | 'ok' => {
  const r = applyIntent(CONTENT, s, seat, i, 0);
  return r.ok ? 'ok' : r.error;
};
const emptyCells = (rows: readonly number[]): [number, number][] => {
  const out: [number, number][] = [];
  rows.forEach((r, y) => { for (let x = 0; x < RULES.grid; x++) if (!(r & (1 << x))) out.push([x, y]); });
  return out;
};

describe('turn order', () => {
  it('the player behind moves; on the same space the one who arrived later moves again', () => {
    let s = game(undefined, ['nytka', 'svichka', 'kihot']);
    s = must(s, 0, buy('nytka'));                       // 0 -> 1, ahead of 1 at 0
    expect(s.turn).toBe(1);
    s = must(s, 1, buy('svichka', 0, 1));               // 0 -> 1: the same space, the later arrival is 1
    expect(s.players[1].pos).toBe(1);
    expect(s.turn).toBe(1);
    s = must(s, 1, { t: 'pass' });                      // to 2 (one past seat 0), now ahead
    expect(s.players[1].pos).toBe(2);
    expect(s.turn).toBe(0);
    s = must(s, 0, { t: 'pass' });                      // 1 -> 3
    expect(s.turn).toBe(1);
  });

  it('a token on the last space never moves again; the other one keeps the turn until it arrives', () => {
    let s = game((g) => { g.players[0].pos = 40; g.players[1].pos = 30; g.turn = 1; }, ['korin', 'nytka', 'kihot']);
    s = must(s, 1, buy('korin'));                       // 30 -> 34
    expect(s.turn).toBe(1);
    const spot = firstSpot(s.players[1].rows, PIECES.find((p) => p.id === 'kihot')!, RULES.grid)!;
    s = must(s, 1, buy('kihot', spot.x, spot.y, spot.o.rot, spot.o.flip));   // 34 -> 36: lands on the bonus patch
    expect(s.pending).toBe(1);
    while (s.pending > 0) { const [x, y] = emptyCells(s.players[1].rows)[0]; s = must(s, 1, { t: 'patch', x, y }); }
    expect(s.turn).toBe(1);
    expect(s.phase).toBe('play');
    s = must(s, 1, { t: 'pass' });                      // to the end
    expect(s.players[1].pos).toBe(40);
    expect(s.phase).toBe('done');
  });

  it('passing when the opponent is already on the last space goes straight there', () => {
    const s = game((g) => { g.players[0].pos = 40; g.players[1].pos = 31; g.turn = 1; g.latky = []; });
    expect(passGain(CONTENT, s)).toBe(9);
    const t = must(s, 1, { t: 'pass' });
    expect(t.players[1].pos).toBe(40);
    expect(t.players[1].thread).toBe(s.players[1].thread + 9 + t.last!.income);
    expect(t.phase).toBe('done');
  });
});

describe('bells', () => {
  it('pay 2 + spiders, counting the patch just bought', () => {
    const s0 = game((g) => { g.players[0].pos = 3; g.players[0].thread = 20; }, ['skrynia', 'nytka', 'kihot']);
    const s1 = must(s0, 0, buy('skrynia'));             // cost 5, 2 steps -> 5, one spider: crosses the bell at 5
    expect(s1.last).toMatchObject({ bells: 1, income: 3, paid: 5, from: 3, to: 5 });
    expect(s1.players[0].thread).toBe(20 - 5 + 3);
  });

  it('a bell is paid when passed or reached, not when you start on it', () => {
    const s0 = game((g) => { g.players[0].pos = 5; g.players[0].thread = 20; }, ['nytka', 'svichka', 'kihot']);
    expect(must(s0, 0, buy('nytka')).last!.bells).toBe(0);
    const s1 = game((g) => { g.players[0].pos = 4; g.players[0].thread = 20; }, ['nytka', 'svichka', 'kihot']);
    expect(must(s1, 0, buy('nytka')).last).toMatchObject({ bells: 1, income: 2 });   // 4 -> 5 lands on the bell
  });

  it('several bells in one move pay once each', () => {
    const s0 = game((g) => { g.players[0].pos = 10; g.players[0].spiders = 2; g.players[1].pos = 25; g.latky = []; });
    const s1 = must(s0, 0, { t: 'pass' });              // 10 -> 26: bells 11, 17, 23
    expect(s1.last).toMatchObject({ bells: 3, income: 3 * (2 + 2), earned: 16 });
    expect(s1.players[0].thread).toBe(s0.players[0].thread + 16 + 12);
  });
});

describe('bonus patches', () => {
  it('are taken by reaching the space and by passing over it; the same seat keeps the turn', () => {
    const reach = must(game((g) => { g.players[0].pos = 6; }, ['nytka', 'svichka', 'kihot']), 0, buy('nytka'));
    expect(reach.players[0].pos).toBe(7);
    expect(reach).toMatchObject({ pending: 1, turn: 0, latky: [15, 22, 30, 36] });
    expect(reach.last!.latky).toBe(1);
    const over = must(game((g) => { g.players[0].pos = 6; }, ['kihot', 'nytka', 'svichka']), 0, buy('kihot'));
    expect(over.players[0].pos).toBe(8);
    expect(over).toMatchObject({ pending: 1, turn: 0 });
    expect(over.players[0].latky).toBe(1);
  });

  it('pending blocks buy and pass (patch_first); a patch sews one cell and hands over the turn', () => {
    const s = must(game((g) => { g.players[0].pos = 6; }, ['nytka', 'svichka', 'kihot']), 0, buy('nytka'));
    expect(err(s, 0, { t: 'pass' })).toBe('patch_first');
    expect(err(s, 0, buy('svichka', 0, 5))).toBe('patch_first');
    expect(err(s, 1, { t: 'patch', x: 0, y: 7 })).toBe('not_your_turn');
    const t = must(s, 0, { t: 'patch', x: 7, y: 7 });
    expect(t.pending).toBe(0);
    expect(t.turn).toBe(1);
    expect(t.players[0].placed.at(-1)).toMatchObject({ piece: 'latka', x: 7, y: 7 });
    expect(t.players[0].rows[7] & (1 << 7)).not.toBe(0);
    expect(t.last).toMatchObject({ kind: 'patch', seat: 0 });
  });

  it('two in one move: both are sewn before anything else', () => {
    const s = must(game((g) => { g.players[0].pos = 14; g.players[1].pos = 22; }), 0, { t: 'pass' });   // 14 -> 23: bonus patches at 15 and 22
    expect(s).toMatchObject({ pending: 2, turn: 0, latky: [7, 30, 36] });
    expect(s.last!.latky).toBe(2);
    const a = must(s, 0, { t: 'patch', x: 0, y: 0 });
    expect(a).toMatchObject({ pending: 1, turn: 0 });
    const b = must(a, 0, { t: 'patch', x: 1, y: 0 });
    expect(b).toMatchObject({ pending: 0, turn: 1 });
  });

  it('go to whoever gets there first, once', () => {
    const t = game((g) => { g.players[0].pos = 3; g.players[1].pos = 8; g.turn = 0; });
    const u = must(t, 0, { t: 'pass' });                // 3 -> 9 passes 7
    expect(u.pending).toBe(1);
    const v = must(must(u, 0, { t: 'patch', x: 0, y: 0 }), 1, { t: 'pass' });
    expect(v.latky).not.toContain(7);
    expect(v.pending).toBe(0);
  });

  it('none for a full quilt: the patch is consumed but nothing is pending', () => {
    const t = must(game((g) => { g.players[0].pos = 6; g.players[1].pos = 9; g.players[0].rows = new Array<number>(8).fill(FULL); }), 0, { t: 'pass' });   // 6 -> 10
    expect(t.pending).toBe(0);
    expect(t.latky).not.toContain(7);
    expect(t.players[0].latky).toBe(0);
    expect(t.last!.latky).toBe(0);
    expect(t.turn).toBe(1);
  });

  it('are limited by the free cells', () => {
    const rows = new Array<number>(8).fill(FULL);
    rows[7] = FULL & ~(1 << 7);                         // one hole
    const s = must(game((g) => { g.players[0].pos = 14; g.players[1].pos = 22; g.players[0].rows = rows; }), 0, { t: 'pass' });   // two bonus patches, room for one
    expect(s.pending).toBe(1);
    expect(s.last!.latky).toBe(1);
    expect(err(s, 0, { t: 'patch', x: 0, y: 0 })).toBe('no_fit');
    expect(err(s, 0, { t: 'patch', x: 8, y: 0 })).toBe('no_fit');
    expect(err(s, 0, { t: 'patch', x: 7, y: 7 })).toBe('ok');
  });
});

describe('the cat', () => {
  const almost = (): number[] => [0, 1, 2, 3, 4, 5].map((y): number => (y < 5 ? 0b111111 : 0b001111)).concat([0, 0]);   // a 6x6 block minus (4,5) and (5,5)

  it('goes to the first 6x6 only and never moves', () => {
    const s0 = game((g) => { g.players[0].rows = almost(); g.players[1].rows = almost(); g.players[0].thread = 20; g.players[1].thread = 20; }, ['nytka', 'svichka', 'kihot']);
    const s1 = must(s0, 0, buy('nytka', 4, 5));
    expect(s1.cat).toBe(0);
    expect(s1.last!.cat).toBe(true);
    expect(scoreOf(CONTENT, s1, 0).cat).toBe(RULES.catBonus);
    expect(scoreOf(CONTENT, s1, 1).cat).toBe(0);
    const s2 = must(s1, 1, buy('svichka', 4, 5));       // seat 1 also completes a square, too late
    expect(s2.cat).toBe(0);
    expect(s2.last!.cat).toBe(false);
  });

  it('is not given for 5x5 or for a bigger block with a hole; a bonus patch can win it', () => {
    const five = [0, 1, 2, 3, 4].map(() => 0b11111).concat([0, 0, 0]);
    expect(game((g) => { g.players[0].rows = five; }).cat).toBeNull();
    const s = game((g) => { g.players[0].rows = [0, 1, 2, 3, 4, 5].map((y): number => (y < 5 ? 0b111111 : 0b011111)).concat([0, 0]); g.pending = 1; });
    const t = must(s, 0, { t: 'patch', x: 5, y: 5 });
    expect(t.cat).toBe(0);
    expect(t.last!.cat).toBe(true);
  });
});

describe('errors, in the stated order', () => {
  const s = game(undefined, ['nytka', 'svichka', 'kihot']);

  it('phase first, then the turn', () => {
    expect(err(s, 0, { t: 'again', on: true })).toBe('bad_phase');
    const done = game((g) => { g.phase = 'done'; });
    for (const i of [{ t: 'pass' }, { t: 'patch', x: 0, y: 0 }, buy('nytka')] as Intent[]) expect(err(done, 1, i)).toBe('bad_phase');
    expect(err(s, 1, { t: 'pass' })).toBe('not_your_turn');
    expect(err(s, 1, buy('nonsense'))).toBe('not_your_turn');
    expect(err(s, 1, { t: 'patch', x: 0, y: 0 })).toBe('not_your_turn');
  });

  it('buy: patch_first, not_for_sale, no_thread, no_fit', () => {
    const pend = game((g) => { g.pending = 1; });
    expect(err(pend, 0, buy('nonsense'))).toBe('patch_first');
    expect(err(s, 0, buy('nonsense'))).toBe('not_for_sale');
    const far = s.circle[3];
    expect(err(s, 0, buy(far))).toBe('not_for_sale');
    const poor = game((g) => { g.players[0].thread = 0; }, ['skrynia', 'nytka', 'kihot']);
    expect(err(poor, 0, buy('skrynia', 7, 7))).toBe('no_thread');      // unaffordable and out of the quilt: no_thread comes first
    expect(err(s, 0, buy('nytka', 7, 0))).toBe('no_fit');
    expect(err(s, 0, buy('nytka', -1, 0))).toBe('no_fit');
    expect(err(s, 0, buy('nytka', 0.5, 0))).toBe('no_fit');
    expect(err(s, 0, buy('nytka', 0, 0, 4 as 0))).toBe('no_fit');
    expect(err(s, 0, { ...buy('nytka'), flip: 'yes' } as unknown as Intent)).toBe('no_fit');
    expect(err(s, 0, buy('nytka', 6, 7))).toBe('ok');
    const covered = game((g) => { g.players[0].rows[0] = 1; }, ['nytka', 'svichka', 'kihot']);
    expect(err(covered, 0, buy('nytka', 0, 0))).toBe('no_fit');
    expect(err(covered, 0, buy('nytka', 1, 0))).toBe('ok');
  });

  it('patch: no_patch, then no_fit', () => {
    expect(err(s, 0, { t: 'patch', x: 0, y: 0 })).toBe('no_patch');
    const pend = game((g) => { g.pending = 1; g.players[0].rows[2] = 1; });
    expect(err(pend, 0, { t: 'patch', x: 0, y: 2 })).toBe('no_fit');
    expect(err(pend, 0, { t: 'patch', x: 0, y: 8 })).toBe('no_fit');
    expect(err(pend, 0, { t: 'patch', x: 1, y: 2 })).toBe('ok');
  });

  it('a rejected intent leaves the state untouched', () => {
    const frozen = JSON.stringify(s);
    for (const i of [buy('nonsense'), { t: 'patch', x: 0, y: 0 }, { t: 'again', on: true }] as Intent[]) applyIntent(CONTENT, s, 0, i, 5);
    expect(JSON.stringify(s)).toBe(frozen);
  });
});

describe('the end and the score', () => {
  it('the game ends only when both are on the last space and no bonus patch is pending', () => {
    const s0 = game((g) => { g.players[0].pos = 39; g.players[1].pos = 40; g.latky = [40]; g.turn = 0; });
    const s1 = must(s0, 0, { t: 'pass' });              // 39 -> 40, takes the bonus patch there
    expect(s1.players[0].pos).toBe(40);
    expect(s1.pending).toBe(1);
    expect(s1.phase).toBe('play');
    expect(s1.finishedAt).toBeNull();
    const s2 = must(s1, 0, { t: 'patch', x: 0, y: 0 });
    expect(s2.phase).toBe('done');
    expect(s2.finishedAt).toBe(1000);
    const alone = must(game((g) => { g.players[0].pos = 30; g.players[1].pos = 38; g.latky = []; }), 0, { t: 'pass' });   // 30 -> 39
    expect(alone.phase).toBe('play');
    expect(alone.turn).toBe(1);
  });

  it('score is thread + cat - 2 per hole; equal totals go to the second mover; titles by total', () => {
    const s = game((g) => {
      g.phase = 'done'; g.first = 0;
      g.players[0].rows = new Array<number>(8).fill(FULL); g.players[1].rows = new Array<number>(8).fill(FULL);
      g.players[0].thread = 10; g.players[1].thread = 10;
    });
    expect(scoreOf(CONTENT, s, 0)).toMatchObject({ holes: 0, holePenalty: 0, cat: 0, total: 10 });
    let r = resultOf(CONTENT, s);
    expect(r).toMatchObject({ winner: 1, decidedBy: 'tie' });          // the second mover
    r = resultOf(CONTENT, { ...s, first: 1 });
    expect(r.winner).toBe(0);
    const t = { ...s, players: [{ ...s.players[0], rows: [FULL - 1, ...s.players[0].rows.slice(1)] }, s.players[1]] as GameState['players'], cat: 0 as Seat };
    expect(scoreOf(CONTENT, t, 0)).toMatchObject({ holes: 1, holePenalty: 2, cat: 6, total: 10 + 6 - 2 });
    expect(resultOf(CONTENT, t)).toMatchObject({ winner: 0, decidedBy: 'score' });
    const u = { ...s, players: [{ ...s.players[0], thread: -3 }, { ...s.players[1], thread: 35 }] as GameState['players'] };
    const ru = resultOf(CONTENT, u);
    expect(ru.winner).toBe(1);
    expect(ru.titles[0]).toBe(0);
    expect(ru.titles[1]).toBe(4);
    expect(resultOf(CONTENT, { ...s, startedAt: 0, finishedAt: 7 * 60000 }).minutes).toBe(7);
  });
});

describe('rematch', () => {
  const done = (): GameState => {
    let s = newGame(CONTENT, 11, { first: 0 });
    while (s.phase === 'play') s = must(s, s.turn, chooseIntent(CONTENT, s, s.turn, 'greedy'));
    return s;
  };

  it('needs both votes, a vote can be withdrawn, the loser moves first in a new game', () => {
    const s = done();
    const loser: Seat = resultOf(CONTENT, s).winner === 0 ? 1 : 0;
    const a = must(s, 0, { t: 'again', on: true });
    expect(a.phase).toBe('done');
    expect(a.again).toEqual([true, false]);
    const b = must(a, 0, { t: 'again', on: false });
    expect(b.again).toEqual([false, false]);
    expect(must(a, 0, { t: 'again', on: true }).again).toEqual([true, false]);   // a vote twice is the same vote
    const c = must(a, 1, { t: 'again', on: true });
    expect(c.phase).toBe('play');
    expect(c).toMatchObject({ game: 1, first: loser, turn: loser, pending: 0, cat: null, last: null, seq: 0, again: [false, false] });
    expect(c.circle).not.toEqual(s.circle);
    expect(c.circle).toHaveLength(PIECES.length);
    expect(c.players[0]).toMatchObject({ pos: 0, placed: [], spiders: 0 });
    expect(c.latky).toEqual([...RULES.latky]);
    expect(c.startedAt).toBe(1000);
    expect(c.players[1 - loser].thread).toBe(RULES.startThread + RULES.secondSeatThread);
  });

  it('is deterministic from the old state and changes with the game number', () => {
    const s = done();
    const re = (st: GameState): GameState => must(must(st, 0, { t: 'again', on: true }), 1, { t: 'again', on: true });
    expect(re(s).circle).toEqual(re(s).circle);
    expect(re({ ...s, game: 1 }).circle).not.toEqual(re(s).circle);
  });
});

describe('purity and the view', () => {
  it('applyIntent never mutates its input, accepted or rejected, along whole games', () => {
    for (const seed of [21, 22]) {
      let s = newGame(CONTENT, seed);
      while (s.phase === 'play') {
        const frozen = JSON.stringify(s);
        const bad = applyIntent(CONTENT, s, s.turn === 0 ? 1 : 0, { t: 'pass' }, 0);
        expect(bad.ok).toBe(false);
        const i = chooseIntent(CONTENT, s, s.turn, 'greedy');
        const next = must(s, s.turn, i);
        expect(JSON.stringify(s)).toBe(frozen);
        expect(next).not.toBe(s);
        expect(next.seq).toBe(s.seq + 1);
        expect(next.players[0].rows).not.toBe(s.players[0].rows);
        s = next;
      }
      const frozen = JSON.stringify(s);
      must(s, 0, { t: 'again', on: true });
      expect(JSON.stringify(s)).toBe(frozen);
    }
  });

  it('offersOf lists the three patches for sale with affordability and fit', () => {
    const s = game((g) => { g.players[0].thread = 3; }, ['skrynia', 'nytka', 'kihot']);
    expect(offersOf(CONTENT, s)).toEqual([
      { piece: 'skrynia', affordable: false, fits: true },
      { piece: 'nytka', affordable: true, fits: true },
      { piece: 'kihot', affordable: true, fits: true },
    ]);
    const full = game((g) => { g.players[0].rows = new Array<number>(8).fill(FULL); }, ['skrynia', 'nytka', 'kihot']);
    expect(offersOf(CONTENT, full).every((o) => !o.fits)).toBe(true);
  });
});
