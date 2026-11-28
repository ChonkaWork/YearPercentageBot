// The room logic of the LAN hub as a socket-free class (PLAN 3.11). hub.ts adapts sockets to it.
// Presence is stored per (peer, room); the relay never inspects values and never logs them.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import {
  COALESCE_PER_SEC,
  LAN_LIMITS,
  LAN_WIRE_VERSION,
  ROOM_NAME_RE,
  validPresenceKey,
  type S2C,
} from '../src/net/lanWire.ts';

export interface RelayClock {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export const realClock: RelayClock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as NodeJS.Timeout),
};

export type RelayLimits = { -readonly [K in keyof typeof LAN_LIMITS]: number };

export interface RelayOptions {
  clock?: RelayClock;
  /** Returns `len` random characters from [a-z0-9]; injectable for tests. */
  randomId?: (len: number) => string;
  limits?: Partial<RelayLimits>;
}

/** One socket as seen by the relay. */
export interface Conn {
  /** Peer label once `hello` was accepted. */
  readonly peerId: string | null;
  /** Feed one received frame (string, or anything else for binary: rejected). Never throws. */
  receive(data: unknown): void;
  /** The socket closed. Code 1000 removes the peer at once, anything else starts the grace period. */
  close(code?: number): void;
}

interface RoomPresence {
  data: Record<string, unknown>;
  json: string;
  lastSent: number;
  timer: unknown | null;
}

interface Peer {
  id: string;
  key: string;
  rooms: Map<string, RoomPresence>; // '' is the lobby
  conn: ConnImpl | null;
  graceTimer: unknown | null;
}

const ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const GAP_MS = 1000 / COALESCE_PER_SEC;

