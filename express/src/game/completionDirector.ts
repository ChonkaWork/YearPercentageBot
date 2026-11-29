// The completion director (PLAN 5.4, 5.5): pure and time-free. It is fed session snapshots and answers with events for the
// train runtime and the screen. It decides what is a completion, queues runs (at most 3 waiting), merges pair + order,
// cancels on undo, assigns the ambient trains and describes the round-end ticks. No DOM, no timers, no audio.
import { DELIVERY, GRID, HALT } from '../shared/constants';
import type { Action, BoardState, Color, GameState, MapDef, RoundScore, Seat } from '../shared/types';
import { analyze, diffCompletions, routeBetween, type Completion } from '../engine';

export type BoardKey = 'own' | 'opp';
export type PlayMode = 'run' | 'highlight' | 'pop';

export interface Play {
  id: number;
  seat: Seat;
  board: BoardKey;
  far: boolean;
  mode: PlayMode;
  completion: Completion;
  /** An order fulfilled by the same action as a pair: the run is followed by the order fanfare. */
  order: Extract<Completion, { kind: 'order' }> | null;
  actionIndex: number;
  round: number;
  /** The map and the board at the moment of the action: the route is computed from them. */
  map: MapDef;
  state: BoardState;
}

export interface AmbientRoute { color: Color; from: number; to: number }
export interface AmbientPlan {
  board: BoardKey;
  seat: Seat;
  map: MapDef;
  state: BoardState;
  /** One list of routes per ambient train, routes sorted r, g, b, y and dealt alternately. */
  trains: AmbientRoute[][];
}

export interface SeatEnd {
  seat: Seat;
  board: BoardKey;
  score: RoundScore;
  ticks: { color: Color; cell: number }[];
  halts: number[];
  orders: RoundScore['orders'];
  looseEnds: { cell: number; dir: number }[];
}
export interface RoundEndInfo { round: number; final: boolean; seats: SeatEnd[] }

export type DirectorEvent =
  | { type: 'start'; play: Play }
  | { type: 'cancel'; id: number }
  | { type: 'ambient'; plan: AmbientPlan }
  | { type: 'roundEnd'; info: RoundEndInfo }
  | { type: 'reset' };

export interface CompletionLogEntry { seat: Seat; kind: string; played: 'run' | 'highlight' | 'pop' }

export const MAX_WAITING = 3;
const COLOR_ORDER: Color[] = ['r', 'g', 'b', 'y'];
const emptyMap: MapDef = { id: '', rows: [], stations: [], depot: 0 };

/** How many ambient trains ride: own board one for up to 2 colours, two for 3 or 4; a mini board one. */
export function ambientTrainCount(board: BoardKey, delivering: number): number {
  if (delivering <= 0) return 0;
  if (board === 'opp') return 1;
  return delivering <= 2 ? 1 : 2;
}

export function buildAmbientPlan(map: MapDef, state: BoardState, board: BoardKey, seat: Seat): AmbientPlan {
  const a = analyze(map, state);
  const routes: AmbientRoute[] = [];
  for (const color of COLOR_ORDER) {
    if (!a.delivering.includes(color)) continue;
    const [s0, s1] = map.stations.filter((s) => s.color === color).map((s) => s.cell);
    const len = (c: number): number => routeBetween(map, state, map.depot, c)?.length ?? Infinity;
    const l0 = len(s0), l1 = len(s1);
    const [from, to] = l1 < l0 || (l1 === l0 && s1 < s0) ? [s1, s0] : [s0, s1];
    routes.push({ color, from, to });
  }
  const n = ambientTrainCount(board, routes.length);
  const trains: AmbientRoute[][] = Array.from({ length: n }, () => []);
  routes.forEach((r, i) => trains[i % n].push(r));
  return { board, seat, map, state, trains };
}

const pieceSig = (b: BoardState): string =>
  b.pieces.map((p) => `${p.cell}.${p.kind}.${p.rot}`).sort().join(',') + '|' + [...b.floo].sort((x, y) => x - y).join(',');

const actionKey = (a: Action): string => JSON.stringify(a);

/** The board as it was before the actions at indices >= k of `pending` were taken (their pieces and fireplaces removed). */
function boardWithout(board: BoardState, actions: Action[]): BoardState {
  let pieces = board.pieces, floo = board.floo;
  for (const a of actions) {
    if (a.t === 'floo') floo = floo.filter((c) => c !== a.cell);
    else pieces = pieces.filter((p) => p.cell !== a.cell);
  }
  return { ...board, pieces, floo };
}

