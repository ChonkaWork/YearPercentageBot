import { describe, expect, it } from 'vitest';
import type { Action, GameState, PlayerState, Seat } from '../shared/types';
import { H, V, T, boardOf, game, ordMap, type Spec } from '../engine/testkit';
import {
  ambientTrainCount, buildAmbientPlan, createDirector, MAX_WAITING, type DirectorEvent, type Play,
} from './completionDirector';

const base = (): GameState => ({ ...game(), maps: [ordMap(), ordMap()], orders: ['junctions', 'threeHalts', 'tidy'] });

/** Appends one piece to a seat's board and pending (no engine validation: the director only diffs). */
function put(g: GameState, seat: Seat, spec: Spec): GameState {
  const [kind, rot] = [spec[0], spec[2]];
  const cell = T(spec[1]); // specs are T-cells (see testkit)
  const p = g.players[seat];
  const a: Action = { t: 'piece', die: Math.min(3, p.pending.length) as 0 | 1 | 2 | 3, kind, cell, rot };
  const np: PlayerState = {
    ...p, pending: [...p.pending, a],
    board: { ...p.board, pieces: [...p.board.pieces, { cell, kind, rot, round: g.round }] },
  };
  const players: [PlayerState, PlayerState] = seat === 0 ? [np, g.players[1]] : [g.players[0], np];
  return { ...g, players };
}
const undo = (g: GameState, seat: Seat): GameState => {
  const p = g.players[seat];
  const last = p.pending[p.pending.length - 1];
  const np: PlayerState = {
    ...p, pending: p.pending.slice(0, -1),
    board: { ...p.board, pieces: p.board.pieces.filter((q) => q.cell !== (last as { cell: number }).cell) },
  };
  return { ...g, players: seat === 0 ? [np, g.players[1]] : [g.players[0], np] };
};
const starts = (ev: DirectorEvent[]): Play[] => ev.flatMap((e) => (e.type === 'start' ? [e.play] : []));