function defaultRandomId(len: number): string {
  const b = randomBytes(len);
  let s = '';
  for (let i = 0; i < len; i++) s += ID_CHARS[b[i] % ID_CHARS.length];
  return s;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function sameKey(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

class ConnImpl implements Conn {
  peer: Peer | null = null;
  closed = false;
  lastRx: number;
  tokens: number;
  lastRefill: number;
  lastRateLimited = -Infinity;
  pingTimer: unknown | null = null;

  constructor(
    private readonly relay: Relay,
    readonly sendRaw: (frame: string) => void,
    readonly killSocket: (code: number) => void,
    now: number,
    burst: number,
  ) {
    this.lastRx = now;
    this.tokens = burst;
    this.lastRefill = now;
  }

  get peerId(): string | null {
    return this.peer?.id ?? null;
  }

  receive(data: unknown): void {
    this.relay.onReceive(this, data);
  }

  close(code?: number): void {
    this.relay.onClose(this, code);
  }
}

export class Relay {
  private readonly clock: RelayClock;
  private readonly randomId: (len: number) => string;
  private readonly limits: RelayLimits;
  private readonly peers = new Map<string, Peer>();
  private readonly rooms = new Map<string, Map<string, Peer>>([['', new Map()]]);
  private readonly conns = new Set<ConnImpl>();
  private disposed = false;

  constructor(opts: RelayOptions = {}) {
    this.clock = opts.clock ?? realClock;
    this.randomId = opts.randomId ?? defaultRandomId;
    this.limits = { ...LAN_LIMITS, ...opts.limits };
  }

  connect(send: (frame: string) => void, kill: (code: number) => void = () => {}): Conn {
    const c = new ConnImpl(this, send, kill, this.clock.now(), this.limits.burst);
    this.conns.add(c);
    this.armPing(c);
    return c;
  }

  stats(): { peers: number; connected: number; rooms: number } {
    return { peers: this.peers.size, connected: this.conns.size, rooms: this.rooms.size - 1 };
  }

  dispose(): void {
    this.disposed = true;
    for (const c of [...this.conns]) {
      this.clearPing(c);
      this.conns.delete(c);
      c.closed = true;
      try {
        c.killSocket(1001);
      } catch {
        /* socket already gone */
      }
    }
    for (const p of this.peers.values()) {
      if (p.graceTimer !== null) this.clock.clearTimeout(p.graceTimer);
      for (const rp of p.rooms.values()) if (rp.timer !== null) this.clock.clearTimeout(rp.timer);
    }
    this.peers.clear();
    this.rooms.clear();
  }

  // ---- liveness ----------------------------------------------------------

  private armPing(c: ConnImpl): void {
    c.pingTimer = this.clock.setTimeout(() => {
      c.pingTimer = null;
      if (c.closed || this.disposed) return;
      if (this.clock.now() - c.lastRx >= this.limits.deadMs) return this.kill(c, 4008);
      this.send(c, { t: 'ping' });
      this.armPing(c);
    }, this.limits.pingMs);
  }

  private clearPing(c: ConnImpl): void {
    if (c.pingTimer !== null) this.clock.clearTimeout(c.pingTimer);
    c.pingTimer = null;
  }

  private kill(c: ConnImpl, code: number): void {
    try {
      c.killSocket(code);
    } catch {
      /* socket already gone */
    }
    this.onClose(c, code);
  }

  // ---- socket events -----------------------------------------------------

  onClose(c: ConnImpl, code?: number): void {
    if (c.closed) return;
    c.closed = true;
    this.clearPing(c);
    this.conns.delete(c);
    const peer = c.peer;
    if (!peer || peer.conn !== c) return;
    peer.conn = null;
    if (code === 1000) return this.removePeer(peer);
    peer.graceTimer = this.clock.setTimeout(() => {
      peer.graceTimer = null;
      if (peer.conn === null) this.removePeer(peer);
    }, this.limits.graceMs);
  }

  onReceive(c: ConnImpl, data: unknown): void {
    if (c.closed || this.disposed) return;
    const now = this.clock.now();
    c.lastRx = now;
    try {
      this.handle(c, data, now);
    } catch {
      this.send(c, { t: 'error', code: 'invalid_argument' });
    }
  }

  private takeToken(c: ConnImpl, now: number): boolean {
    const { burst, msgsPerSec } = this.limits;
    c.tokens = Math.min(burst, c.tokens + ((now - c.lastRefill) * msgsPerSec) / 1000);
    c.lastRefill = now;
    if (c.tokens < 1) return false;
    c.tokens -= 1;
    return true;
  }

  private handle(c: ConnImpl, data: unknown, now: number): void {
    let msg: Record<string, unknown> | null = null;
    if (typeof data === 'string' && Buffer.byteLength(data) <= this.limits.frameBytes) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(data);
      } catch {
        parsed = null;
      }
      if (isPlainObject(parsed) && typeof parsed.t === 'string') msg = parsed;
    }
    if (msg !== null && msg.t === 'pong') return; // liveness only; costs nothing
    const ok = this.takeToken(c, now);
    if (msg === null) {
      if (ok) this.send(c, { t: 'error', code: 'invalid_argument' });
      return;
    }
    if (!ok) {
      // state is never lost: a `p` frame is still merged, it just waits for the next coalesce slot
      if (msg.t === 'p' && c.peer) return this.onPresence(c, c.peer, msg, true);
      if (now - c.lastRateLimited >= 1000) {
        c.lastRateLimited = now;
        this.send(c, { t: 'error', code: 'rate_limited' });
      }
      return;
    }
    switch (msg.t) {
      case 'hello':
        return this.onHello(c, msg);
      case 'join':
      case 'leave':
      case 'p': {
        const peer = c.peer;
        if (!peer) return this.send(c, { t: 'error', code: 'invalid_argument' });
        if (msg.t === 'join') return this.onJoin(c, peer, msg);
        if (msg.t === 'leave') return this.onLeave(c, peer, msg);
        return this.onPresence(c, peer, msg, false);
      }
      default:
        return this.send(c, { t: 'error', code: 'invalid_argument' });
    }
  }

  // ---- handlers ----------------------------------------------------------

  private onHello(c: ConnImpl, msg: Record<string, unknown>): void {
    if (c.peer) return this.send(c, { t: 'error', code: 'invalid_argument' });
    if (msg.v !== LAN_WIRE_VERSION) {
      this.send(c, { t: 'error', code: 'bad_version' });
      return this.kill(c, 1002);
    }
    const existing = typeof msg.peer === 'string' ? this.peers.get(msg.peer) : undefined;
    if (existing && typeof msg.key === 'string' && sameKey(existing.key, msg.key)) {
      if (existing.graceTimer !== null) this.clock.clearTimeout(existing.graceTimer);
      existing.graceTimer = null;
      const old = existing.conn;
      if (old && old !== c) {
        old.peer = null; // detach first so its close event cannot start a grace period
        this.kill(old, 4000);
      }
      existing.conn = c;
      c.peer = existing;
      this.send(c, { t: 'welcome', app: 'agr-hub', v: 1, peer: existing.id, key: existing.key, resumed: true });
      for (const room of existing.rooms.keys()) this.sendSnapshot(c, room);
      return;
    }
    if (this.peers.size >= this.limits.peersTotal) {
      this.send(c, { t: 'error', code: 'limit_reached' });
      return this.kill(c, 1013);
    }
    let id = this.randomId(16);
    while (this.peers.has(id)) id = this.randomId(16);
    const peer: Peer = { id, key: this.randomId(32), rooms: new Map(), conn: c, graceTimer: null };
    peer.rooms.set('', { data: {}, json: '{}', lastSent: -Infinity, timer: null });
    this.peers.set(id, peer);
    c.peer = peer;
    this.members('').set(id, peer);
    this.send(c, { t: 'welcome', app: 'agr-hub', v: 1, peer: id, key: peer.key, resumed: false });
    this.sendSnapshot(c, '');
    this.broadcast('', peer, { t: 'joined', room: '', peer: id, presence: {} });
  }

  private onJoin(c: ConnImpl, peer: Peer, msg: Record<string, unknown>): void {
    const room = msg.room;
    if (typeof room !== 'string' || !ROOM_NAME_RE.test(room)) {
      return this.send(c, { t: 'error', room: typeof room === 'string' ? room : undefined, code: 'invalid_argument' });
    }
    if (peer.rooms.has(room)) return this.sendSnapshot(c, room);
    if (peer.rooms.size - 1 >= this.limits.roomsPerPeer) return this.send(c, { t: 'error', room, code: 'limit_reached' });
    const members = this.rooms.get(room);
    if (members && members.size >= this.limits.peersPerRoom) return this.send(c, { t: 'error', room, code: 'limit_reached' });
    peer.rooms.set(room, { data: {}, json: '{}', lastSent: -Infinity, timer: null });
    this.members(room).set(peer.id, peer);
    this.sendSnapshot(c, room);
    this.broadcast(room, peer, { t: 'joined', room, peer: peer.id, presence: {} });
  }

  private onLeave(c: ConnImpl, peer: Peer, msg: Record<string, unknown>): void {
    const room = msg.room;
    if (typeof room !== 'string' || room === '' || !ROOM_NAME_RE.test(room)) {
      return this.send(c, { t: 'error', code: 'invalid_argument' });
    }
    this.leaveRoom(peer, room);
  }

  private onPresence(c: ConnImpl, peer: Peer, msg: Record<string, unknown>, delayed: boolean): void {
    const room = msg.room;
    const patch = msg.patch;
    const rp = typeof room === 'string' ? peer.rooms.get(room) : undefined;
    if (typeof room !== 'string' || !rp || !isPlainObject(patch)) {
      return this.send(c, { t: 'error', room: typeof room === 'string' ? room : undefined, code: 'invalid_argument' });
    }
    const merged: Record<string, unknown> = { ...rp.data };
    for (const k of Object.keys(patch)) {
      if (!validPresenceKey(k)) return this.send(c, { t: 'error', room, code: 'invalid_argument' });
    }
    for (const k of Object.keys(patch)) {
      if (patch[k] === null) delete merged[k];
      else merged[k] = patch[k];
    }
    const json = JSON.stringify(merged);
    if (Buffer.byteLength(json) > this.limits.presenceBytes) {
      return this.send(c, { t: 'error', room, code: 'invalid_argument' });
    }
    if (json === rp.json) return;
    rp.data = merged;
    rp.json = json;
    this.queueUpdate(peer, room, rp, delayed);
  }

  // ---- coalescing --------------------------------------------------------

  private queueUpdate(peer: Peer, room: string, rp: RoomPresence, delayed: boolean): void {
    if (rp.timer !== null) return; // the scheduled flush sends the latest stored object
    const since = this.clock.now() - rp.lastSent;
    if (!delayed && since >= GAP_MS) return this.flush(peer, room, rp);
    rp.timer = this.clock.setTimeout(() => {
      rp.timer = null;
      if (this.peers.get(peer.id) === peer && peer.rooms.get(room) === rp) this.flush(peer, room, rp);
    }, delayed ? GAP_MS : GAP_MS - since);
  }

  private flush(peer: Peer, room: string, rp: RoomPresence): void {
    rp.lastSent = this.clock.now();
    this.broadcast(room, peer, { t: 'updated', room, peer: peer.id, presence: rp.data });
  }

  // ---- membership --------------------------------------------------------

  private members(room: string): Map<string, Peer> {
    let m = this.rooms.get(room);
    if (!m) {
      m = new Map();
      this.rooms.set(room, m);
    }
    return m;
  }

  private leaveRoom(peer: Peer, room: string): void {
    const rp = peer.rooms.get(room);
    if (!rp) return;
    if (rp.timer !== null) this.clock.clearTimeout(rp.timer);
    peer.rooms.delete(room);
    const m = this.rooms.get(room);
    m?.delete(peer.id);
    if (m && room !== '' && m.size === 0) this.rooms.delete(room);
    this.broadcast(room, peer, { t: 'left', room, peer: peer.id });
  }

  private removePeer(peer: Peer): void {
    if (this.peers.get(peer.id) !== peer) return;
    if (peer.graceTimer !== null) this.clock.clearTimeout(peer.graceTimer);
    peer.graceTimer = null;
    this.peers.delete(peer.id);
    for (const room of [...peer.rooms.keys()]) this.leaveRoom(peer, room);
  }

  // ---- output ------------------------------------------------------------

  private send(c: ConnImpl, frame: S2C): void {
    this.sendText(c, JSON.stringify(frame));
  }

  private sendText(c: ConnImpl, text: string): void {
    if (c.closed) return;
    try {
      c.sendRaw(text);
    } catch {
      /* the socket is going away; its close event handles the rest */
    }
  }

  private sendSnapshot(c: ConnImpl, room: string): void {
    const m = this.rooms.get(room);
    const peers = [...(m?.values() ?? [])].map((p) => ({ peer: p.id, presence: p.rooms.get(room)?.data ?? {} }));
    this.send(c, { t: 'room', room, peers });
  }

  private broadcast(room: string, from: Peer, frame: S2C): void {
    const m = this.rooms.get(room);
    if (!m) return;
    const text = JSON.stringify(frame);
    for (const p of m.values()) if (p !== from && p.conn) this.sendText(p.conn, text);
  }
}
