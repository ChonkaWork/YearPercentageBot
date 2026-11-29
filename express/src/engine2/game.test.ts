import { describe, expect, it } from 'vitest';
import { ROUNDS2, ROUTE_FACES, SPECIAL_DIE_FACES } from '../shared/constants2';
import type { Seat } from '../shared/types';
import type { Action2, Dice2, Game2State, Intent2, Player2, SpecialKind } from '../shared/types2';
import { applyIntent2, newGame2, redactFor2, rollRound2 } from './game';
import { fixedLayout } from './layout';
import { hasLegalAction2, legalActions2, legalSpecials2, specialsLeft } from './legal';
import { decodeGame2, encodeGame2 } from './serialize';
import { deepFreeze, gameWith, piecesOf, randomRound2, ringPieces } from './testkit';

const L = fixedLayout();

function ok(g: Game2State, seat: Seat, i: Intent2): Game2State {
  const r = applyIntent2(g, seat, i);
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r.state;
}
const err = (g: Game2State, seat: Seat, i: Intent2): string => {
  const r = applyIntent2(g, seat, i);
  return r.ok ? 'ok' : r.error;
};
const act = (a: Action2): Intent2 => ({ t: 'act', action: a });
const start = (dice?: Partial<Dice2>): Game2State => {
  const g = newGame2({ seed: 5, layout: L });
  return { ...g, dice: { ...g.dice, ...dice } };
};
/** Plays every legal intent of `randomRound2` for one seat. */
function playRandom(g: Game2State, seat: Seat): Game2State {
  let s = g;
  for (const i of randomRound2(s, seat)) s = ok(s, seat, i);
  return s;
}
const player = (g: Game2State, seat: Seat, patch: Partial<Player2>): Game2State => {
  const players: [Player2, Player2] = [...g.players];
  players[seat] = { ...players[seat], ...patch };
  return { ...g, players };
};
const g0 = (): Game2State => start({ routes: ['railS', 'roadS', 'railC'] });
const firstDie = (g: Game2State, seat: Seat, die: 0 | 1 | 2 | 3): Action2 => legalActions2(g, seat, die)[0];

describe('rollRound2 and newGame2', () => {
  it('is stateless and deterministic', () => {
    expect(rollRound2(9, 3)).toEqual(rollRound2(9, 3));
    expect(rollRound2(9, 3)).not.toEqual(rollRound2(10, 3));
  });
  it('rolls three identical route dice with one of each face, and a special die of three kinds', () => {
    expect([...ROUTE_FACES].sort()).toEqual(['railC', 'railS', 'railT', 'roadC', 'roadS', 'roadT']);
    const n = 30000;
    const route: Record<string, number> = {};
    const special: Record<string, number> = {};
    for (let r = 0; r < n; r++) {
      const d = rollRound2(r, 1 + (r % 7));
      expect(d.routes).toHaveLength(3);
      for (const k of d.routes) route[k] = (route[k] ?? 0) + 1;
      special[d.special] = (special[d.special] ?? 0) + 1;
    }
    for (const k of ROUTE_FACES) expect(route[k] / (3 * n)).toBeCloseTo(1 / 6, 1);
    expect(Object.keys(special).sort()).toEqual(['stC', 'stS', 'via']);
    // the face counts of the special die are assumed (two of each kind): equal odds
    expect(SPECIAL_DIE_FACES).toEqual({ via: 2, stS: 2, stC: 2 });
    for (const k of ['stS', 'stC', 'via']) expect(special[k] / n).toBeCloseTo(1 / 3, 1);
  });
  it('rolls the same dice for both players of a round', () => {
    const g = newGame2({ seed: 12 });
    expect(g.dice).toEqual(rollRound2(12, 1));
  });
  it('starts in round 1 with empty boards and the fixed layout', () => {
    const g = newGame2({ seed: 12 });
    expect(g).toMatchObject({ v: 2, rules: 'night', seed: 12, round: 1, phase: 'place', final: null, winner: null });
    expect(g.layout).toEqual(fixedLayout());
    for (const p of g.players) expect(p).toEqual({ pieces: [], pending: [], pendingCount: 0, done: false, specialsUsed: [], skipped: 0, ready: false });
    expect(newGame2({ seed: 12 })).toEqual(g);
    expect(newGame2({ seed: 13 }).layout).toEqual(g.layout);
  });
});