describe('director: runs', () => {
  it('first sync makes no run, only ambient plans', () => {
    const d = createDirector({ reduced: () => false });
    const ev = d.feed(base(), 0);
    expect(starts(ev)).toHaveLength(0);
    expect(ev.filter((e) => e.type === 'ambient')).toHaveLength(2);
  });

  it('emits one run the moment the connecting action appears, not at round end', () => {
    const d = createDirector({ reduced: () => false });
    let g = base();
    d.feed(g, 0);
    g = put(g, 0, H(22));
    expect(starts(d.feed(g, 0))).toHaveLength(0);
    g = put(g, 0, V(16));
    const ev = d.feed(g, 0);
    const s = starts(ev);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ mode: 'run', board: 'own', far: false, seat: 0 });
    expect(s[0].completion).toMatchObject({ kind: 'pair', color: 'r' });
    expect(d.log).toEqual([{ seat: 0, kind: 'pair', played: 'run' }]);
    expect(d.feed(g, 0)).toEqual([]); // the same snapshot again changes nothing
  });

  it('marks the opponent play as far and puts it on the opp board', () => {
    const d = createDirector({ reduced: () => false });
    let g = base();
    d.feed(g, 0);
    g = put(put(g, 1, H(22)), 1, V(16));
    const s = starts(d.feed(g, 0));
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ board: 'opp', far: true, seat: 1 });
  });

  it('merges a pair and the order fulfilled by the same action into one run', () => {
    const d = createDirector({ reduced: () => false });
    let g = { ...base(), orders: ['twoLines', 'threeHalts', 'tidy'] as GameState['orders'] };
    d.feed(g, 0);
    let first: Play | undefined;
    for (const sp of [H(22), V(16), H(24)]) { g = put(g, 0, sp); first = first ?? starts(d.feed(g, 0))[0]; }
    // finishing the g pair also fulfils twoLines; the r run is still active so the new play waits in the queue
    g = put(g, 0, V(18));
    expect(starts(d.feed(g, 0))).toHaveLength(0);
    const s = starts(d.finished((first as Play).id));
    expect(s.filter((p) => p.mode === 'run')).toHaveLength(1);
    expect(s[0].completion.kind).toBe('pair');
    expect(s[0].order?.order).toBe('twoLines');
    expect(d.log.filter((l) => l.played === 'run').map((l) => l.kind)).toEqual(['pair', 'pair', 'order']);
  });

  it('cancels the run when the action is undone, and replays when it is redone', () => {
    const d = createDirector({ reduced: () => false });
    let g = base();
    d.feed(g, 0);
    g = put(put(g, 0, H(22)), 0, V(16));
    d.feed(g, 0);
    const id = d.log.length; void id;
    g = undo(g, 0);
    const ev = d.feed(g, 0);
    expect(ev.filter((e) => e.type === 'cancel')).toHaveLength(1);
    g = put(g, 0, V(16));
    expect(starts(d.feed(g, 0))).toHaveLength(1);
  });

  it('queues at most 3 waiting runs; further ones are pops only; finished() starts the next', () => {
    const d = createDirector({ reduced: () => false });
    const c = { kind: 'loop' as const, cells: [1, 2, 3, 1] };
    const modes: string[] = [];
    const started: Play[] = [];
    for (let i = 0; i < MAX_WAITING + 2; i++) {
      const ev = d.submit(0, 'own', c, i, 1);
      for (const p of starts(ev)) { modes.push(p.mode); started.push(p); }
    }
    // 1 active + 3 waiting + 1 pop: only the first run and the pop have started
    expect(started.map((p) => p.mode)).toEqual(['run', 'pop']);
    expect(d.log.map((l) => l.played)).toEqual(['run', 'run', 'run', 'run', 'pop']);
    const next = starts(d.finished(started[0].id));
    expect(next).toHaveLength(1);
    expect(next[0].mode).toBe('run');
  });

  it('only highlight plays under reduced motion', () => {
    const d = createDirector({ reduced: () => true });
    let g = base();
    d.feed(g, 0);
    g = put(put(g, 0, H(22)), 0, V(16));
    const s = starts(d.feed(g, 0));
    expect(s.map((p) => p.mode)).toEqual(['highlight']);
    expect(d.log.every((l) => l.played === 'highlight')).toBe(true);
  });

  it('round end: ticks and no runs, queue dropped', () => {
    const d = createDirector({ reduced: () => false });
    let g = base();
    d.feed(g, 0);
    g = put(put(g, 0, H(22)), 0, V(16));
    d.feed(g, 0);
    const score = { round: 1, deliveries: 3, colours: ['r' as const], halts: 0, orders: [], total: 3 };
    const players = g.players.map((p) => ({ ...p, pending: [], rounds: [score] })) as unknown as [PlayerState, PlayerState];
    const g2: GameState = { ...g, players, round: 2 };
    const ev = d.feed(g2, 0);
    expect(starts(ev)).toHaveLength(0);
    const re = ev.find((e) => e.type === 'roundEnd');
    expect(re).toBeTruthy();
    if (re && re.type === 'roundEnd') {
      expect(re.info.round).toBe(1);
      expect(re.info.seats[0].ticks).toHaveLength(1);
      expect(re.info.seats[0].ticks[0].color).toBe('r');
      expect(re.info.final).toBe(false);
    }
  });

  it('a new game resets', () => {
    const d = createDirector({ reduced: () => false });
    d.feed(base(), 0);
    const ev = d.feed({ ...base(), seed: 99 }, 0);
    expect(ev[0]).toEqual({ type: 'reset' });
  });
});

describe('director: ambient trains', () => {
  const steps: Spec[][] = [
    [H(22), V(16)],
    [H(22), V(16), H(24), V(18)],
    [H(22), V(16), H(24), V(18), H(26), V(20)],
    [H(22), V(16), H(24), V(18), H(26), V(20), V(30), H(38)],
  ];
  it('own board: 1, 1, 2, 2 trains for 1-4 colours; mini board: 1', () => {
    const own: number[] = [], opp: number[] = [], routes: number[] = [];
    steps.forEach((sp) => {
      const b = boardOf(sp);
      const po = buildAmbientPlan(ordMap(), b, 'own', 0);
      own.push(po.trains.length);
      routes.push(po.trains.flat().length);
      opp.push(buildAmbientPlan(ordMap(), b, 'opp', 1).trains.length);
    });
    expect(routes).toEqual([1, 2, 3, 4]);
    expect(own).toEqual([1, 1, 2, 2]);
    expect(opp).toEqual([1, 1, 1, 1]);
  });
  it('routes are sorted r g b y and dealt alternately', () => {
    const plan = buildAmbientPlan(ordMap(), boardOf(steps[3]), 'own', 0);
    expect(plan.trains.map((t) => t.map((r) => r.color).join(''))).toEqual(['rb', 'gy']);
  });
  it('count helper', () => {
    expect([0, 1, 2, 3, 4].map((k) => ambientTrainCount('own', k))).toEqual([0, 1, 1, 2, 2]);
    expect([0, 1, 4].map((k) => ambientTrainCount('opp', k))).toEqual([0, 1, 1]);
  });
});
