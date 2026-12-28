// Game rooms (docs/PLAN.md 7). No socket code: hub.ts adapts real sockets to `Conn`, tests drive it with fake ones.
import { randomBytes } from 'node:crypto';
import { applyIntent, newGame } from '../src/engine/engine.ts';
import { plausibleGame } from '../src/engine/plausible.ts';
import { viewFor } from '../src/engine/view.ts';
import type { GameState, Intent, IntentError, Seat } from '../src/shared/types.ts';
import { ROOM_CODE_ALPHABET, WIRE_LIMITS, type RoomError, type RoomView, type S2C } from '../src/shared/wire.ts';
import { CampaignStore, sameCampaign } from './campaign.ts';
import { parseFrame, parseIntent } from './parse.ts';
import type { RoomStore, SavedRoom } from './store.ts';

export { parseFrame, parseIntent, plausibleGame };
export interface Conn { receive(data: unknown): void; close(): void }

export const DEFAULT_NAME = 'Гість';
export const ABANDONED_MS = 10 * 60 * 1000;   // game over or never started, both seats away
const CODE_LEN = 4;

export function cleanName(raw: string): string {
  // eslint-disable-next-line no-control-regex
  const stripped = raw.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim();
  const cut = Array.from(stripped).slice(0, WIRE_LIMITS.nameChars).join('').trim();
  return cut === '' ? DEFAULT_NAME : cut;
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
  lastName: string;               // who was seated last (shown in the room list)
  rev: number;
  lastActive: number;
  awaySince: number | null;       // both seats disconnected (or free) since
}

export interface RoomsOptions {
  store: RoomStore | null;
  now?: () => number;
  random?: () => number;
  /** The household's campaign; default: one that lives in memory only. */
  campaign?: CampaignStore;
  /** Seed of the first game of every room (e2e `--seed`); default: random per room. */
  seed?: number | null;
  /** Easy fixed code (e.g. '1111') given to a new room whenever it is free; other rooms get random codes. */
  homeCode?: string | null;
}

export class Rooms {
  private rooms = new Map<string, Room>();
  private socks = new Set<Sock>();
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly seeded: boolean;
  private readonly fixedSeed: number | null;
  private readonly store: RoomStore | null;
  private readonly campaign: CampaignStore;
  private readonly homeCode: string | null;
  private disposed = false;

