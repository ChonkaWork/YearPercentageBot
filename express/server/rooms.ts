// Game rooms (PLAN 6.1). No socket code: hub.ts adapts real sockets to `Conn`, tests drive it with fake ones.
import { randomBytes } from 'node:crypto';
import { applyIntent, decodeGame, encodeGame, newGame, redactFor } from '../src/engine/index.ts';
import { MAP_PAIRS } from '../src/content/maps.ts';
import { hash32 } from '../src/shared/rng.ts';
import type { Action, GameState, Intent, IntentError, MapMode, MapPair, PieceKind, Seat } from '../src/shared/types.ts';
import { ROOM_CODE_ALPHABET, WIRE_LIMITS, WIRE_VERSION, type C2S, type RoomError, type RoomView, type S2C } from '../src/shared/wire.ts';
import type { RoomStore, SavedRoom } from './store.ts';

export interface Conn { receive(data: unknown): void; close(): void }

export const DEFAULT_NAME = 'Машиніст';
export const ABANDONED_MS = 10 * 60 * 1000;   // game over or never started, both seats away
const KINDS: readonly PieceKind[] = ['straight', 'curve', 'switch', 'cross', 'dcurve', 'halt', 'bridge', 'tunnelS', 'tunnelC'];
const CODE_LEN = 4;

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const isInt = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;

export function cleanName(raw: string): string {
  // eslint-disable-next-line no-control-regex
  const stripped = raw.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim();
  const cut = Array.from(stripped).slice(0, WIRE_LIMITS.nameChars).join('').trim();
  return cut === '' ? DEFAULT_NAME : cut;
}

function parseAction(x: unknown): Action | null {
  if (!isObj(x)) return null;
  if (x.t === 'floo') return isInt(x.die, 3, 3) && isInt(x.cell, 0, 48) ? { t: 'floo', die: 3, cell: x.cell } : null;
  if (x.t === 'piece') {
    if (!isInt(x.die, 0, 3) || !isInt(x.cell, 0, 48) || !isInt(x.rot, 0, 3)) return null;
    if (typeof x.kind !== 'string' || !KINDS.includes(x.kind as PieceKind)) return null;
    return { t: 'piece', die: x.die as 0 | 1 | 2 | 3, kind: x.kind as PieceKind, cell: x.cell, rot: x.rot as 0 | 1 | 2 | 3 };
  }
  return null;
}

function parseIntent(x: unknown): Intent | null {
  if (!isObj(x)) return null;
  switch (x.t) {
    case 'willow': return isInt(x.cell, 0, 48) ? { t: 'willow', cell: x.cell } : null;
    case 'act': {
      const action = parseAction(x.action);
      return action ? { t: 'act', action } : null;
    }
    case 'undo': case 'reset': case 'done': return { t: x.t };
    default: return null;
  }
}

/** Strict parse of one client frame; null for anything malformed or unknown. Exported for tests. */
export function parseFrame(data: unknown): C2S | { t: 'bad_version' } | null {
  if (typeof data !== 'string' || data.length > WIRE_LIMITS.frameBytes) return null;
  let v: unknown;
  try {
    v = JSON.parse(data);
  } catch {
    return null;
  }
  if (!isObj(v)) return null;
  const str = (x: unknown, max: number): x is string => typeof x === 'string' && x.length <= max;
  switch (v.t) {
    case 'hello': return v.v === WIRE_VERSION ? { t: 'hello', v: 1 } : { t: 'bad_version' };
    case 'create': return str(v.name, 256) ? { t: 'create', name: v.name, ...(v.mapMode === 'same' || v.mapMode === 'different' ? { mapMode: v.mapMode } : {}) } : null;
    case 'join': return str(v.code, 32) && str(v.name, 256) ? { t: 'join', code: v.code, name: v.name } : null;
    case 'rejoin': return str(v.code, 32) && str(v.token, 128) ? { t: 'rejoin', code: v.code, token: v.token } : null;
    case 'intent': {
      const intent = parseIntent(v.intent);
      return intent ? { t: 'intent', intent } : null;
    }
    case 'rematch': return { t: 'rematch' };
    case 'leave': return { t: 'leave' };
    case 'pong': return { t: 'pong' };
    default: return null;
  }
}

interface Sock {
  send: (frame: string) => void;
  kill: () => void;
  room: Room | null;
  seat: Seat;
  lastSeen: number;
  tokens: number;
  lastRefill: number;
  lastWarn: number;
  lastPing: number;
  alive: boolean;
}
interface SeatRec { name: string; token: string; sock: Sock | null }
interface Room {
  code: string;
  seats: [SeatRec | null, SeatRec | null];
  game: GameState | null;
  rematch: [boolean, boolean];
  gamesPlayed: number;
  firstSeed: number;
  mapMode: MapMode;
  rev: number;
  lastActive: number;
  awaySince: number | null;       // both seats disconnected since
}

