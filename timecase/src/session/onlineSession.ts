// Online Session (docs/PLAN.md 8, 10.1): talks to the hub over one reconnecting socket. No optimistic updates: the hub is the truth.
// Imports only `shared` and `./socket`: the online bundle carries no engine and no case (the hub owns both).
import { STORAGE } from '../shared/constants.ts';
import type { Session, Snapshot } from '../shared/session.ts';
import type { GameView, Intent, Note, Seat } from '../shared/types.ts';
import { WIRE_VERSION, type C2S, type RoomView } from '../shared/wire.ts';
import { createSocket, type EventTargetLike, type TimerLike, type WebSocketCtor } from './socket.ts';

export type { WebSocketCtor } from './socket.ts';
export interface StorageLike { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }

export const SEAT_KEY = STORAGE.session;
export const LINK_DEBOUNCE_MS = 1500;
const SAVE_VERSION = 1;

export interface OnlineOptions {
  url: string;
  storage: StorageLike;
  /** Default player name for `create` / `join` calls that pass none. */
  name?: string;
  WebSocket?: WebSocketCtor;
  /** Storage key of the seat record. Default `timecase.session`. */
  seatKey?: string;
  timers?: TimerLike;
  now?: () => number;
  random?: () => number;
  target?: EventTargetLike | null;
}

export type OnlineSession = Session & {
  /** Debug API (`__timecase.net.cut`): closes the socket and blocks reconnecting for `ms`. */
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

const PHASES = ['brief', 'play', 'final', 'done'];
function validGame(x: unknown): x is GameView {
  return isObj(x) && x.v === 1 && typeof x.phase === 'string' && PHASES.includes(x.phase) && (x.seat === 0 || x.seat === 1)
    && (x.side === 'past' || x.side === 'present') && Array.isArray(x.opened) && Array.isArray(x.available) && isObj(x.clock) && isObj(x.sides)
    && Array.isArray(x.suspects) && Array.isArray(x.pins) && Array.isArray(x.hints) && Array.isArray(x.ready) && isObj(x.partner) && isObj(x.mine);
}

const NOTE_KINDS = ['seq_wrong', 'drawer', 'click', 'code_wrong', 'code_found', 'lab_done'];
function validNote(x: unknown): x is Note {
  return isObj(x) && typeof x.k === 'string' && NOTE_KINDS.includes(x.k)
    && (x.k !== 'code_wrong' || typeof x.text === 'string') && ((x.k !== 'code_found' && x.k !== 'lab_done') || typeof x.node === 'string');
}

function validView(x: unknown): RoomView | null {
  if (!isObj(x) || typeof x.code !== 'string' || typeof x.rev !== 'number') return null;
  if (!Array.isArray(x.seats) || x.seats.length !== 2) return null;
  for (const s of x.seats) {
    if (s !== null && !(isObj(s) && typeof s.name === 'string' && typeof s.connected === 'boolean')) return null;
  }
  if (x.game !== null && !validGame(x.game)) return null;
  return x as unknown as RoomView;
}

export function createOnlineSession(o: OnlineOptions): OnlineSession {
  const timers: TimerLike = o.timers ?? { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) };
  const now = o.now ?? (() => Date.now());
  const key = o.seatKey ?? SEAT_KEY;
  const defaultName = o.name ?? '';
  const listeners = new Set<(s: Snapshot) => void>();

  let seatRec: SeatRecord | null = readSeat(o.storage, key);
  let view: RoomView | null = null;
  let seat: Seat = 0;
  let open: { code: string; name: string }[] = [];
  let lastError: string | null = null;
  let lastNote: Snapshot['lastNote'] = null;
  let noteCount = 0;
  let link: Snapshot['link'] = 'offline';
  let up = false;
  let waiting = false;              // a rejoin / create / join is on its way
  let rejoining = false;
  let queued: C2S | null = null;    // one create/join issued while the link was down
  let linkTimer: unknown = null;
  let disposed = false;
  let snap: Snapshot;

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

  function build(): Snapshot {
    const game = view?.game ?? null;
    const status: Snapshot['status'] = view
      ? (game ? 'game' : 'lobby')
      : (!up || waiting) && !disposed ? 'connecting' : 'idle';
    const connected: [boolean, boolean] = [view?.seats[0]?.connected ?? false, view?.seats[1]?.connected ?? false];
    if (view && !up) connected[seat] = false;
    return {
      status, link, mode: 'online', code: view?.code ?? null, seat,
      names: [view?.seats[0]?.name ?? null, view?.seats[1]?.name ?? null],
      connected, rooms: view ? [] : open, view: game, lastError, lastNote,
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

  function setLink(next: Snapshot['link']): boolean {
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
          open = f.open.filter((r): r is { code: string; name: string } => isObj(r) && typeof r.code === 'string' && typeof r.name === 'string')
            .map((r) => ({ code: r.code, name: r.name }));
          return publish();
        }
        case 'seated': {
          if (typeof f.code !== 'string' || typeof f.token !== 'string' || (f.seat !== 0 && f.seat !== 1)) return;
          seat = f.seat;
          waiting = rejoining = false;
          storeSeat({ code: f.code, token: f.token });
          return publish();
        }
        case 'note': {
          if (!validNote(f.note)) return;
          noteCount += 1;
          lastNote = { n: noteCount, note: f.note };
          return publish();
        }
        case 'state': {
          const v = validView(f.room);
          if (!v) return;
          view = v;
          waiting = rejoining = false;
          lastError = null;
          return publish();
        }
        case 'rejected': {
          if (typeof f.error !== 'string') return;
          const gone = f.error === 'no_room' || f.error === 'bad_token';
          if (gone && (rejoining || view)) {
            clearSeat();
            view = null;
            lastNote = null;
            seat = 0;
          }
          waiting = rejoining = false;
          lastError = f.error;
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
    leave() {
      if (disposed) return;
      socket.send({ t: 'leave' });
      clearSeat();
      queued = null;
      view = null;
      seat = 0;
      waiting = rejoining = false;
      lastError = null;
      lastNote = null;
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
    create(name?: string) {
      request({ t: 'create', name: name || defaultName });
    },
    join(code: string, name?: string) {
      request({ t: 'join', code: code.trim().toUpperCase(), name: name || defaultName });
    },
    debugCut(ms: number) {
      socket.cut(ms);
    },
  };
}
