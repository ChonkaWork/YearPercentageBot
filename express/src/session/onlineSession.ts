// Online Session (PLAN 2.4, 6.2): talks to the hub over one reconnecting socket. No optimistic updates: the hub is the
// truth. Imports only `shared` and `engine/serialize`.
import { decodeGame } from '../engine/serialize';
import { decodeGame2 } from '../engine2/serialize';
import type { RulesetId } from '../shared/ruleset';
import type { Session, SessionSnapshot, StorageLike, TimerLike } from '../shared/session';
import type { Intent, MapMode, Seat } from '../shared/types';
import type { Expansions, Intent2 } from '../shared/types2';
import { WIRE_VERSION, type C2S, type RoomView } from '../shared/wire';
import { createSocket, type EventTargetLike, type WebSocketCtor } from './socket';

export type { WebSocketCtor } from './socket';

export const SEAT_KEY = 'chuh.seat';
export const LINK_DEBOUNCE_MS = 1500;
const SAVE_VERSION = 1;

export interface OnlineOptions {
  url: string;
  name: string;
  storage: StorageLike;
  WebSocket?: WebSocketCtor;
  /** Storage key of the seat token; pass `persistence.keyOf('seat')` to honour `?slot=`. Default `chuh.seat`. */
  seatKey?: string;
  timers?: TimerLike;
  now?: () => number;
  random?: () => number;
  target?: EventTargetLike | null;
}

export interface CreateOptions { rules?: RulesetId; mapMode?: MapMode; expansions?: Expansions }
export type OnlineSession = Session & {
  /** `o` may also be a bare `MapMode` (the v1 signature). A night room ignores the map mode. */
  create(name?: string, o?: CreateOptions | MapMode): void;
  join(code: string, name?: string): void;
  /** Sends a night intent (`intent2` frame). */
  send2(intent: Intent2): void;
  debugCut(ms: number): void;
};

interface SeatRecord { code: string; token: string }

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Accepts the persistence envelope (`{ saveVersion, savedAt, data }`) and a bare record. */
function readSeat(storage: StorageLike, key: string): SeatRecord | null {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const v: unknown = JSON.parse(raw);
    const d = isObj(v) && 'saveVersion' in v ? (v as { data?: unknown }).data : v;
    if (isObj(d) && typeof d.code === 'string' && typeof d.token === 'string' && d.code && d.token) return { code: d.code, token: d.token };
  } catch {
    /* unreadable storage: no seat */
  }
  return null;
}

function validView(x: unknown): RoomView | null {
  if (!isObj(x) || typeof x.code !== 'string' || typeof x.rev !== 'number') return null;
  if (!Array.isArray(x.seats) || x.seats.length !== 2) return null;
  for (const s of x.seats) {
    if (s !== null && !(isObj(s) && typeof s.name === 'string' && typeof s.connected === 'boolean')) return null;
  }
  if (!Array.isArray(x.rematch) || x.rematch.length !== 2 || typeof x.rematch[0] !== 'boolean' || typeof x.rematch[1] !== 'boolean') return null;
  if (typeof x.gamesPlayed !== 'number') return null;
  if (x.game !== null) {
    try {
      const ok = x.rules === 'night' ? decodeGame2(JSON.stringify(x.game)) !== null : decodeGame(JSON.stringify(x.game)) !== null;
      if (!ok) return null;
    } catch {
      return null;
    }
  }
  return x as unknown as RoomView;
}

