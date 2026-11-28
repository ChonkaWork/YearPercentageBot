// DEV ONLY. A temporary solo session so the UI can be played and screenshotted before WS2's `localSession` lands.
// It applies intents through the engine, plays a greedy bot as seat 1 on the placeholder maps and keeps nothing on disk.
// `sessionHost.ts` uses it only when `createLocalSession` still throws; WS5 can delete this file.
import { applyIntent, newGame, redactFor } from '../engine';
import { mulberry32 } from '../shared/rng';
import { pairForGame, MAP_PAIRS } from '../content/maps';
import { UK } from '../content/uk';
import type { Session, SessionSnapshot } from '../shared/session';
import type { Action, GameState, Intent, MapDef, MapPair, PieceKind, PlacedPiece, PlayerState, Rot, Seat } from '../shared/types';
import { botTurn } from './devBot';

const DEV_MAP: MapDef = {
  id: 'dev-showcase',
  rows: ['.......', '.......', '.......', 'D.r~^..', '.....r.', '.......', '.......'],
  depot: 21,
  stations: [
    { cell: 23, color: 'r', place: 'hogsmeade' }, { cell: 33, color: 'r', place: 'diagon' },
    { cell: 0, color: 'b', place: 'hogwarts' }, { cell: 48, color: 'b', place: 'burrow' },
    { cell: 6, color: 'g', place: 'hagrid' }, { cell: 42, color: 'g', place: 'gringotts' },
    { cell: 4, color: 'y', place: 'godric' }, { cell: 44, color: 'y', place: 'quidditch' },
  ],
};
/** A tiny map pair with a lake and a forest between two red stations, for screenshots (`?pair=dev-showcase`). */
export const DEV_PAIRS: MapPair[] = [{ id: 'dev-showcase', a: DEV_MAP, b: { ...DEV_MAP, id: 'dev-showcase-b' } }];

export interface DevPiece { kind: PieceKind; cell: number; rot: Rot }

export function createDevSession(o: { seed: number; name: string; fast?: boolean; pairId?: string }): Session & { setFast(on: boolean): void } {
  let fast = !!o.fast;
  let gameIndex = 0;
  let status: SessionSnapshot['status'] = 'playing';
  let lastError: SessionSnapshot['lastError'] = null;
  let rematchFlag = false;
  const subs = new Set<(s: SessionSnapshot) => void>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let queue: Intent[] = [];
  let disposed = false;
  const rng = mulberry32(o.seed ^ 0x9e3779b9);

  const make = (): GameState => {
    const forced = o.pairId ? [...MAP_PAIRS, ...DEV_PAIRS].find((p) => p.id === o.pairId) : undefined;
    const pick = forced ? { pair: forced, swap: gameIndex % 2 === 1 } : pairForGame(o.seed, gameIndex);
    return newGame({ seed: o.seed + gameIndex * 7919, pair: pick.pair, swap: pick.swap });
  };
  let g: GameState = make();

  const snap = (): SessionSnapshot => ({
    status, mode: 'solo', link: 'local', code: null, seat: 0, names: [o.name, UK.botName], connected: [true, true],
    game: redactFor(g, 0), rematch: [rematchFlag, true], openRooms: [], lastError,
  });
  const emit = (): void => { const s = snap(); subs.forEach((f) => f(s)); };

  function botWork(): boolean {
    return (g.phase === 'willow' && g.players[1].willowPick === null) || (g.phase === 'place' && !g.players[1].done);
  }
  function schedule(): void {
    if (disposed || timer !== null || status !== 'playing') return;
    if (queue.length === 0) {
      if (!botWork()) return;
      queue = botTurn(g, 1, rng);
      if (queue.length === 0) return;
    }
    timer = setTimeout(() => {
      timer = null;
      const next = queue.shift();
      if (!next) return;
      const r = applyIntent(g, 1, next);
      if (r.ok) { g = r.state; after(); } else queue = [];
      schedule();
    }, fast ? 0 : 500 + Math.floor(rng() * 400));
  }
  function after(): void {
    if (g.phase === 'over') status = 'over';
    emit();
  }

  queueMicrotask(() => schedule());

  return {
    get: snap,
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    send(intent) {
      if (status !== 'playing') return;
      const r = applyIntent(g, 0, intent);
      if (!r.ok) { lastError = r.error; emit(); lastError = null; return; }
      lastError = null;
      g = r.state;
      queue = botWork() ? queue : [];
      after();
      schedule();
    },
    rematch() {
      if (status !== 'over') return;
      gameIndex++; g = make(); status = 'playing'; rematchFlag = false; queue = [];
      emit(); schedule();
    },
    leave() { status = 'idle'; if (timer !== null) clearTimeout(timer); timer = null; emit(); },
    dispose() { disposed = true; if (timer !== null) clearTimeout(timer); subs.clear(); },
    setFast(on) { fast = on; },
    /** Dev tool: appends a piece to a seat's board as if it had been placed this round (bypasses the dice). */
    devAddPiece(seat: Seat, pc: DevPiece) {
      const p = g.players[seat];
      const act: Action = { t: 'piece', die: Math.min(3, p.pending.length) as 0 | 1 | 2 | 3, kind: pc.kind, cell: pc.cell, rot: pc.rot };
      const piece: PlacedPiece = { cell: pc.cell, kind: pc.kind, rot: pc.rot, round: g.round };
      const np: PlayerState = { ...p, pending: [...p.pending, act], board: { ...p.board, pieces: [...p.board.pieces, piece] } };
      g = { ...g, players: seat === 0 ? [np, g.players[1]] : [g.players[0], np] };
      emit();
    },
  } as Session & { setFast(on: boolean): void; devAddPiece(seat: Seat, pc: DevPiece): void };
}

