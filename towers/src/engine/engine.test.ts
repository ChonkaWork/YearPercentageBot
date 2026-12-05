// Reference tests for the rules (docs/PLAN.md 2, 3, 6). WS1 extends this file; do not delete cases.
import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot.ts';
import { POWERS, RULES } from '../content/powers.ts';
import type { GameState, PowerId, Seat, Step } from '../shared/types.ts';
import { decodeTurn, encodeTurn, genTurns, isWin, makePos, play, POWER_IDS, RULE_PARAMS, stepsOf, undo, usesCharm } from './core.ts';
import { afterSteps, applyIntent, legalTurns, mulberry32, newGame, posOf, turnOptions, viewFor } from './engine.ts';

const cell = (x: number, y: number): number => x + 5 * y;

/** A play-phase state with the given witches, towers and charms; seat 0 to move. */
function setup(o: { w0?: [number, number]; w1?: [number, number]; levels?: Record<number, number>; powers?: [PowerId | null, PowerId | null]; turn?: Seat } = {}): GameState {
  const s = newGame(1, { first: 0 });
  s.phase = 'play';
  s.witches = [o.w0 ?? [cell(0, 0), cell(4, 0)], o.w1 ?? [cell(0, 4), cell(4, 4)]];
  for (const [c, l] of Object.entries(o.levels ?? {})) s.board[Number(c)] = l;
  s.powers = o.powers ?? [null, null];
  s.charges = [s.powers[0] ? RULE_PARAMS.uses[s.powers[0]] : 0, s.powers[1] ? RULE_PARAMS.uses[s.powers[1]] : 0];
  s.turn = o.turn ?? 0;
  return s;
}
const turn = (...steps: Step[]) => ({ t: 'turn' as const, steps });
const mv = (w: 0 | 1, c: number): Step => ({ k: 'move', w, c });
const bd = (w: 0 | 1, c: number): Step => ({ k: 'build', w, c });
const has = (s: GameState, steps: Step[]): boolean => legalTurns(s).some((t) => stepsOf(t) === encodeTurn(steps));

describe('setup', () => {
  it('places alternately, the first player first, then the first player moves', () => {
    let s = newGame(7, { first: 1 });
    expect(s.phase).toBe('setup');
    const order: Seat[] = [];
    for (const c of [6, 8, 16, 18]) {
      order.push(s.turn);
      const r = applyIntent(s, s.turn, { t: 'place', c });
      if (!r.ok) throw new Error(r.error);
      s = r.state;
    }
    expect(order).toEqual([1, 0, 1, 0]);
    expect(RULES.setupOrder).toEqual([0, 1, 0, 1]);
    expect(s.phase).toBe('play');
    expect(s.turn).toBe(1);
    expect(s.witches).toEqual([[8, 18], [6, 16]]);
    expect(s.log).toHaveLength(4);
  });
  it('rejects an occupied cell, a cell off the mountain and the wrong seat', () => {
    const s = newGame(7, { first: 0 });
    const a = applyIntent(s, 0, { t: 'place', c: 12 });
    if (!a.ok) throw new Error(a.error);
    expect(applyIntent(a.state, 1, { t: 'place', c: 12 })).toEqual({ ok: false, error: 'bad_cell' });
    expect(applyIntent(a.state, 1, { t: 'place', c: 25 })).toEqual({ ok: false, error: 'bad_cell' });
    expect(applyIntent(a.state, 0, { t: 'place', c: 3 })).toEqual({ ok: false, error: 'not_your_turn' });
    expect(applyIntent(a.state, 1, turn(mv(0, 1), bd(0, 2)))).toEqual({ ok: false, error: 'bad_phase' });
  });
});