export function createOnlineSession(o: OnlineOptions): OnlineSession {
  const timers: TimerLike = o.timers ?? { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) };
  const now = o.now ?? (() => Date.now());
  const key = o.seatKey ?? SEAT_KEY;
  const listeners = new Set<(s: SessionSnapshot) => void>();

  let seatRec: SeatRecord | null = readSeat(o.storage, key);
  let view: RoomView | null = null;
  let seat: Seat = 0;
  let open: { code: string; name: string; mapMode?: MapMode; rules?: 'night'; exp?: Expansions }[] = [];
  let lastError: SessionSnapshot['lastError'] = null;
  let link: SessionSnapshot['link'] = 'offline';
  let up = false;
  let waiting = false;              // a rejoin / create / join is on its way
  let rejoining = false;
  let queued: C2S | null = null;    // one create/join issued while the link was down
  let linkTimer: unknown = null;
  let disposed = false;
  let snap: SessionSnapshot;

  const clearSeat = (): void => {
    seatRec = null;
    try {
      o.storage.removeItem(key);
    } catch {
      /* ignore */
    }
  };
  const storeSeat = (rec: SeatRecord): void => {
    seatRec = rec;
    try {
      o.storage.setItem(key, JSON.stringify({ saveVersion: SAVE_VERSION, savedAt: now(), data: rec }));
    } catch {
      /* the in-memory copy still rejoins after a reconnect */
    }
  };

  function build(): SessionSnapshot {
    const game = view?.game ?? null;
    const status: SessionSnapshot['status'] = view
      ? (game ? (game.phase === 'over' ? 'over' : 'playing') : 'lobby')
      : (!up || waiting) && !disposed ? 'connecting' : 'idle';
    const connected: [boolean, boolean] = [view?.seats[0]?.connected ?? false, view?.seats[1]?.connected ?? false];
    if (view && !up) connected[seat] = false;
    return {
      status, mode: 'online', link, code: view?.code ?? null, seat,
      names: [view?.seats[0]?.name ?? '', view?.seats[1]?.name ?? ''],
      connected, game, rematch: view ? [view.rematch[0], view.rematch[1]] : [false, false],
      openRooms: view ? [] : open, lastError,
      mapMode: view ? view.mapMode ?? 'different' : null,
      ...(view?.rules === 'night' ? { rules: 'night' as const } : {}),     // absent = pax
    };
  }
  function publish(): void {
    snap = build();
    for (const fn of [...listeners]) {
      try {
        fn(snap);
      } catch {
        /* a bad subscriber must not break the session */
      }
    }
  }
  snap = build();

  function setLink(next: SessionSnapshot['link']): boolean {
    if (next === link) return false;
    link = next;
    return true;
  }
  function clearLinkTimer(): void {
    if (linkTimer !== null) timers.clear(linkTimer);
    linkTimer = null;
  }

  const socket = createSocket({
    url: o.url, WebSocket: o.WebSocket, timers, now: o.now, random: o.random, target: o.target,
    onOpen() {
      up = true;
      clearLinkTimer();
      setLink('online');
      socket.send({ t: 'hello', v: WIRE_VERSION });
      if (seatRec) {
        rejoining = waiting = true;
        socket.send({ t: 'rejoin', code: seatRec.code, token: seatRec.token });
      } else if (queued) {
        waiting = true;
        socket.send(queued);
      }
      queued = null;
      publish();
    },
    onDown() {
      up = false;
      rejoining = false;
      waiting = false;
      if (disposed) return;
      if ((link === 'online' || link === 'offline') && linkTimer === null) {
        linkTimer = timers.set(() => {
          linkTimer = null;
          if (!up && !disposed && setLink('reconnecting')) publish();
        }, LINK_DEBOUNCE_MS);
      }
      publish();
    },
    onFrame(f) {
      if (disposed) return;
      switch (f.t) {
        case 'rooms': {
          if (!Array.isArray(f.open)) return;
          open = f.open.filter((r): r is { code: string; name: string; mapMode?: MapMode; rules?: 'night'; exp?: Expansions } => isObj(r) && typeof r.code === 'string' && typeof r.name === 'string')
            .map((r) => ({
              code: r.code, name: r.name, ...(r.mapMode === 'same' || r.mapMode === 'different' ? { mapMode: r.mapMode } : {}),
              ...(r.rules === 'night' ? { rules: 'night' as const } : {}),
              ...(isObj(r.exp) && typeof r.exp.rivers === 'boolean' && typeof r.exp.lakes === 'boolean' && (r.exp.rivers || r.exp.lakes) ? { exp: { rivers: r.exp.rivers, lakes: r.exp.lakes } } : {}),
            }));
          return publish();
        }
        case 'seated': {
          if (typeof f.code !== 'string' || typeof f.token !== 'string' || (f.seat !== 0 && f.seat !== 1)) return;
          seat = f.seat;
          waiting = rejoining = false;
          storeSeat({ code: f.code, token: f.token });
          return publish();
        }
        case 'state': {
          const v = validView(f.room);
          if (!v) return;
          view = v;
          waiting = rejoining = false;
          return publish();
        }
        case 'rejected': {
          const error = f.error as unknown as SessionSnapshot['lastError'];
          if (typeof error !== 'string') return;
          const gone = error === 'no_room' || error === 'bad_token';
          if (gone && (rejoining || view)) {
            clearSeat();
            view = null;
            seat = 0;
          }
          waiting = rejoining = false;
          lastError = error;
          return publish();
        }
        default:
      }
    },
  });

  /** A new action starts clean, so the same error twice in a row still reads as a change. */
  function clearError(): void {
    if (lastError === null) return;
    lastError = null;
    publish();
  }

  function request(frame: C2S): void {
    if (disposed) return;
    lastError = null;
    if (socket.isOpen()) {
      waiting = true;
      socket.send(frame);
    } else queued = frame;
    publish();
  }

  return {
    get: () => snap,
    subscribe(fn) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    send(intent: Intent) {
      if (disposed || !up || !view) return; // dropped while the link is down: the UI disables its controls
      clearError();
      socket.send({ t: 'intent', intent });
    },
    send2(intent: Intent2) {
      if (disposed || !up || !view) return;
      clearError();
      socket.send({ t: 'intent2', intent });
    },
    rematch() {
      if (disposed || !up || !view) return;
      clearError();
      socket.send({ t: 'rematch' });
    },
    leave() {
      if (disposed) return;
      socket.send({ t: 'leave' });
      clearSeat();
      queued = null;
      view = null;
      seat = 0;
      waiting = rejoining = false;
      lastError = null;
      publish();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      clearLinkTimer();
      socket.close();
      up = false;
      link = 'offline';
      listeners.clear();
      snap = build();
    },
    // `name` lets the lobby pass a name typed after the session was opened (no reconnect needed)
    create(name?: string, opt?: CreateOptions | MapMode) {
      const co: CreateOptions = typeof opt === 'string' ? { mapMode: opt } : opt ?? {};
      request(co.rules === 'night'
        ? { t: 'create', name: name || o.name, rules: 'night', ...(co.expansions && (co.expansions.rivers || co.expansions.lakes) ? { exp: { rivers: co.expansions.rivers, lakes: co.expansions.lakes } } : {}) }
        : { t: 'create', name: name || o.name, ...(co.mapMode ? { mapMode: co.mapMode } : {}) });
    },
    join(code: string, name?: string) {
      request({ t: 'join', code: code.trim().toUpperCase(), name: name || o.name });
    },
    debugCut(ms: number) {
      socket.cut(ms);
    },
  };
}