export interface RoomsOptions {
  store: RoomStore | null;
  now?: () => number;
  random?: () => number;
  pairs?: MapPair[];
  /** Easy fixed code (e.g. '1111') given to a new room whenever it is free; other rooms get random codes. */
  homeCode?: string | null;
}

export class Rooms {
  private rooms = new Map<string, Room>();
  private socks = new Set<Sock>();
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly pairs: MapPair[];
  private readonly store: RoomStore | null;
  private disposed = false;

  constructor(o: RoomsOptions) {
    this.now = o.now ?? Date.now;
    this.random = o.random ?? Math.random;
    this.pairs = o.pairs ?? MAP_PAIRS;
    this.homeCode = o.homeCode ?? null;
    this.store = o.store;
    if (this.store) this.restore(this.store);
  }

  connect(send: (frame: string) => void, kill: () => void): Conn {
    const t = this.now();
    const sock: Sock = { send, kill, room: null, seat: 0, lastSeen: t, tokens: WIRE_LIMITS.burst, lastRefill: t, lastWarn: -Infinity, lastPing: t, alive: true };
    if (this.disposed) {
      sock.alive = false;
      try { kill(); } catch { /* ignore */ }
      return { receive: () => {}, close: () => {} };
    }
    this.socks.add(sock);
    this.emit(sock, { t: 'welcome', app: 'chuh-hub', v: 1 });
    this.emit(sock, { t: 'rooms', open: this.openRooms() });
    return {
      receive: (data) => {
        try {
          this.receive(sock, data);
        } catch {
          /* a frame must never take the hub down */
        }
      },
      close: () => {
        try {
          this.drop(sock);
        } catch {
          /* ignore */
        }
      },
    };
  }

  /** Ping, dead-socket and room sweep. The hub calls it every second. */
  tick(): void {
    if (this.disposed) return;
    const t = this.now();
    for (const s of [...this.socks]) {
      if (t - s.lastSeen > WIRE_LIMITS.deadMs) {
        this.terminate(s);
      } else if (t - s.lastPing >= WIRE_LIMITS.pingMs) {
        s.lastPing = t;
        this.emit(s, { t: 'ping' });
      }
    }
    let changed = false;
    for (const room of [...this.rooms.values()]) {
      const over = room.game === null || room.game.phase === 'over';
      const abandoned = over && room.awaySince !== null && t - room.awaySince > ABANDONED_MS;
      if (t - room.lastActive > WIRE_LIMITS.roomIdleMs || abandoned) {
        this.deleteRoom(room);
        changed = true;
      }
    }
    if (changed) this.broadcastRooms();
  }

  stats(): { rooms: number; sockets: number } {
    return { rooms: this.rooms.size, sockets: this.socks.size };
  }

  /** Persistable form of every room (also used by tests to check invariants). */
  snapshot(): SavedRoom[] {
    return [...this.rooms.values()].map((r) => this.toSaved(r));
  }

  dispose(): void {
    this.disposed = true;
    for (const s of [...this.socks]) {
      s.alive = false;
      try { s.kill(); } catch { /* ignore */ }
    }
    this.socks.clear();
    this.rooms.clear();
  }

  // ---- sockets ----

  private emit(s: Sock, frame: S2C): void {
    if (!s.alive) return;
    try {
      s.send(JSON.stringify(frame));
    } catch {
      /* a broken socket is reaped by the liveness sweep */
    }
  }

  private reject(s: Sock, error: IntentError | RoomError): void {
    this.emit(s, { t: 'rejected', error });
  }

  private terminate(s: Sock): void {
    s.alive = false;
    try { s.kill(); } catch { /* ignore */ }
    this.drop(s);
  }

  private drop(s: Sock): void {
    if (!this.socks.delete(s) && !s.room) return;
    s.alive = false;
    const had = s.room !== null;
    this.detach(s);
    if (had) this.broadcastRooms();
  }

  /** Takes the socket out of its room, keeping the seat reserved. */
  private detach(s: Sock): void {
    const room = s.room;
    s.room = null;
    if (!room) return;
    const rec = room.seats[s.seat];
    if (rec && rec.sock === s) {
      rec.sock = null;
      if (!room.seats[0]?.sock && !room.seats[1]?.sock) room.awaySince = this.now();
      this.broadcastState(room);
    }
  }

  private take(s: Sock): boolean {
    const t = this.now();
    s.tokens = Math.min(WIRE_LIMITS.burst, s.tokens + ((t - s.lastRefill) / 1000) * WIRE_LIMITS.msgsPerSec);
    s.lastRefill = t;
    if (s.tokens < 1) return false;
    s.tokens -= 1;
    return true;
  }