describe('base turn', () => {
  it('a corner witch on an empty mountain has 3 moves, and the turn count matches', () => {
    const s = setup();
    const moves = new Set(legalTurns(s).map((t) => decodeTurn(t)[0]).filter((x) => x.w === 0).map((x) => x.c));
    expect([...moves].sort((a, b) => a - b)).toEqual([1, 5, 6]);
    // witch 0 from the corner: to (1,0) 5 builds, to (0,1) 5, to (1,1) 8; the same for witch 1 in the other corner
    expect(legalTurns(s)).toHaveLength(36);
  });
  it('moves up one level at most, down any number', () => {
    const s = setup({ w0: [cell(2, 2), cell(4, 0)], levels: { [cell(2, 2)]: 0, [cell(2, 1)]: 2, [cell(3, 2)]: 1 } });
    expect(has(s, [mv(0, cell(2, 1)), bd(0, cell(2, 2))])).toBe(false);
    expect(has(s, [mv(0, cell(3, 2)), bd(0, cell(2, 2))])).toBe(true);
    const high = setup({ w0: [cell(2, 2), cell(4, 0)], levels: { [cell(2, 2)]: 3 } });
    expect(has(high, [mv(0, cell(2, 1)), bd(0, cell(2, 2))])).toBe(true);
  });
  it('never onto a pumpkin or a witch; builds only on free cells without a pumpkin', () => {
    const s = setup({ w0: [cell(2, 2), cell(2, 1)], levels: { [cell(1, 1)]: 4, [cell(3, 3)]: 4 } });
    expect(has(s, [mv(0, cell(1, 1)), bd(0, cell(2, 2))])).toBe(false);
    expect(has(s, [mv(0, cell(2, 1)), bd(0, cell(2, 2))])).toBe(false);
    expect(has(s, [mv(0, cell(2, 3)), bd(0, cell(3, 3))])).toBe(false);
    expect(has(s, [mv(0, cell(3, 2)), bd(0, cell(2, 1))])).toBe(false);
    expect(has(s, [mv(0, cell(3, 2)), bd(0, cell(2, 2))])).toBe(true);
  });
  it('a build on a three-floor tower places the pumpkin', () => {
    const s = setup({ w0: [cell(2, 2), cell(4, 0)], levels: { [cell(1, 1)]: 3 } });
    const r = applyIntent(s, 0, turn(mv(0, cell(2, 1)), bd(0, cell(1, 1))));
    if (!r.ok) throw new Error(r.error);
    expect(r.state.board[cell(1, 1)]).toBe(4);
    expect(r.state.log.at(-1)?.steps[1]).toMatchObject({ k: 'build', level: 4 });
    expect(r.state.turn).toBe(1);
    expect(r.state.turnNo).toBe(1);
  });
  it('the move and the build belong to the same witch, and both are needed', () => {
    const s = setup();
    expect(applyIntent(s, 0, turn(mv(0, 1), bd(1, 3)))).toEqual({ ok: false, error: 'illegal_turn' });
    expect(applyIntent(s, 0, turn(mv(0, 1)))).toEqual({ ok: false, error: 'illegal_turn' });
    expect(applyIntent(s, 0, turn(bd(0, 1)))).toEqual({ ok: false, error: 'illegal_turn' });
    expect(applyIntent(s, 0, { t: 'turn', steps: [] })).toEqual({ ok: false, error: 'illegal_turn' });
    expect(applyIntent(s, 0, { t: 'turn', steps: [{ k: 'move', w: 2, c: 1 } as unknown as Step] })).toEqual({ ok: false, error: 'illegal_turn' });
    expect(applyIntent(s, 1, turn(mv(0, 21), bd(0, 22)))).toEqual({ ok: false, error: 'not_your_turn' });
  });
  it('stepping up onto a third floor wins at once, without a build', () => {
    const s = setup({ w0: [cell(2, 2), cell(4, 0)], levels: { [cell(2, 2)]: 2, [cell(2, 1)]: 3 } });
    expect(has(s, [mv(0, cell(2, 1)), bd(0, cell(2, 2))])).toBe(false);
    const r = applyIntent(s, 0, turn(mv(0, cell(2, 1))), 60000);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.phase).toBe('done');
    expect(r.state.winner).toBe(0);
    expect(r.state.endReason).toBe('climb');
    expect(viewFor(r.state, 1).result).toMatchObject({ winner: 0, reason: 'climb', turns: 1, minutes: 1 });
  });
  it('a player who cannot move and build loses', () => {
    // seat 1: both witches walled in by pumpkins after seat 0's build
    const levels: Record<number, number> = { [cell(1, 4)]: 4, [cell(1, 3)]: 4, [cell(0, 3)]: 3, [cell(3, 4)]: 4, [cell(3, 3)]: 4, [cell(4, 3)]: 4 };
    const s = setup({ w0: [cell(0, 1), cell(4, 0)], levels });
    const r = applyIntent(s, 0, turn(mv(0, cell(0, 2)), bd(0, cell(0, 3))));
    if (!r.ok) throw new Error(r.error);
    expect(r.state.phase).toBe('done');
    expect(r.state.winner).toBe(0);
    expect(r.state.endReason).toBe('stuck');
  });
  it('a walled-in witch may still step out and build on the cell she left', () => {
    const levels: Record<number, number> = { [cell(1, 0)]: 4, [cell(1, 1)]: 4, [cell(0, 2)]: 4, [cell(1, 2)]: 4 };
    const s = setup({ w0: [cell(0, 0), cell(4, 0)], levels });
    const mine = legalTurns(s).filter((t) => decodeTurn(t)[0].w === 0);
    expect(mine.map((t) => decodeTurn(t))).toEqual([[mv(0, cell(0, 1)), bd(0, cell(0, 0))]]);
  });
  it('resign, rematch with the loser first, and the charm switch for the next game', () => {
    const s = setup();
    const r = applyIntent(s, 1, { t: 'resign' }, 5);
    if (!r.ok) throw new Error(r.error);
    expect(r.state).toMatchObject({ phase: 'done', winner: 0, endReason: 'resign' });
    const m = applyIntent(r.state, 0, { t: 'mode', powers: true });
    if (!m.ok) throw new Error(m.error);
    const a = applyIntent(m.state, 0, { t: 'again', on: true });
    if (!a.ok) throw new Error(a.error);
    expect(a.state.phase).toBe('done');
    const b = applyIntent(a.state, 1, { t: 'again', on: true }, 99);
    if (!b.ok) throw new Error(b.error);
    expect(b.state).toMatchObject({ phase: 'pick', game: 1, first: 1, turn: 0, startedAt: 99 });
    expect(b.state.opts.powers).toBe(true);
    expect(b.state.offer).toHaveLength(RULES.pickOffer);
  });
  it('never mutates its input', () => {
    const s = setup();
    const copy = structuredClone(s);
    applyIntent(s, 0, turn(mv(0, 1), bd(0, 2)));
    applyIntent(s, 0, { t: 'resign' });
    expect(s).toEqual(copy);
  });
});