interface SeatMem { pending: Action[]; board: BoardState; sig: string }
interface Prev { key: string; round: number; phase: GameState['phase']; seats: [SeatMem, SeatMem]; game: GameState }
interface Lane { active: Play | null; queue: Play[] }

export interface Director {
  feed(game: GameState, me: Seat): DirectorEvent[];
  /** The runtime reports that a run or highlight has completely finished. */
  finished(playId: number): DirectorEvent[];
  /** Adds one completion by hand (used by feed; exposed for tests and the debug tools). */
  submit(seat: Seat, board: BoardKey, completion: Completion, actionIndex: number, round: number, order?: Play['order'], ctx?: { map: MapDef; state: BoardState }): DirectorEvent[];
  readonly log: CompletionLogEntry[];
}

export function createDirector(o: { reduced: () => boolean }): Director {
  let prev: Prev | null = null;
  let me: Seat = 0;
  let nextId = 1;
  const log: CompletionLogEntry[] = [];
  const lanes: Record<BoardKey, Lane> = { own: { active: null, queue: [] }, opp: { active: null, queue: [] } };
  const live = new Map<number, Play>();

  const boardOf = (seat: Seat): BoardKey => (seat === me ? 'own' : 'opp');

  function resetLanes(): void {
    for (const k of ['own', 'opp'] as BoardKey[]) { lanes[k].active = null; lanes[k].queue = []; }
    live.clear();
  }

  function activate(k: BoardKey, ev: DirectorEvent[]): void {
    const lane = lanes[k];
    if (lane.active || lane.queue.length === 0) return;
    lane.active = lane.queue.shift() as Play;
    ev.push({ type: 'start', play: lane.active });
  }

  function submit(seat: Seat, board: BoardKey, completion: Completion, actionIndex: number, round: number, order: Play['order'] = null, ctx?: { map: MapDef; state: BoardState }): DirectorEvent[] {
    const ev: DirectorEvent[] = [];
    const lane = lanes[board];
    const wantRun = !o.reduced();
    let mode: PlayMode = wantRun ? 'run' : 'highlight';
    const busy = lane.active !== null;
    if (busy && lane.queue.length >= MAX_WAITING) mode = 'pop';
    const play: Play = { id: nextId++, seat, board, far: board === 'opp', mode, completion, order, actionIndex, round, map: ctx?.map ?? emptyMap, state: ctx?.state ?? { pieces: [], floo: [], willows: [] } };
    live.set(play.id, play);
    if (live.size > 64) live.delete(live.keys().next().value as number);
    log.push({ seat, kind: completion.kind, played: mode });
    if (order) log.push({ seat, kind: 'order', played: mode });
    if (mode === 'pop') ev.push({ type: 'start', play });
    else { lane.queue.push(play); activate(board, ev); }
    return ev;
  }

  function cancelFrom(seat: Seat, k: number): DirectorEvent[] {
    const ev: DirectorEvent[] = [];
    const board = boardOf(seat);
    const lane = lanes[board];
    for (const p of [...live.values()]) {
      if (p.seat !== seat || p.actionIndex < k) continue;
      live.delete(p.id);
      const qi = lane.queue.findIndex((q) => q.id === p.id);
      if (qi >= 0) lane.queue.splice(qi, 1);
      if (lane.active?.id === p.id) lane.active = null;
      ev.push({ type: 'cancel', id: p.id });
    }
    activate(board, ev);
    return ev;
  }

  function mem(g: GameState, s: Seat): SeatMem {
    const p = g.players[s];
    return { pending: p.pending, board: p.board, sig: pieceSig(p.board) };
  }

  function ambient(g: GameState, s: Seat): DirectorEvent {
    return { type: 'ambient', plan: buildAmbientPlan(g.maps[s], g.players[s].board, boardOf(s), s) };
  }

  function roundEnd(g: GameState, round: number, final: boolean): RoundEndInfo {
    const seats: SeatEnd[] = ([0, 1] as Seat[]).map((s) => {
      const p = g.players[s];
      const score = p.rounds[p.rounds.length - 1] ?? { round, deliveries: 0, colours: [], halts: 0, orders: [], total: 0 };
      const map = g.maps[s];
      const a = analyze(map, p.board);
      const depotXY = [map.depot % GRID, Math.floor(map.depot / GRID)];
      const ticks = score.colours.map((color) => {
        const cells = map.stations.filter((st) => st.color === color).map((st) => st.cell);
        const far = (c: number): number => Math.abs((c % GRID) - depotXY[0]) + Math.abs(Math.floor(c / GRID) - depotXY[1]);
        return { color, cell: far(cells[0]) >= far(cells[1]) ? cells[0] : cells[1] };
      });
      const halts = p.board.pieces.filter((pc, i) => pc.kind === 'halt' && a.groupInN(pc.cell, 0) && i >= 0).map((pc) => pc.cell);
      return { seat: s, board: boardOf(s), score, ticks, halts, orders: score.orders, looseEnds: final ? a.looseEnds : [] };
    });
    return { round, final, seats };
  }

  return {
    log,
    submit,
    finished(id) {
      const ev: DirectorEvent[] = [];
      live.delete(id);
      for (const k of ['own', 'opp'] as BoardKey[]) {
        if (lanes[k].active?.id === id) { lanes[k].active = null; activate(k, ev); }
      }
      return ev;
    },
    feed(g, seat) {
      me = seat;
      const ev: DirectorEvent[] = [];
      const key = `${g.seed}:${g.pairId}:${g.maps[0].id}:${g.maps[1].id}`;
      if (prev && (prev.key !== key || g.round < prev.round)) {
        resetLanes();
        ev.push({ type: 'reset' });
        prev = null;
      }
      if (!prev) {
        prev = { key, round: g.round, phase: g.phase, seats: [mem(g, 0), mem(g, 1)], game: g };
        ev.push(ambient(g, 0), ambient(g, 1));
        return ev;
      }
      const advanced = g.round > prev.round || (g.phase === 'over' && prev.phase !== 'over');
      if (advanced) {
        // Round end: ticks, no runs. Whatever was queued is dropped (a run in progress finishes by itself).
        for (const k of ['own', 'opp'] as BoardKey[]) lanes[k].queue = [];
        ev.push({ type: 'roundEnd', info: roundEnd(g, prev.round, g.phase === 'over') });
        prev = { key, round: g.round, phase: g.phase, seats: [mem(g, 0), mem(g, 1)], game: g };
        ev.push(ambient(g, 0), ambient(g, 1));
        return ev;
      }
      const next: [SeatMem, SeatMem] = [mem(g, 0), mem(g, 1)];
      for (const s of [0, 1] as Seat[]) {
        const before = prev.seats[s], after = next[s];
        let k = 0;
        while (k < before.pending.length && k < after.pending.length && actionKey(before.pending[k]) === actionKey(after.pending[k])) k++;
        if (k < before.pending.length) ev.push(...cancelFrom(s, k));
        const added = after.pending.slice(k);
        if (added.length > 0) {
          const p = g.players[s];
          let b1 = after.board;
          for (let i = added.length - 1; i >= 0; i--) {
            const b0 = boardWithout(b1, [added[i]]);
            const cs = diffCompletions(g.maps[s], b0, b1, g.orders, p.ordersDone);
            const used = new Set<number>();
            cs.forEach((c, ci) => {
              if (c.kind !== 'pair') return;
              const idx = cs.findIndex((x, xi) => x.kind === 'order' && !used.has(xi) && x.from === c.from && x.to === c.to);
              let merged: Play['order'] = null;
              if (idx >= 0) { used.add(idx); merged = cs[idx] as Play['order']; }
              used.add(ci);
              ev.push(...submit(s, boardOf(s), c, k + i, g.round, merged, { map: g.maps[s], state: b1 }));
            });
            cs.forEach((c, ci) => {
              if (!used.has(ci)) ev.push(...submit(s, boardOf(s), c, k + i, g.round, null, { map: g.maps[s], state: b1 }));
            });
            b1 = b0;
          }
        }
        if (before.sig !== after.sig) ev.push(ambient(g, s));
      }
      prev = { key, round: g.round, phase: g.phase, seats: next, game: g };
      return ev;
    },
  };
}

/** Projected points of the running round (for the small "+n" next to the score badge). Pure preview, never booked here. */
export function projectedRound(map: MapDef, board: BoardState): number {
  const a = analyze(map, board);
  return a.delivering.length * DELIVERY + a.haltsInN * HALT;
}
