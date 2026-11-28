// The link director of «Нічний рейс» (PLAN-V2 6.3): pure and time-free. It is fed session snapshots of the night game and answers
// with events for the link runtime and the screen: one run per link at the moment my own action appears, at most 3 waiting,
// cancel on undo, the ambient train and bus (my longest lines), and the round end (the opponent's new pieces draw in, the quest
// rosettes flip). No DOM, no timers, no audio. The "no leaks" rule: nothing the director emits during `place` carries a score.
import { diffLinks, longestLine, type Link } from '../engine2';
import type { Seat } from '../shared/types';
import type { Action2, Game2State, Layout2, Net, Placed2, QuestId } from '../shared/types2';

export type BoardKey = 'own' | 'opp';
export type PlayMode = 'run' | 'highlight' | 'pop';

export interface LinkPlay {
  id: number;
  seat: Seat;
  board: BoardKey;
  far: boolean;
  mode: PlayMode;
  /** The two exits that were joined; null for a play that only flashes the castle windows. */
  link: Link | null;
  /** The action lit the ninth window: the windows flash and the pop of 9.1 shows. */
  castleFull: boolean;
  actionIndex: number;
  round: number;
  /** The layout and the pieces at the moment of the action: the route is computed from them. */
  layout: Layout2;
  pieces: Placed2[];
}

export interface AmbientLine { net: Net; cells: number[] }
export interface AmbientPlan {
  board: BoardKey;
  seat: Seat;
  layout: Layout2;
  pieces: Placed2[];
  /** At most one rail line (the train) and one road line (the bus); each has at least `AMBIENT_MIN` cells. */
  lines: AmbientLine[];
}

export interface QuestFlip { quest: QuestId; seat: Seat; board: BoardKey; rank: 'first' | 'second' }
export interface RoundEndInfo {
  round: number;
  /** The seventh round ended: the phase is now `sealed`. */
  last: boolean;
  toast: 'roundEnd' | 'lastRound' | null;
  /** The opponent's cells whose pieces draw themselves on the mini board (placement order). */
  drawIn: number[];
  /** The opponent's new links, each shown as a gold route highlight on their board. */
  oppLinks: { slots: [number, number]; via: Link['via'] }[];
  /** The opponent's board after the round: the routes of `oppLinks` are computed from it. */
  oppBoard: { layout: Layout2; pieces: Placed2[] };
  questFlips: QuestFlip[];
}

export type LinkEvent =
  | { type: 'start'; play: LinkPlay }
  | { type: 'cancel'; id: number }
  | { type: 'ambient'; plan: AmbientPlan }
  | { type: 'roundEnd'; info: RoundEndInfo }
  | { type: 'reset' };

export interface LinkLogEntry { seat: Seat; slots: [number, number] | null; played: PlayMode }

export const MAX_WAITING = 3;
export const AMBIENT_MIN = 3;

const actionKey = (a: Action2): string => JSON.stringify(a);

/** Pieces as they were before the given actions were taken. */
const piecesWithout = (pieces: Placed2[], actions: Action2[]): Placed2[] => {
  const cells = new Set(actions.map((a) => a.cell));
  return pieces.filter((p) => !cells.has(p.cell));
};

const pieceSig = (pieces: Placed2[]): string => pieces.map((p) => `${p.cell}.${p.kind}.${p.rot}.${p.flip ? 1 : 0}`).sort().join(',');

/** The ambient plan of one board: the longest rail line and the longest road line, each only from 3 cells. */
export function buildAmbientPlan(layout: Layout2, pieces: Placed2[], board: BoardKey, seat: Seat): AmbientPlan {
  const lines: AmbientLine[] = [];
  for (const net of ['rail', 'road'] as Net[]) {
    const cells = longestLine(pieces, net);
    if (cells.length >= AMBIENT_MIN) lines.push({ net, cells });
  }
  return { board, seat, layout, pieces, lines };
}

interface SeatMem { pending: Action2[]; pieces: Placed2[]; sig: string; questsDone: Partial<Record<QuestId, number>> }
interface Prev { key: string; round: number; phase: Game2State['phase']; seats: [SeatMem, SeatMem] }
interface Lane { active: LinkPlay | null; queue: LinkPlay[] }

export interface LinkDirector {
  feed(game: Game2State, me: Seat): LinkEvent[];
  /** The runtime reports that a run, highlight or pop has completely finished. */
  finished(playId: number): LinkEvent[];
  readonly log: LinkLogEntry[];
}