describe('charms', () => {
  it('pick: the second player picks first, each charm starts with its uses', () => {
    let s = newGame(3, { powers: true, first: 0 });
    expect(s.phase).toBe('pick');
    expect(s.turn).toBe(1);
    expect(new Set(s.offer).size).toBe(3);
    expect(applyIntent(s, 0, { t: 'pick', power: s.offer[0] })).toEqual({ ok: false, error: 'not_your_turn' });
    const mine = s.offer[1];
    const a = applyIntent(s, 1, { t: 'pick', power: mine });
    if (!a.ok) throw new Error(a.error);
    s = a.state;
    expect(applyIntent(s, 0, { t: 'pick', power: mine })).toEqual({ ok: false, error: 'not_on_offer' });
    const b = applyIntent(s, 0, { t: 'pick', power: s.offer[0] });
    if (!b.ok) throw new Error(b.error);
    s = b.state;
    expect(s.phase).toBe('setup');
    expect(s.turn).toBe(0);
    expect(s.charges).toEqual([RULE_PARAMS.uses[s.powers[0] as PowerId], RULE_PARAMS.uses[mine]]);
  });
  it('every charm has content, and a charm is spent by the turn that uses it', () => {
    expect(POWERS.map((p) => p.id).sort()).toEqual([...POWER_IDS].sort());
    for (const id of POWER_IDS) {
      const s = setup({ w0: [cell(2, 2), cell(2, 1)], w1: [cell(3, 3), cell(0, 4)], levels: { [cell(1, 1)]: 1, [cell(3, 1)]: 3, [cell(2, 2)]: 0 }, powers: [id, null] });
      const turns = legalTurns(s);
      const charm = turns.filter(usesCharm);
      expect(charm.length, id).toBeGreaterThan(0);
      const r = applyIntent(s, 0, { t: 'turn', steps: decodeTurn(charm[0]) });
      if (!r.ok) throw new Error(`${id}: ${r.error}`);
      expect(r.state.charges[0], id).toBe(RULE_PARAMS.uses[id] - 1);
      expect(r.state.log.at(-1)?.charm, id).toBe(true);
      if (r.state.charges[0] === 0 && r.state.phase === 'play') {
        const again = { ...r.state, turn: 0 as Seat };
        expect(legalTurns(again).some(usesCharm), id).toBe(false);
      }
    }
  });
  it('without a charm no turn is a charm turn, and the options mark the charm step', () => {
    expect(legalTurns(setup()).some(usesCharm)).toBe(false);
    const s = setup({ w0: [cell(2, 2), cell(4, 0)], powers: ['kvochka', null] });
    const o = turnOptions(legalTurns(s), []);
    expect(o.canEnd).toBe(false);
    expect(o.next.filter((x) => x.k === 'build').every((x) => x.charm)).toBe(true);
    expect(o.next.filter((x) => x.k === 'move').every((x) => !x.charm)).toBe(true);
  });
  it('the web keeps the opponent off one cell for one turn', () => {
    const s = setup({ w0: [cell(1, 1), cell(4, 0)], w1: [cell(3, 2), cell(4, 4)], powers: ['pavuk', null] });
    const r = applyIntent(s, 0, turn(mv(0, cell(1, 2)), { k: 'web', w: 0, c: cell(2, 2) }));
    if (!r.ok) throw new Error(r.error);
    expect(r.state.web).toEqual([cell(2, 2), -1]);
    expect(legalTurns(r.state).some((t) => decodeTurn(t)[0].c === cell(2, 2))).toBe(false);
    const r2 = applyIntent(r.state, 1, turn(mv(0, cell(3, 1)), bd(0, cell(2, 2))));
    if (!r2.ok) throw new Error(r2.error);
    const r3 = applyIntent(r2.state, 0, turn(mv(0, cell(0, 2)), bd(0, cell(0, 3))));
    if (!r3.ok) throw new Error(r3.error);
    expect(r3.state.web).toEqual([-1, -1]);
  });
});