  private receive(s: Sock, data: unknown): void {
    if (this.disposed || !s.alive) return;
    const t = this.now();
    s.lastSeen = t;
    if (!this.take(s)) {
      if (t - s.lastWarn >= 1000) {
        s.lastWarn = t;
        this.reject(s, 'rate_limited');
      }
      return;
    }
    const f = parseFrame(data);
    if (!f) return this.reject(s, 'bad_frame');
    switch (f.t) {
      case 'bad_version':
        this.reject(s, 'bad_version');
        return this.terminate(s);
      case 'hello': case 'pong':
        return;
      case 'create': return this.create(s, f.name, f.mapMode ?? 'same');
      case 'join': return this.join(s, f.code, f.name);
      case 'rejoin': return this.rejoin(s, f.code, f.token);
      case 'intent': return this.intent(s, f.intent);
      case 'rematch': return this.rematch(s);
      case 'leave':
        if (s.room) {
          this.detach(s);
          this.emit(s, { t: 'rooms', open: this.openRooms() });
          this.broadcastRooms();
        }
        return;
    }
  }

  // ---- room operations ----

  private readonly homeCode: string | null;

  private newCode(): string {
    if (this.homeCode && !this.rooms.has(this.homeCode)) return this.homeCode;
    for (let i = 0; i < 1000; i++) {
      let c = '';
      for (let k = 0; k < CODE_LEN; k++) c += ROOM_CODE_ALPHABET[Math.floor(this.random() * ROOM_CODE_ALPHABET.length)];
      if (!this.rooms.has(c)) return c;
    }
    // the random source is degenerate: scan for any free code
    for (const a of ROOM_CODE_ALPHABET) for (const b of ROOM_CODE_ALPHABET) {
      const c = `${a}${b}AA`;
      if (!this.rooms.has(c)) return c;
    }
    return 'ZZZZ';
  }

  private seed(): number {
    return Math.floor(this.random() * 2 ** 31) % 2 ** 31;
  }

  private pick(firstSeed: number, index: number): { pair: MapPair; swap: boolean } {
    const idx = (hash32(firstSeed) + Math.floor(index / 2)) % this.pairs.length;
    return { pair: this.pairs[idx], swap: index % 2 === 1 };
  }

  private startGame(room: Room): void {
    const seed = room.gamesPlayed === 0 ? room.firstSeed : this.seed();
    room.game = newGame({ seed, ...this.pick(room.firstSeed, room.gamesPlayed), sameMap: room.mapMode === 'same' });
  }

  private seat(room: Room, s: Sock, idx: Seat, name: string, token: string): void {
    const rec = room.seats[idx];
    if (rec) {
      rec.sock = s;
      rec.name = name || rec.name;
    } else {
      room.seats[idx] = { name, token, sock: s };
    }
    s.room = room;
    s.seat = idx;
    room.awaySince = null;
    room.lastActive = this.now();
    this.emit(s, { t: 'seated', code: room.code, seat: idx, token: token });
  }

  private create(s: Sock, rawName: string, mapMode: MapMode): void {
    if (s.room) this.detach(s);
    if (this.rooms.size >= WIRE_LIMITS.rooms) return this.reject(s, 'limit_reached');
    const t = this.now();
    const room: Room = {
      code: this.newCode(), seats: [null, null], game: null, rematch: [false, false], gamesPlayed: 0,
      firstSeed: this.seed(), mapMode, rev: 0, lastActive: t, awaySince: null,
    };
    this.rooms.set(room.code, room);
    this.seat(room, s, 0, cleanName(rawName), randomBytes(12).toString('hex'));
    this.afterChange(room);
    this.broadcastRooms();
  }

  private join(s: Sock, rawCode: string, rawName: string): void {
    const room = this.rooms.get(rawCode.trim().toUpperCase());
    if (!room) return this.reject(s, 'no_room');
    if (room.seats[1]) return this.reject(s, 'room_full');
    if (s.room) this.detach(s);
    this.seat(room, s, 1, cleanName(rawName), randomBytes(12).toString('hex'));
    if (!room.game) this.startGame(room);
    this.afterChange(room);
    this.broadcastRooms();
  }

  private rejoin(s: Sock, rawCode: string, token: string): void {
    const room = this.rooms.get(rawCode.trim().toUpperCase());
    if (!room) return this.reject(s, 'no_room');
    const idx: Seat | null = room.seats[0]?.token === token ? 0 : room.seats[1]?.token === token ? 1 : null;
    if (idx === null) return this.reject(s, 'bad_token');
    if (s.room) this.detach(s);
    const rec = room.seats[idx] as SeatRec;
    const old = rec.sock;
    if (old && old !== s) {
      old.room = null;           // its close event must not mark the seat away
      rec.sock = null;
      this.terminate(old);
    }
    this.seat(room, s, idx, '', rec.token);
    this.afterChange(room);
    this.broadcastRooms();
  }