  constructor(o: RoomsOptions) {
    this.now = o.now ?? Date.now;
    this.random = o.random ?? Math.random;
    this.seeded = o.random !== undefined;
    this.fixedSeed = o.seed ?? null;
    this.campaign = o.campaign ?? new CampaignStore();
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
    this.emit(sock, { t: 'welcome', app: 'museum-hub', v: 1 });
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
      const over = room.game === null || room.game.phase === 'setup' || room.game.phase === 'won' || room.game.phase === 'lost';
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
      this.markAway(room);
      this.broadcastState(room);
    }
  }

  private markAway(room: Room): void {
    if (!room.seats[0]?.sock && !room.seats[1]?.sock && room.awaySince === null) room.awaySince = this.now();
  }

  /** The socket leaves for good: its seat is freed and its token forgotten. A room with both seats free is deleted. */
  private leaveRoom(s: Sock): void {
    const room = s.room;
    if (!room) return;
    s.room = null;
    const rec = room.seats[s.seat];
    if (!rec || rec.sock !== s) return;
    room.seats[s.seat] = null;
    if (!room.seats[0] && !room.seats[1]) {
      this.deleteRoom(room);
      return;
    }
    this.markAway(room);
    this.afterChange(room);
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
      case 'create': return this.create(s, f.name);
      case 'join': return this.join(s, f.code, f.name);
      case 'rejoin': return this.rejoin(s, f.code, f.token);
      case 'intent': return this.intent(s, f.intent);
      case 'leave':
        if (s.room) {
          this.leaveRoom(s);
          this.emit(s, { t: 'rooms', open: this.openRooms() });
          this.broadcastRooms();
        }
        return;
    }
  }

  // ---- room operations ----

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

  /** The seed of a room's first game. */
  private seed(): number {
    if (this.fixedSeed !== null) return this.fixedSeed;
    return this.seeded ? Math.floor(this.random() * 2 ** 32) : randomBytes(4).readUInt32LE(0);
  }

  private token(): string {
    return randomBytes(12).toString('hex');
  }

  private seat(room: Room, s: Sock, idx: Seat, name: string, token: string): void {
    const rec = room.seats[idx];
    if (rec) {
      rec.sock = s;
      if (name) rec.name = name;
      rec.token = token;
    } else {
      room.seats[idx] = { name, token, sock: s };
    }
    s.room = room;
    s.seat = idx;
    room.awaySince = null;
    room.lastActive = this.now();
    room.lastName = room.seats[idx]!.name;
    this.emit(s, { t: 'seated', code: room.code, seat: idx, token });
  }

  private create(s: Sock, rawName: string): void {
    if (s.room) this.leaveRoom(s);
    if (this.rooms.size >= WIRE_LIMITS.rooms) return this.reject(s, 'limit_reached');
    const name = cleanName(rawName);
    const room: Room = { code: this.newCode(), seats: [null, null], game: null, lastName: name, rev: 0, lastActive: this.now(), awaySince: null };
    this.rooms.set(room.code, room);
    this.seat(room, s, 0, name, this.token());
    this.afterChange(room);
    this.broadcastRooms();
  }

  /** The seat a join would take: the lowest free one, else the lowest one whose socket is gone. */
  private joinSeat(room: Room): Seat | null {
    for (const i of [0, 1] as const) if (!room.seats[i]) return i;
    for (const i of [0, 1] as const) if (!room.seats[i]!.sock) return i;
    return null;
  }

  private join(s: Sock, rawCode: string, rawName: string): void {
    const room = this.rooms.get(rawCode.trim().toUpperCase());
    if (!room) return this.reject(s, 'no_room');
    if (s.room === room) return this.reject(s, 'room_full');
    const idx = this.joinSeat(room);
    if (idx === null) return this.reject(s, 'room_full');
    if (s.room) this.leaveRoom(s);
    if (!this.rooms.has(room.code)) return this.reject(s, 'no_room');
    this.seat(room, s, idx, cleanName(rawName), this.token());
    if (!room.game && room.seats[0] && room.seats[1]) room.game = newGame(this.seed(), { campaign: this.campaign.value });
    this.afterChange(room);
    this.broadcastRooms();
  }

  private rejoin(s: Sock, rawCode: string, token: string): void {
    const room = this.rooms.get(rawCode.trim().toUpperCase());
    if (!room) return this.reject(s, 'no_room');
    const idx: Seat | null = room.seats[0]?.token === token ? 0 : room.seats[1]?.token === token ? 1 : null;
    if (idx === null) return this.reject(s, 'bad_token');
    if (s.room && !(s.room === room && s.seat === idx)) this.leaveRoom(s);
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
    if (!room.game) return this.reject(s, 'bad_phase');
    const before = room.game;
    const r = applyIntent(before, s.seat, intent, this.now());
    if (!r.ok) return this.reject(s, r.error);
    room.game = r.state;
    room.lastActive = this.now();
    const won = !sameCampaign(before.campaign, r.state.campaign);
    if (won) this.campaign.merge(r.state.campaign);
    // this room gets the household's campaign after a win, and again whenever it is back in its setup: another room may
    // have won a night while this one was playing
    if (won || r.state.phase === 'setup') this.adopt(room);
    this.afterChange(room);
    if (won) this.share(room);
  }

  /** Puts the household's campaign into a room. True if that changed it. */
  private adopt(room: Room): boolean {
    if (!room.game || sameCampaign(room.game.campaign, this.campaign.value)) return false;
    room.game = { ...room.game, campaign: this.campaign.value };
    return true;
  }

  /** Every other room that is in its setup sees the newly opened night at once. */
  private share(from: Room): void {
    for (const room of this.rooms.values()) if (room !== from && room.game?.phase === 'setup' && this.adopt(room)) this.afterChange(room);
  }

  // ---- output ----

  private view(room: Room, seat: Seat): RoomView {
    const seatView = (i: 0 | 1): { name: string; connected: boolean } | null => {
      const r = room.seats[i];
      return r ? { name: r.name, connected: r.sock !== null } : null;
    };
    return { code: room.code, rev: room.rev, seats: [seatView(0), seatView(1)], game: room.game ? viewFor(room.game, seat) : null };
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

  /** Every room where a `join` would succeed, with the name of whoever is seated (or was seated last). */
  private openRooms(): { code: string; name: string; live: boolean }[] {
    const out: { code: string; name: string; live: boolean }[] = [];
    for (const r of this.rooms.values()) {
      if (this.joinSeat(r) === null) continue;
      const waiting = r.seats.find((x) => x?.sock);
      const here = waiting ?? r.seats.find((x) => x);
      out.push({ code: r.code, name: here ? here.name : r.lastName, live: !!waiting });
    }
    // whoever is really there comes first: a game of yesterday stays in the list, but nobody should walk into it by mistake
    return out.sort((a, b) => Number(b.live) - Number(a.live));
  }

  private broadcastRooms(): void {
    const open = this.openRooms();
    for (const s of this.socks) if (!s.room) this.emit(s, { t: 'rooms', open });
  }

  // ---- persistence ----

  private toSaved(room: Room): SavedRoom {
    const seat = (r: SeatRec | null): { name: string; token: string } | null => (r ? { name: r.name, token: r.token } : null);
    return { v: 1, code: room.code, seats: [seat(room.seats[0]), seat(room.seats[1])], game: room.game, savedAt: this.now() };
  }

  private restore(store: RoomStore): void {
    for (const saved of store.load()) {
      if (this.rooms.size >= WIRE_LIMITS.rooms) break;
      let game: GameState | null = null;
      if (saved.game !== null) {
        if (!plausibleGame(saved.game)) { store.remove(saved.code); continue; }   // damaged or from another build
        game = saved.game;
        this.campaign.merge(game.campaign);   // a room knows more than the file when the hub died between the two writes
      }
      if (!saved.seats[0] && !saved.seats[1]) {
        store.remove(saved.code);
        continue;
      }
      const rec = (x: { name: string; token: string } | null): SeatRec | null => (x ? { name: x.name, token: x.token, sock: null } : null);
      const seats: Room['seats'] = [rec(saved.seats[0]), rec(saved.seats[1])];
      this.rooms.set(saved.code, {
        code: saved.code, seats, game, lastName: (seats[0] ?? seats[1])!.name, rev: 0,
        lastActive: Math.min(saved.savedAt, this.now()), awaySince: this.now(),
      });
    }
    for (const room of this.rooms.values()) if (room.game?.phase === 'setup') this.adopt(room);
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