describe('core', () => {
  it('play and undo restore the position exactly, for every turn of random games with every charm', () => {
    const rnd = mulberry32(5);
    for (const id of [null, ...POWER_IDS]) {
      const s = setup({ w0: [6, 8], w1: [16, 18], powers: [id, id] });
      const p = posOf(s);
      let seat: Seat = 0;
      for (let n = 0; n < 60; n++) {
        const turns = genTurns(p, seat);
        if (turns.length === 0) break;
        const before = JSON.stringify(p);
        for (const t of turns) { play(p, seat, t); undo(p, seat, t); }
        expect(JSON.stringify(p), String(id)).toBe(before);
        const t = turns[Math.floor(rnd() * turns.length)];
        if (isWin(t)) break;
        play(p, seat, t);
        p.hist.length = 0;
        seat = (1 - seat) as Seat;
      }
    }
  });
  it('encode and decode are inverse', () => {
    const steps: Step[] = [mv(1, 24), { k: 'butt', w: 1, c: 13 }, bd(1, 0)];
    expect(decodeTurn(encodeTurn(steps))).toEqual(steps);
    expect(makePos(new Array(25).fill(0), [[0, 1], [2, 3]], [null, null]).o.slice(0, 4)).toEqual([0, 1, 2, 3]);
  });
  it('turnOptions walks a turn step by step, and afterSteps previews it', () => {
    const s = setup({ w0: [cell(2, 2), cell(4, 0)] });
    const turns = legalTurns(s);
    const first = turnOptions(turns, []);
    expect(first.canEnd).toBe(false);
    expect(first.next.filter((x) => x.w === 0)).toHaveLength(8);
    const second = turnOptions(turns, [mv(0, cell(2, 1))]);
    expect(second.next.every((x) => x.k === 'build' && x.w === 0)).toBe(true);
    const done = turnOptions(turns, [mv(0, cell(2, 1)), bd(0, cell(2, 2))]);
    expect(done).toMatchObject({ canEnd: true, wins: false, next: [] });
    const pre = afterSteps(s, 0, [mv(0, cell(2, 1)), bd(0, cell(2, 2))]);
    expect(pre.witches[0][0]).toBe(cell(2, 1));
    expect(pre.board[cell(2, 2)]).toBe(1);
    expect(s.board[cell(2, 2)]).toBe(0);
  });
});