describe('act with a die', () => {
  it('stores the piece in canonical orientation with the round and records the action', () => {
    const g = start({ routes: ['railS', 'roadS', 'railC'] });
    const s = ok(g, 0, act({ t: 'die', die: 0, kind: 'railS', cell: 35, rot: 3, flip: true }));   // rot 3 + flip equals rot 1 for a straight
    expect(s.players[0].pieces).toEqual([{ cell: 35, kind: 'railS', rot: 1, flip: false, round: 1 }]);
    expect(s.players[0].pending).toHaveLength(1);
    expect(s.players[0].pendingCount).toBe(1);
    expect(s.players[1].pieces).toEqual([]);
  });
  it('rejects a die twice with die_used', () => {
    const g = start({ routes: ['railS', 'roadS', 'railC'] });
    const s = ok(g, 0, act({ t: 'die', die: 0, kind: 'railS', cell: 35, rot: 1, flip: false }));
    expect(err(s, 0, act({ t: 'die', die: 0, kind: 'railS', cell: 36, rot: 1, flip: false }))).toBe('die_used');
  });
  it('rejects a kind the die does not offer with bad_kind', () => {
    const g = start({ routes: ['railS', 'roadS', 'railC'], special: 'stS' });
    expect(err(g, 0, act({ t: 'die', die: 0, kind: 'railC', cell: 35, rot: 1, flip: false }))).toBe('bad_kind');
    expect(err(g, 0, act({ t: 'die', die: 3, kind: 'via', cell: 35, rot: 1, flip: false }))).toBe('bad_kind');
    expect(err(g, 0, act({ t: 'die', die: 2, kind: 'railS', cell: 35, rot: 1, flip: false }))).toBe('bad_kind');
    expect(err(g, 0, act({ t: 'die', die: 0, kind: 'roadFork' as never, cell: 35, rot: 1, flip: false }))).toBe('bad_kind');
  });
  it('draws each die only as its own face', () => {
    const g = start({ routes: ['railS', 'roadC', 'railT'], special: 'stC' });
    expect(err(g, 0, act({ t: 'die', die: 1, kind: 'roadC', cell: 1, rot: 3, flip: false }))).toBe('ok');
    expect(err(g, 0, act({ t: 'die', die: 3, kind: 'stC', cell: 35, rot: 3, flip: false }))).toBe('ok');
  });
  it('reports the placing errors', () => {
    const g = start({ routes: ['railS', 'roadS', 'railC'] });
    expect(err(g, 0, act({ t: 'die', die: 0, kind: 'railS', cell: 24, rot: 0, flip: false }))).toBe('no_link');
    expect(err(g, 0, act({ t: 'die', die: 0, kind: 'railS', cell: 1, rot: 0, flip: false }))).toBe('no_link');   // a rail piece at a road exit
    const s = ok(g, 0, act({ t: 'die', die: 0, kind: 'railS', cell: 35, rot: 1, flip: false }));
    expect(err(s, 0, act({ t: 'die', die: 1, kind: 'roadS', cell: 35, rot: 1, flip: false }))).toBe('occupied');
  });
  it('lets a route sit next to a route or an exit of the other type when it is joined through another end', () => {
    let s = ok(g0(), 0, act({ t: 'die', die: 0, kind: 'railS', cell: 35, rot: 1, flip: false }));
    // railS on 36 joins 35; its sides touch nothing else. A road piece beside it is allowed when it joins a road exit elsewhere
    s = ok(s, 0, act({ t: 'die', die: 1, kind: 'roadS', cell: 21, rot: 1, flip: false }));
    expect(s.players[0].pieces).toHaveLength(2);
  });
  it('rejects malformed intents with bad_intent and never throws', () => {
    const g = start();
    const bad: unknown[] = [null, undefined, 5, {}, { t: 'nope' }, { t: 'act' }, { t: 'act', action: null },
      { t: 'act', action: { t: 'die', die: 9, kind: 'railS', cell: 35, rot: 1, flip: false } },
      { t: 'act', action: { t: 'die', die: 0, kind: 'railS', cell: 99, rot: 1, flip: false } },
      { t: 'act', action: { t: 'die', die: 0, kind: 'railS', cell: 1.5, rot: 1, flip: false } },
      { t: 'act', action: { t: 'die', die: 0, kind: 'railS', cell: 35, rot: 7, flip: false } },
      { t: 'act', action: { t: 'die', die: 0, kind: 'railS', cell: 35, rot: 1, flip: 'no' } },
      { t: 'act', action: { t: 'die', die: 0, kind: 'zzz', cell: 35, rot: 1, flip: false } },
      { t: 'act', action: { t: 'huh', kind: 'railS', cell: 35, rot: 1, flip: false } }];
    for (const b of bad) expect(err(g, 0, b as Intent2)).toBe('bad_intent');
    expect(applyIntent2(g, 2 as Seat, { t: 'done' })).toEqual({ ok: false, error: 'bad_intent' });
  });
  it('never mutates its input', () => {
    const g = deepFreeze(start({ routes: ['railS', 'roadS', 'railC'] }));
    expect(() => applyIntent2(g, 0, act({ t: 'die', die: 0, kind: 'railS', cell: 35, rot: 1, flip: false }))).not.toThrow();
    expect(() => applyIntent2(g, 0, { t: 'done' })).not.toThrow();
    expect(() => applyIntent2(g, 0, { t: 'undo' })).not.toThrow();
  });
});