  private intent(s: Sock, intent: Intent): void {
    const room = s.room;
    if (!room) return this.reject(s, 'not_in_room');
    if (!room.game) return this.reject(s, 'wrong_phase');
    const r = applyIntent(room.game, s.seat, intent);
    if (!r.ok) return this.reject(s, r.error);
    room.game = r.state;
    room.lastActive = this.now();
    this.afterChange(room);
  }

  private rematch(s: Sock): void {
    const room = s.room;
    if (!room) return this.reject(s, 'not_in_room');
    if (!room.game || room.game.phase !== 'over') return this.reject(s, 'wrong_phase');
    room.rematch[s.seat] = true;
    room.lastActive = this.now();
    if (room.rematch[0] && room.rematch[1]) {
      room.gamesPlayed += 1;
      room.rematch = [false, false];
      this.startGame(room);
    }
    this.afterChange(room);
  }

  // ---- output ----

  private view(room: Room, seat: Seat): RoomView {
    const seatView = (i: 0 | 1): { name: string; connected: boolean } | null => {
      const r = room.seats[i];
      return r ? { name: r.name, connected: r.sock !== null } : null;
    };
    return {
      code: room.code, rev: room.rev, seats: [seatView(0), seatView(1)],
      game: room.game ? redactFor(room.game, seat) : null,
      rematch: [room.rematch[0], room.rematch[1]], gamesPlayed: room.gamesPlayed, mapMode: room.mapMode,
    };
  }

  private broadcastState(room: Room): void {
    room.rev += 1;
    for (const i of [0, 1] as const) {
      const sock = room.seats[i]?.sock;
      if (sock) this.emit(sock, { t: 'state', room: this.view(room, i) });
    }
  }

  private afterChange(room: Room): void {
    this.broadcastState(room);
    this.store?.save(this.toSaved(room));
  }

  private openRooms(): { code: string; name: string; mapMode: MapMode }[] {
    const out: { code: string; name: string; mapMode: MapMode }[] = [];
    for (const r of this.rooms.values()) {
      const host = r.seats[0];
      if (host && host.sock && !r.seats[1]) out.push({ code: r.code, name: host.name, mapMode: r.mapMode });
    }
    return out;
  }

  private broadcastRooms(): void {
    const open = this.openRooms();
    for (const s of this.socks) if (!s.room) this.emit(s, { t: 'rooms', open });
  }

  // ---- persistence ----

  private toSaved(room: Room): SavedRoom {
    const seat = (r: SeatRec | null): { name: string; token: string } | null => (r ? { name: r.name, token: r.token } : null);
    return {
      v: 1, code: room.code, seats: [seat(room.seats[0]), seat(room.seats[1])],
      game: room.game ? encodeGame(room.game) : null, rematch: [room.rematch[0], room.rematch[1]],
      gamesPlayed: room.gamesPlayed, firstSeed: room.firstSeed, mapMode: room.mapMode, savedAt: this.now(),
    };
  }

  private restore(store: RoomStore): void {
    for (const saved of store.load()) {
      if (this.rooms.size >= WIRE_LIMITS.rooms) break;
      let game: GameState | null = null;
      if (saved.game !== null) {
        game = decodeGame(saved.game);
        if (!game) {
          store.remove(saved.code);
          continue;
        }
      }
      if (!saved.seats[0] || (game !== null && !saved.seats[1])) {
        store.remove(saved.code);
        continue;
      }
      const rec = (x: { name: string; token: string } | null): SeatRec | null => (x ? { name: x.name, token: x.token, sock: null } : null);
      this.rooms.set(saved.code, {
        code: saved.code, seats: [rec(saved.seats[0]), rec(saved.seats[1])], game, rematch: saved.rematch,
        gamesPlayed: saved.gamesPlayed, firstSeed: saved.firstSeed,
        mapMode: saved.mapMode ?? 'different',      // rooms saved before the map mode existed kept two maps
        rev: 0,
        lastActive: Math.min(saved.savedAt, this.now()), awaySince: this.now(),
      });
    }
  }

  private deleteRoom(room: Room): void {
    this.rooms.delete(room.code);
    this.store?.remove(room.code);
    for (const i of [0, 1] as const) {
      const sock = room.seats[i]?.sock;
      if (sock) {
        sock.room = null;
        this.emit(sock, { t: 'rejected', error: 'no_room' });
      }
    }
  }
}