describe('bots', () => {
  it('both levels play whole games with legal intents only, with and without charms', () => {
    for (const powers of [false, true]) {
      for (let g = 0; g < 6; g++) {
        let s = newGame(100 + g, { powers });
        let n = 0;
        while (s.phase !== 'done') {
          const level = s.turn === 0 ? 'greedy' : 'strong';
          const r = applyIntent(s, s.turn, chooseIntent(s, s.turn, level, { params: { depth: 3, nodes: 20000 } }));
          if (!r.ok) throw new Error(r.error);
          s = r.state;
          if (++n > 400) throw new Error('endless');
        }
        expect(s.winner).not.toBeNull();
      }
    }
  });
  it('is deterministic and takes a win when there is one', () => {
    const s = setup({ w0: [cell(2, 2), cell(4, 0)], levels: { [cell(2, 2)]: 2, [cell(2, 1)]: 3 } });
    for (const level of ['greedy', 'strong'] as const) {
      const a = chooseIntent(s, 0, level);
      expect(a).toEqual(chooseIntent(s, 0, level));
      expect(a).toEqual({ t: 'turn', steps: [mv(0, cell(2, 1))] });
    }
  });
  it('closes a tower the opponent is about to climb', () => {
    const s = setup({ w0: [cell(1, 1), cell(4, 0)], w1: [cell(3, 2), cell(4, 4)], levels: { [cell(3, 2)]: 2, [cell(2, 2)]: 3 } });
    for (const level of ['greedy', 'strong'] as const) {
      const a = chooseIntent(s, 0, level);
      if (a.t !== 'turn') throw new Error('no turn');
      expect(a.steps.at(-1)).toMatchObject({ k: 'build', c: cell(2, 2) });
    }
  });
});

// ---------- WS1 additions ----------