describe('specials', () => {
  const kx = (g: Game2State, kind: SpecialKind = 'roadFork'): Action2 => {
    const a = legalSpecials2(g, 0).find((x) => x.t === 'special' && x.kind === kind);
    if (!a) throw new Error('no legal special');
    return a;
  };
  it('allows one per round (special_round)', () => {
    const g = start();
    const s = ok(g, 0, act(kx(g)));
    expect(s.players[0].specialsUsed).toEqual(['roadFork']);
    const other = legalSpecials2(g, 0).find((x) => x.t === 'special' && x.kind === 'railFork');
    expect(other).toBeDefined();
    expect(err(s, 0, act(other as Action2))).toBe('special_round');
  });
  it('allows three per game (special_limit) and each kind once (special_used)', () => {
    const g = start();
    const three = player(g, 0, { specialsUsed: ['roadFork', 'railFork', 'roadCross'] });
    expect(err(three, 0, act({ t: 'special', kind: 'stCorner', cell: 35, rot: 0, flip: false }))).toBe('special_limit');
    expect(err(three, 0, act({ t: 'special', kind: 'roadFork', cell: 35, rot: 0, flip: false }))).toBe('special_limit');
    const two = player(g, 0, { specialsUsed: ['roadFork', 'railFork'] });
    expect(err(two, 0, act({ t: 'special', kind: 'roadFork', cell: 35, rot: 0, flip: false }))).toBe('special_used');
    expect(err(two, 0, act(kx(player(two, 0, {}), 'railCross')))).toBe('ok');
  });
  it('can be used in any round, also the first and the last', () => {
    for (const round of [1, 4, 7]) {
      const g: Game2State = { ...start(), round };
      expect(err(g, 0, act(kx(g)))).toBe('ok');
    }
  });
  it('rejects a die kind in a special action with bad_kind', () => {
    expect(err(start(), 0, act({ t: 'special', kind: 'railS' as never, cell: 35, rot: 1, flip: false }))).toBe('bad_kind');
  });
  it('restores the allowance on undo', () => {
    const g = start();
    const s = ok(g, 0, act(kx(g)));
    const u = ok(s, 0, { t: 'undo' });
    expect(u.players[0].specialsUsed).toEqual([]);
    expect(u.players[0].pieces).toEqual([]);
    expect(specialsLeft(u.players[0])).toEqual({ kinds: ['roadFork', 'railFork', 'roadCross', 'railCross', 'stCorner', 'stThrough'], thisRound: true });
    expect(err(u, 0, act(kx(g, 'railFork')))).toBe('ok');
  });
  it('is never required by done', () => {
    let g = start();
    for (const seat of [0, 1] as const) {
      for (const die of [0, 1, 2, 3] as const) {
        const a = legalActions2(g, seat, die)[0];
        if (a) g = ok(g, seat, act(a));
      }
      g = ok(g, seat, { t: 'done' });
    }
    expect(g.round).toBe(2);
    expect(g.players[0].specialsUsed).toEqual([]);
  });
  it('shows a special on the board with its round, on top of the four dice', () => {
    let g = start();
    for (const die of [0, 1, 2, 3] as const) { const a = legalActions2(g, 0, die)[0]; if (a) g = ok(g, 0, act(a)); }
    g = ok(g, 0, act(kx(g)));
    expect(g.players[0].pieces.length).toBeGreaterThanOrEqual(2);
    expect(g.players[0].pieces.at(-1)).toMatchObject({ kind: 'roadFork', round: 1 });
  });
});