export function createLinkDirector(o: { reduced: () => boolean }): LinkDirector {
  let prev: Prev | null = null;
  let me: Seat = 0;
  let nextId = 1;
  const log: LinkLogEntry[] = [];
  const lane: Lane = { active: null, queue: [] };
  const live = new Map<number, LinkPlay>();

  const memOf = (g: Game2State, s: Seat): SeatMem => {
    const p = g.players[s];
    return { pending: p.pending, pieces: p.pieces, sig: pieceSig(p.pieces), questsDone: p.questsDone };
  };

  function activate(ev: LinkEvent[]): void {
    if (lane.active || lane.queue.length === 0) return;
    lane.active = lane.queue.shift() as LinkPlay;
    ev.push({ type: 'start', play: lane.active });
  }

  function submit(g: Game2State, link: Link | null, castleFull: boolean, actionIndex: number, pieces: Placed2[]): LinkEvent[] {
    const ev: LinkEvent[] = [];
    let mode: PlayMode = o.reduced() ? 'highlight' : 'run';
    if (lane.active !== null && lane.queue.length >= MAX_WAITING) mode = 'pop';
    const play: LinkPlay = {
      id: nextId++, seat: me, board: 'own', far: false, mode, link, castleFull, actionIndex, round: g.round, layout: g.layout, pieces,
    };
    live.set(play.id, play);
    if (live.size > 64) live.delete(live.keys().next().value as number);
    log.push({ seat: me, slots: link ? link.slots : null, played: mode });
    if (mode === 'pop') ev.push({ type: 'start', play });
    else { lane.queue.push(play); activate(ev); }
    return ev;
  }

  function cancelFrom(k: number): LinkEvent[] {
    const ev: LinkEvent[] = [];
    for (const p of [...live.values()]) {
      if (p.actionIndex < k) continue;
      live.delete(p.id);
      const qi = lane.queue.findIndex((q) => q.id === p.id);
      if (qi >= 0) lane.queue.splice(qi, 1);
      if (lane.active?.id === p.id) lane.active = null;
      ev.push({ type: 'cancel', id: p.id });
    }
    activate(ev);
    return ev;
  }

  function ambient(g: Game2State): LinkEvent {
    return { type: 'ambient', plan: buildAmbientPlan(g.layout, g.players[me].pieces, 'own', me) };
  }

  function roundEnd(g: Game2State, p: Prev): RoundEndInfo {
    const opp: Seat = me === 0 ? 1 : 0;
    const final = g.phase !== 'place';
    const fresh = g.players[opp].pieces.filter((pc) => pc.round === p.round);
    let cur = g.players[opp].pieces.filter((pc) => pc.round !== p.round);
    const oppLinks: RoundEndInfo['oppLinks'] = [];
    for (const pc of fresh) {
      const next = [...cur, pc];
      for (const l of diffLinks(g.layout, cur, next).links) oppLinks.push({ slots: l.slots, via: l.via });
      cur = next;
    }
    const flips: QuestFlip[] = [];
    for (const s of [0, 1] as Seat[]) {
      const was = p.seats[s].questsDone;
      const now = g.players[s].questsDone;
      for (const q of g.quests) {
        if (now[q] === undefined || was[q] !== undefined) continue;
        const other = g.players[s === 0 ? 1 : 0].questsDone[q];
        flips.push({ quest: q, seat: s, board: s === me ? 'own' : 'opp', rank: other !== undefined && other < (now[q] as number) ? 'second' : 'first' });
      }
    }
    flips.sort((a, b) => (a.board === b.board ? 0 : a.board === 'own' ? -1 : 1));
    return {
      round: p.round, last: final,
      toast: final ? null : g.round === 7 ? 'lastRound' : 'roundEnd',
      drawIn: fresh.map((pc) => pc.cell),
      oppLinks, oppBoard: { layout: g.layout, pieces: g.players[opp].pieces }, questFlips: flips,
    };
  }

  return {
    log,
    finished(id) {
      const ev: LinkEvent[] = [];
      live.delete(id);
      if (lane.active?.id === id) { lane.active = null; activate(ev); }
      return ev;
    },
    feed(g, seat) {
      me = seat;
      const ev: LinkEvent[] = [];
      const key = `${g.seed}`;
      if (prev && (prev.key !== key || g.round < prev.round)) {
        lane.active = null; lane.queue = []; live.clear();
        ev.push({ type: 'reset' });
        prev = null;
      }
      const mems: [SeatMem, SeatMem] = [memOf(g, 0), memOf(g, 1)];
      if (!prev) {
        prev = { key, round: g.round, phase: g.phase, seats: mems };
        ev.push(ambient(g));
        return ev;
      }
      const advanced = g.round > prev.round || (g.phase !== 'place' && prev.phase === 'place');
      if (advanced) {
        // Round end: draw-ins and flips, no runs. Whatever was queued is dropped (a run in progress finishes by itself).
        lane.queue = [];
        ev.push({ type: 'roundEnd', info: roundEnd(g, prev) });
        prev = { key, round: g.round, phase: g.phase, seats: mems };
        ev.push(ambient(g));
        return ev;
      }
      const before = prev.seats[me], after = mems[me];
      let k = 0;
      while (k < before.pending.length && k < after.pending.length && actionKey(before.pending[k]) === actionKey(after.pending[k])) k++;
      if (k < before.pending.length) ev.push(...cancelFrom(k));
      const added = after.pending.slice(k);
      if (added.length > 0 && g.phase === 'place') {
        const found: { i: number; links: Link[]; castleFull: boolean; pieces: Placed2[] }[] = [];
        let b1 = after.pieces;
        for (let i = added.length - 1; i >= 0; i--) {
          const b0 = piecesWithout(b1, [added[i]]);
          const d = diffLinks(g.layout, b0, b1);
          found.push({ i, links: d.links, castleFull: d.castleFull, pieces: b1 });
          b1 = b0;
        }
        found.reverse();
        for (const f of found) {
          f.links.forEach((l, li) => {
            ev.push(...submit(g, l, f.castleFull && li === f.links.length - 1, k + f.i, f.pieces));
          });
          if (f.links.length === 0 && f.castleFull) ev.push(...submit(g, null, true, k + f.i, f.pieces));
        }
      }
      if (before.sig !== after.sig) ev.push(ambient(g));
      prev = { key, round: g.round, phase: g.phase, seats: mems };
      return ev;
    },
  };
}