describe('applyIntent: the error order of PLAN 6', () => {
  const done = (): GameState => {
    const s = setup({ w0: [cell(2, 2), cell(4, 0)] });
    const r = applyIntent(s, 0, { t: 'resign' });
    if (!r.ok) throw new Error(r.error);
    return r.state;
  };
  it('again and mode belong to `done`; resign to `play`', () => {
    const play = setup();
    for (const i of [{ t: 'again', on: true }, { t: 'mode', powers: true }] as const) {
      expect(applyIntent(play, 0, i)).toEqual({ ok: false, error: 'bad_phase' });
      expect(applyIntent(newGame(1, { powers: true }), 1, i)).toEqual({ ok: false, error: 'bad_phase' });
    }
    expect(applyIntent(newGame(1, {}), 0, { t: 'resign' })).toEqual({ ok: false, error: 'bad_phase' });
    expect(applyIntent(newGame(1, { powers: true }), 1, { t: 'resign' })).toEqual({ ok: false, error: 'bad_phase' });
    expect(applyIntent(done(), 0, { t: 'resign' })).toEqual({ ok: false, error: 'bad_phase' });
  });
  it('resign works for either seat at any time in play, even out of turn', () => {
    const s = setup({ turn: 1 });
    const r = applyIntent(s, 0, { t: 'resign' });
    expect(r).toMatchObject({ ok: true, state: { phase: 'done', winner: 1, endReason: 'resign' } });
  });
  it('in `done` everything else is bad_phase, checked before the turn', () => {
    const d = done();
    for (const i of [{ t: 'pick', power: 'mitla' }, { t: 'place', c: 3 }, turn(mv(0, 1), bd(0, 2))] as const) {
      expect(applyIntent(d, 0, i)).toEqual({ ok: false, error: 'bad_phase' });
      expect(applyIntent(d, 1, i)).toEqual({ ok: false, error: 'bad_phase' });
    }
  });
  it('not_your_turn comes before the phase of pick, place and turn', () => {
    expect(applyIntent(newGame(3, { powers: true, first: 0 }), 0, { t: 'pick', power: 'mitla' })).toEqual({ ok: false, error: 'not_your_turn' });
    expect(applyIntent(newGame(3, { first: 0 }), 1, { t: 'place', c: 3 })).toEqual({ ok: false, error: 'not_your_turn' });
    expect(applyIntent(setup(), 1, turn(mv(0, 1), bd(0, 2)))).toEqual({ ok: false, error: 'not_your_turn' });
  });
  it('pick, place and turn in the wrong phase are bad_phase, malformed turns are illegal_turn, garbage is unknown', () => {
    expect(applyIntent(setup(), 0, { t: 'pick', power: 'mitla' })).toEqual({ ok: false, error: 'bad_phase' });
    expect(applyIntent(setup(), 0, { t: 'place', c: 3 })).toEqual({ ok: false, error: 'bad_phase' });
    const pick = newGame(3, { powers: true, first: 0 });
    expect(applyIntent(pick, 1, { t: 'place', c: 3 })).toEqual({ ok: false, error: 'bad_phase' });
    expect(applyIntent(pick, 1, turn(mv(0, 1), bd(0, 2)))).toEqual({ ok: false, error: 'bad_phase' });
    const s = setup({ w0: [cell(2, 2), cell(4, 0)] });
    for (const steps of [[], [mv(0, 3), bd(0, 4), bd(0, 5), bd(0, 6)], [{ k: 'fly', w: 0, c: 3 }], [mv(0, 25)], [mv(0, 1.5)], [mv(2 as 0, 3)], [mv(0, 3)]] as unknown as Step[][]) {
      expect(applyIntent(s, 0, { t: 'turn', steps }), JSON.stringify(steps)).toEqual({ ok: false, error: 'illegal_turn' });
    }
    for (const bad of [null, 7, 'x', {}, { t: 'nope' }] as unknown[]) expect(applyIntent(s, 0, bad as never)).toEqual({ ok: false, error: 'unknown' });
  });
  it('place rejects every non-integer or out-of-range cell', () => {
    const s = newGame(7, { first: 0 });
    for (const c of [-1, 25, 1.5, NaN, Infinity]) expect(applyIntent(s, 0, { t: 'place', c })).toEqual({ ok: false, error: 'bad_cell' });
  });
});