describe('undo, reset and done', () => {
  const place3 = (): Game2State => {
    let g = start({ routes: ['railS', 'roadS', 'railC'], special: 'stS' });
    g = ok(g, 0, act({ t: 'die', die: 0, kind: 'railS', cell: 35, rot: 1, flip: false }));
    g = ok(g, 0, act({ t: 'die', die: 1, kind: 'roadS', cell: 1, rot: 0, flip: false }));
    const sp = legalSpecials2(g, 0).find((x) => x.t === 'special');
    return ok(g, 0, act(sp as Action2));
  };
  it('undoes in stack order across dice and special', () => {
    const g = place3();
    expect(g.players[0].pending.map((a) => (a.t === 'die' ? `die${a.die}` : 'special'))).toEqual(['die0', 'die1', 'special']);
    const u1 = ok(g, 0, { t: 'undo' });
    expect(u1.players[0].pending).toHaveLength(2);
    expect(u1.players[0].pendingCount).toBe(2);
    expect(u1.players[0].specialsUsed).toEqual([]);
    expect(u1.players[0].pieces.map((p) => p.cell).sort((a, b) => a - b)).toEqual([1, 35]);
    const u2 = ok(u1, 0, { t: 'undo' });
    expect(u2.players[0].pieces.map((p) => p.cell)).toEqual([35]);
    // the die is free again
    expect(err(u2, 0, act({ t: 'die', die: 1, kind: 'roadS', cell: 1, rot: 0, flip: false }))).toBe('ok');
  });
  it('resets everything of the round', () => {
    const g = place3();
    const r = ok(g, 0, { t: 'reset' });
    expect(r.players[0]).toEqual(start().players[0]);
    expect(err(r, 0, { t: 'undo' })).toBe('nothing_to_undo');
    expect(err(r, 0, { t: 'reset' })).toBe('nothing_to_undo');
  });
  it('keeps pieces of earlier rounds on undo', () => {
    let g = start();
    for (const seat of [0, 1] as const) g = playRandom(g, seat);
    expect(g.round).toBe(2);
    const before = g.players[0].pieces.length;
    const a = legalActions2(g, 0, 0)[0];
    const s = ok(g, 0, act(a));
    expect(ok(s, 0, { t: 'undo' }).players[0].pieces).toHaveLength(before);
    expect(ok(s, 0, { t: 'reset' }).players[0].pieces).toHaveLength(before);
  });
  it('requires every die with a legal action (must_place)', () => {
    const g = start();
    expect(err(g, 0, { t: 'done' })).toBe('must_place');
    let s = ok(g, 0, act(firstDie(g, 0, 0)));
    expect(err(s, 0, { t: 'done' })).toBe('must_place');
    for (const die of [1, 2, 3] as const) {
      const a = legalActions2(s, 0, die)[0];
      if (a) s = ok(s, 0, act(a));
    }
    expect(err(s, 0, { t: 'done' })).toBe('ok');
  });
  it('skips a die with no legal action without penalty', () => {
    // every cell but 24 is filled and no neighbour of 24 faces it: nothing can ever be placed
    const specs: Parameters<typeof piecesOf>[0] = [];
    for (let c = 0; c < 49; c++) if (c !== 24) specs.push(['railS', c, c === 17 || c === 31 ? 1 : 0]);
    const g = gameWith([piecesOf(specs), []]);
    for (const d of [0, 1, 2, 3] as const) expect(hasLegalAction2(g, 0, d)).toBe(false);
    const s = ok(g, 0, { t: 'done' });
    expect(s.players[0].done).toBe(true);
    expect(s.players[0].skipped).toBe(4);
    expect(s.players[0].pieces).toHaveLength(48);
  });
  it('rejects every further intent after done with already_done', () => {
    let g = start();
    for (const die of [0, 1, 2, 3] as const) {
      const a = legalActions2(g, 0, die)[0];
      if (a) g = ok(g, 0, act(a));
    }
    g = ok(g, 0, { t: 'done' });
    for (const i of [{ t: 'done' }, { t: 'undo' }, { t: 'reset' }, act({ t: 'die', die: 0, kind: 'railS', cell: 35, rot: 1, flip: false })] as Intent2[]) {
      expect(err(g, 0, i)).toBe('already_done');
    }
    expect(err(g, 1, { t: 'undo' })).toBe('nothing_to_undo');
  });
  it('ends the round when both are done: fresh dice, cleared pending', () => {
    const g0 = gameWith([[], []]);
    let g = playRandom(g0, 0);
    expect(g.round).toBe(1);
    expect(g.players[0].done).toBe(true);
    g = playRandom(g, 1);
    expect(g.round).toBe(2);
    expect(g.dice).toEqual(rollRound2(g0.seed, 2));
    expect(g.players.map((p) => [p.done, p.pending.length, p.pendingCount])).toEqual([[false, 0, 0], [false, 0, 0]]);
  });
});