describe('end of game', () => {
  it('a player with no legal turn loses at once (stuck), and the mover wins', () => {
    // seat 1 in the corner A1 boxed in by pumpkins and a two-floor tower; seat 0 builds the last gap
    const s = setup({ w0: [cell(2, 0), cell(4, 4)], w1: [cell(0, 0), cell(0, 4)], levels: { [cell(1, 0)]: 4, [cell(0, 1)]: 4, [cell(1, 1)]: 3, [cell(1, 4)]: 4, [cell(0, 3)]: 4, [cell(1, 3)]: 4 } });
    const r = applyIntent(s, 0, turn(mv(0, cell(2, 1)), bd(0, cell(1, 1))));
    if (!r.ok) throw new Error(r.error);
    expect(r.state).toMatchObject({ phase: 'done', winner: 0, endReason: 'stuck' });
    expect(viewFor(r.state, 1).result).toMatchObject({ winner: 0, reason: 'stuck' });
  });
  it('the result counts turns, floors, pumpkins and minutes', () => {
    const s = setup({ levels: { 3: 4, 8: 2, 9: 3 } });
    s.turnNo = 17; s.startedAt = 0;
    const r = applyIntent(s, 0, { t: 'resign' }, 5 * 60000 + 100);
    if (!r.ok) throw new Error(r.error);
    expect(viewFor(r.state, 0).result).toEqual({ winner: 1, reason: 'resign', turns: 17, floors: 3 + 2 + 3, pumpkins: 1, minutes: 5 });
  });
  it('again votes are per seat, `mode` clears them, the rematch takes `nextPowers` and the loser first', () => {
    let s = setup();
    const r0 = applyIntent(s, 1, { t: 'resign' });
    if (!r0.ok) throw new Error(r0.error);
    s = r0.state;                                              // seat 0 won
    const a = applyIntent(s, 0, { t: 'again', on: true });
    if (!a.ok) throw new Error(a.error);
    expect(a.state.again).toEqual([true, false]);
    const m = applyIntent(a.state, 1, { t: 'mode', powers: true });
    if (!m.ok) throw new Error(m.error);
    expect(m.state).toMatchObject({ again: [false, false], nextPowers: true });
    const b = applyIntent(m.state, 0, { t: 'again', on: true });
    const c = applyIntent((b as { ok: true; state: GameState }).state, 1, { t: 'again', on: true });
    if (!c.ok) throw new Error(c.error);
    expect(c.state).toMatchObject({ phase: 'pick', game: 1, first: 1, again: [false, false] });
    expect(c.state.opts.powers).toBe(true);
    // a vote can be withdrawn
    const w = applyIntent(a.state, 0, { t: 'again', on: false });
    expect(w).toMatchObject({ ok: true, state: { again: [false, false] } });
  });
});

describe('views', () => {
  it('both seats see the same game; `you`, `yourTurn` and `last` are the only differences', () => {
    const s = setup({ w0: [cell(2, 2), cell(4, 0)], powers: ['kit', 'pavuk'] });
    const r = applyIntent(s, 0, turn(mv(0, cell(3, 2)), bd(0, cell(4, 2))));
    if (!r.ok) throw new Error(r.error);
    const a = viewFor(r.state, 0);
    const b = viewFor(r.state, 1);
    expect({ ...a, you: 0, yourTurn: false }).toEqual({ ...b, you: 0, yourTurn: false });
    expect([a.yourTurn, b.yourTurn]).toEqual([false, true]);
    expect(a.last).toEqual(r.state.log.at(-1));
    expect(a.last?.steps[0]).toMatchObject({ k: 'move', from: cell(2, 2), to: cell(3, 2), fromLevel: 0, toLevel: 0, jump: false });
  });
  it('a view is a plain copy: changing it does not touch the state', () => {
    const s = setup();
    const v = viewFor(s, 0);
    v.board[0] = 3; v.witches[0][0] = 24; v.log.push({ n: 1, seat: 0, steps: [], win: false, charm: false });
    expect(s.board[0]).toBe(0);
    expect(s.witches[0][0]).not.toBe(24);
    expect(s.log).toHaveLength(0);
  });
});