describe('phases and the sealed envelope', () => {
  function playAll(seed: number): Game2State {
    let g = newGame2({ seed });
    for (let r = 1; r <= ROUNDS2; r++) {
      expect(g.round).toBe(r);
      g = playRandom(g, 0);
      g = playRandom(g, 1);
    }
    return g;
  }
  it('leads round 7 to sealed with no final', () => {
    const g = playAll(21);
    expect(g.phase).toBe('sealed');
    expect(g.round).toBe(7);
    expect(g.final).toBeNull();
    expect(g.winner).toBeNull();
    expect(g.players.map((p) => p.pending.length + (p.done ? 1 : 0))).toEqual([0, 0]);
  });
  it('does nothing else when one player is ready', () => {
    const g = playAll(21);
    const s = ok(g, 0, { t: 'ready' });
    expect(s.phase).toBe('sealed');
    expect(s.final).toBeNull();
    expect(s.players[0].ready).toBe(true);
    expect(s.players[1].ready).toBe(false);
    expect({ ...s, players: [{ ...s.players[0], ready: false }, s.players[1]] }).toEqual(g);
    expect(ok(s, 0, { t: 'ready' })).toEqual(s);   // idempotent
  });
  it('turns over with final and winner when both are ready', () => {
    const g = playAll(21);
    const s = ok(ok(g, 1, { t: 'ready' }), 0, { t: 'ready' });
    expect(s.phase).toBe('over');
    expect(s.final).not.toBeNull();
    expect(s.winner).not.toBeNull();
    expect(s.final?.[0].total).toBeTypeOf('number');
    expect(s.round).toBe(7);
  });
  it('rejects ready outside sealed with wrong_phase', () => {
    expect(err(start(), 0, { t: 'ready' })).toBe('wrong_phase');
    const over = ok(ok(playAll(22), 0, { t: 'ready' }), 1, { t: 'ready' });
    expect(err(over, 0, { t: 'ready' })).toBe('wrong_phase');
  });
  it('rejects placing intents in sealed and over with wrong_phase', () => {
    const sealed = playAll(23);
    const over = ok(ok(sealed, 0, { t: 'ready' }), 1, { t: 'ready' });
    for (const g of [sealed, over]) {
      for (const i of [{ t: 'done' }, { t: 'undo' }, { t: 'reset' }, act({ t: 'die', die: 0, kind: 'railS', cell: 35, rot: 1, flip: false })] as Intent2[]) {
        expect(err(g, 0, i)).toBe('wrong_phase');
      }
    }
  });
});

describe('redactFor2', () => {
  it('hides the other seat\'s pieces and specials of the current round only', () => {
    let g = start();
    g = playRandom(g, 0); g = playRandom(g, 1);
    expect(g.round).toBe(2);
    g = ok(g, 1, act(firstDie(g, 1, 0)));
    const sp = legalSpecials2(g, 1)[0];
    g = ok(g, 1, act(sp));
    const old = g.players[1].pieces.filter((p) => p.round === 1);
    const r = redactFor2(g, 0);
    expect(r.players[1].pieces).toEqual(old);
    expect(r.players[1].pending).toEqual([]);
    expect(r.players[1].pendingCount).toBe(2);
    expect(r.players[1].done).toBe(false);
    expect(r.players[1].specialsUsed).toEqual(g.players[1].specialsUsed.filter((k) => k !== sp.kind));
    expect(r.players[0]).toEqual(g.players[0]);
    // own view: nothing hidden
    expect(redactFor2(g, 1)).toEqual(g);
  });
  it('does not mutate and hides nothing in sealed and over', () => {
    let g = start();
    g = ok(g, 0, act(firstDie(g, 0, 0)));
    const frozen = deepFreeze(structuredClone(g));
    expect(() => redactFor2(frozen, 1)).not.toThrow();
    expect(redactFor2(frozen, 1).players[0].pieces).toEqual([]);
    expect(frozen.players[0].pieces).toHaveLength(1);
    let s = newGame2({ seed: 4 });
    for (let r = 1; r <= ROUNDS2; r++) s = playRandom(playRandom(s, 0), 1);
    expect(redactFor2(s, 0)).toBe(s);
    const over = ok(ok(s, 0, { t: 'ready' }), 1, { t: 'ready' });
    expect(redactFor2(over, 1)).toBe(over);
  });
});

describe('full random games', () => {
  it('play to the end without errors; every state survives encode and decode (also redacted)', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let g: Game2State = newGame2({ seed });
      for (let r = 1; r <= ROUNDS2; r++) {
        for (const seat of [0, 1] as const) {
          for (const i of randomRound2(g, seat)) {
            const frozen = deepFreeze(structuredClone(g));
            const res = applyIntent2(frozen, seat, i);
            expect(res.ok).toBe(true);
            if (!res.ok) return;
            g = res.state;
            expect(decodeGame2(encodeGame2(g))).toEqual(g);
            expect(decodeGame2(encodeGame2(redactFor2(g, 0)))).not.toBeNull();
            expect(decodeGame2(encodeGame2(redactFor2(g, 1)))).not.toBeNull();
          }
        }
      }
      expect(g.phase).toBe('sealed');
      expect(g.players.every((p) => p.pieces.length <= 31)).toBe(true);
      g = ok(ok(g, 0, { t: 'ready' }), 1, { t: 'ready' });
      expect(g.phase).toBe('over');
      expect(decodeGame2(encodeGame2(g))).toEqual(g);
      expect(g.final?.[0].total).toBe(finalTotal(g, 0));
    }
  });
  it('is reproducible', () => {
    const run = (): Game2State => {
      let g = newGame2({ seed: 77 });
      for (let r = 1; r <= ROUNDS2; r++) g = playRandom(playRandom(g, 0), 1);
      return g;
    };
    expect(run()).toEqual(run());
  });
  it('randomRound2 is empty for a done player and in over; ready in sealed', () => {
    let g = newGame2({ seed: 5 });
    g = playRandom(g, 0);
    expect(randomRound2(g, 0)).toEqual([]);
    for (let r = 1; r <= ROUNDS2; r++) { if (r > 1) g = playRandom(g, 0); g = playRandom(g, 1); }
    expect(randomRound2(g, 0)).toEqual([{ t: 'ready' }]);
    g = ok(g, 0, { t: 'ready' });
    expect(randomRound2(g, 0)).toEqual([]);
    g = ok(g, 1, { t: 'ready' });
    expect(randomRound2(g, 1)).toEqual([]);
  });
});

function finalTotal(g: Game2State, seat: Seat): number {
  const f = g.final?.[seat];
  if (!f) return NaN;
  return f.netPoints + f.rail.points + f.road.points + f.centre.points - f.errors.length;
}

describe('a ring board for the whole engine', () => {
  it('scores the full ring in a finished game', () => {
    const g0 = gameWith([ringPieces(), []]);
    let g: Game2State = { ...g0, round: 7 };
    g = playRandom(playRandom(g, 0), 1);
    expect(g.phase).toBe('sealed');
    g = ok(ok(g, 0, { t: 'ready' }), 1, { t: 'ready' });
    expect(g.final?.[0].networks[0].exits).toHaveLength(12);
  });
});
