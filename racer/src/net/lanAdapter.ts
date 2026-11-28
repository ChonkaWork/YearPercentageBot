// Browser side of the LAN hub (PLAN 3.11): a NetTransport over one WebSocket to the same-origin hub.
// Presence is merged locally at once, sent coalesced (50 ms floor per room), re-asserted after every
// reconnect. Reconnects resume the peer identity inside the hub's grace window.
import { LAN_LIMITS, LAN_WIRE_VERSION, ROOM_NAME_RE, validPresenceKey, type C2S } from './lanWire';
import type { NetPeer, NetRoom, NetTransport, TransportOptions, Unsub } from './transport';

export interface WebSocketLike {
  readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  onopen: ((ev: unknown) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onclose: ((ev: { code: number }) => void) | null;
  onerror: ((ev: unknown) => void) | null;
}
export type WebSocketCtor = new (url: string) => WebSocketLike;

export interface LanDeps {
  WebSocket?: WebSocketCtor;
  now?: () => number; // default performance.now
  random?: () => number; // default Math.random (backoff jitter, simulated jitter and drop)
  raf?: (cb: () => void) => void; // default requestAnimationFrame when it exists
  /** Where `pagehide` is listened for; default globalThis when it has addEventListener. */
  target?: { addEventListener(type: string, fn: () => void): void; removeEventListener(type: string, fn: () => void): void };
}

export interface LanSimulate {
  lag?: number;
  jitter?: number;
  drop?: number;
}

/** What the debug API (`window.__agr.net`) calls. */
export interface LanDebug {
  simulate(o: LanSimulate): void;
  cut(ms: number): void;
}

export interface LanStats {
  peer: string;
  sent: number; // `p` frames sent so far (divide by elapsed time for a rate)
  received: number;
  reconnects: number;
  linkOpen: boolean;
}

export interface LanTransport extends NetTransport, LanDebug {
  readonly kind: 'lan';
  stats(): LanStats;
}

/** Returns the simulate/cut hooks when `t` is a lan transport, else null. */
export function lanDebug(t: NetTransport | null | undefined): LanDebug | null {
  const x = t as Partial<LanDebug> | null | undefined;
  return x && typeof x.simulate === 'function' && typeof x.cut === 'function' ? (x as LanDebug) : null;
}

export const LAN_CLIENT = {
  probeMs: 1500,
  sendFloorMs: 50,
  backoffMs: [250, 500, 1000, 2000],
  steadyMs: 3000,
  backgroundMs: 5000,
  jitterFrac: 0.2,
  silentMs: 8000,
  endedMs: 60000,
  connectMs: 4000,
  joinMs: 8000,
  watchdogMs: 1000,
} as const;

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function deepFreeze<T>(v: T): T {
  if (typeof v === 'object' && v !== null && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const k of Object.keys(v)) deepFreeze((v as Obj)[k]);
  }
  return v;
}

function parseFrame(data: unknown): Obj | null {
  if (typeof data !== 'string') return null;
  try {
    const v: unknown = JSON.parse(data);
    return isObj(v) && typeof v.t === 'string' ? v : null;
  } catch {
    return null;
  }
}

function utf8Len(s: string): number {
  return new TextEncoder().encode(s).length;
}

interface RemoteEntry {
  presence: Readonly<Obj>;
  json: string;
  view: NetPeer;
}

class RoomImpl implements NetRoom {
  readonly wire: string; // '' = lobby
  local: Readonly<Obj> = Object.freeze({});
  selfUpdatedAt = 0;
  readonly knownKeys = new Set<string>();
  pending: Obj = {};
  lastSend = -Infinity;
  sendTimer: ReturnType<typeof setTimeout> | null = null;
  readonly remote = new Map<string, RemoteEntry>();
  snapshot: readonly NetPeer[] | null = null;
  selfView: NetPeer | null = null;
  readonly peerCbs = new Set<(p: readonly NetPeer[]) => void>();
  readonly connCbs = new Set<(c: boolean) => void>();
  readonly endedCbs = new Set<(code: string) => void>();
  notifyScheduled = false;
  lastConnected = false;
  dead = false;
  endedFired = false;
  joined = false;
  joinWaiter: { resolve: (r: NetRoom) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> } | null = null;
  sizeWarned = false;

  constructor(
    private readonly t: LanImpl,
    readonly name: string | null,
  ) {
    this.wire = name ?? '';
  }

  setPresence(patch: Record<string, unknown>): void {
    try {
      if (this.dead || !isObj(patch)) return;
      const keys = Object.keys(patch);
      for (const k of keys) {
        if (!validPresenceKey(k)) {
          console.error(`[lan] presence key rejected: ${k}`);
          return;
        }
      }
      const next: Obj = { ...this.local };
      const sets: [string, unknown][] = [];
      for (const k of keys) {
        const v = patch[k];
        if (v === undefined) continue;
        if (v === null) {
          delete next[k];
          sets.push([k, null]);
          continue;
        }
        const json = JSON.stringify(v);
        if (json === undefined) continue; // functions, symbols: not representable
        const copy: unknown = JSON.parse(json);
        next[k] = copy;
        sets.push([k, copy]);
      }
      const nextJson = JSON.stringify(next);
      if (nextJson === JSON.stringify(this.local)) return;
      const bytes = utf8Len(nextJson);
      if (bytes > LAN_LIMITS.presenceBytes) {
        if (!this.sizeWarned) {
          this.sizeWarned = true;
          console.error(`[lan] presence rejected: ${bytes} bytes exceeds ${LAN_LIMITS.presenceBytes}`);
        }
        return;
      }
      for (const [k, v] of sets) {
        this.knownKeys.add(k);
        this.pending[k] = v;
      }
      this.local = deepFreeze(next);
      this.selfUpdatedAt = this.t.now();
      this.selfView = null;
      this.markChanged();
      this.requestFlush();
    } catch (err) {
      console.error('[lan] setPresence failed', err);
    }
  }

  peers(): readonly NetPeer[] {
    if (!this.snapshot) {
      if (!this.selfView) {
        this.selfView = Object.freeze({
          peer: this.t.self,
          self: true,
          presence: this.local,
          updatedAt: this.selfUpdatedAt,
        });
      }
      const arr: NetPeer[] = [this.selfView];
      for (const r of this.remote.values()) arr.push(r.view);
      this.snapshot = Object.freeze(arr);
    }
    return this.snapshot;
  }

  onPeers(cb: (peers: readonly NetPeer[]) => void): Unsub {
    this.peerCbs.add(cb);
    this.scheduleNotify(); // first delivery on the next frame, like the artifact room
    return () => void this.peerCbs.delete(cb);
  }

  connected(): boolean {
    return !this.dead && this.t.linkOpen;
  }

  onConnection(cb: (c: boolean) => void): Unsub {
    this.connCbs.add(cb);
    return () => void this.connCbs.delete(cb);
  }

  onEnded(cb: (code: string) => void): Unsub {
    this.endedCbs.add(cb);
    return () => void this.endedCbs.delete(cb);
  }

  leave(): void {
    if (this.name === null || this.dead) return;
    this.t.leaveRoom(this);
  }

  // ---- internals used by LanImpl ----

  markChanged(): void {
    this.snapshot = null;
    this.scheduleNotify();
  }

  scheduleNotify(): void {
    if (this.notifyScheduled || this.peerCbs.size === 0) return;
    this.notifyScheduled = true;
    this.t.defer(() => {
      this.notifyScheduled = false;
      const snap = this.peers();
      for (const cb of [...this.peerCbs]) {
        try {
          cb(snap);
        } catch (err) {
          console.error('[lan] onPeers listener threw', err);
        }
      }
    });
  }

  requestFlush(): void {
    if (this.sendTimer !== null || !this.t.linkOpen || this.dead) return;
    const since = this.t.now() - this.lastSend;
    if (since >= LAN_CLIENT.sendFloorMs) this.doFlush();
    else this.sendTimer = setTimeout(() => this.doFlush(), LAN_CLIENT.sendFloorMs - since);
  }

  doFlush(): void {
    this.sendTimer = null;
    if (this.dead || !this.t.linkOpen || Object.keys(this.pending).length === 0) return;
    const patch = this.pending;
    this.pending = {};
    this.lastSend = this.t.now();
    this.t.sendFrame({ t: 'p', room: this.wire, patch }, true);
  }

  /** After (re)connect: send the whole local object, plus null for every key we ever set and have since removed. */
  reassert(): void {
    if (this.sendTimer !== null) clearTimeout(this.sendTimer);
    this.sendTimer = null;
    this.pending = {};
    const patch: Obj = { ...this.local };
    for (const k of this.knownKeys) if (!(k in this.local)) patch[k] = null;
    if (Object.keys(patch).length === 0) return;
    this.lastSend = this.t.now();
    this.t.sendFrame({ t: 'p', room: this.wire, patch }, true);
  }

  selfChanged(): void {
    this.selfView = null;
    this.markChanged();
  }

  emitConnection(): void {
    const c = this.connected();
    if (c === this.lastConnected) return;
    this.lastConnected = c;
    for (const cb of [...this.connCbs]) {
      try {
        cb(c);
      } catch (err) {
        console.error('[lan] onConnection listener threw', err);
      }
    }
  }

  fireEnded(code: string): void {
    if (this.endedFired) return;
    this.endedFired = true;
    for (const cb of [...this.endedCbs]) {
      try {
        cb(code);
      } catch (err) {
        console.error('[lan] onEnded listener threw', err);
      }
    }
  }

  private setRemote(peer: string, presence: Obj): boolean {
    const json = JSON.stringify(presence);
    const old = this.remote.get(peer);
    if (old && old.json === json) return false;
    deepFreeze(presence);
    const view: NetPeer = Object.freeze({ peer, self: false, presence, updatedAt: this.t.now() });
    this.remote.set(peer, { presence, json, view });
    return true;
  }

  applySnapshot(list: unknown, self: string): void {
    if (!Array.isArray(list)) return;
    let changed = false;
    const seen = new Set<string>();
    for (const e of list) {
      if (!isObj(e) || typeof e.peer !== 'string' || e.peer === self) continue;
      seen.add(e.peer);
      if (this.setRemote(e.peer, isObj(e.presence) ? e.presence : {})) changed = true;
    }
    for (const k of [...this.remote.keys()]) {
      if (!seen.has(k)) {
        this.remote.delete(k);
        changed = true;
      }
    }
    if (changed) this.markChanged();
  }

  applyPresence(peer: unknown, presence: unknown, self: string): void {
    if (typeof peer !== 'string' || peer === self) return;
    if (this.setRemote(peer, isObj(presence) ? presence : {})) this.markChanged();
  }

  applyLeft(peer: unknown): void {
    if (typeof peer === 'string' && this.remote.delete(peer)) this.markChanged();
  }
}

class LanImpl implements LanTransport {
  readonly kind = 'lan' as const;
  readonly lobby: RoomImpl;
  self = '';
  linkOpen = false;
  private key = '';
  private readonly rooms = new Map<string, RoomImpl>();
  private ws: WebSocketLike | null = null;
  private gen = 0;
  private disposed = false;
  private fatal = false;
  private lastRx = 0;
  private attempt = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retryDue = 0;
  private connectTimer: ReturnType<typeof setTimeout> | null = null;
  private endedTimer: ReturnType<typeof setTimeout> | null = null;
  private watchdog: ReturnType<typeof setInterval> | null = null;
  private background = false;
  private blockedUntil = 0;
  private lag: number;
  private jitter: number;
  private drop: number;
  private lastDue = 0;
  private sent = 0;
  private received = 0;
  private reconnects = 0;
  private readonly warned = new Set<string>();
  private readonly nowFn: () => number;
  private readonly random: () => number;
  private readonly WS: WebSocketCtor;
  private readonly target: LanDeps['target'];
  private readonly onPageHide = (): void => {
    try {
      this.ws?.close(1000, 'pagehide');
    } catch {
      /* ignore */
    }
  };

  constructor(
    private readonly url: string,
    opts: TransportOptions,
    deps: LanDeps,
    WS: WebSocketCtor,
  ) {
    this.WS = WS;
    this.deps = deps;
    this.nowFn = deps.now ?? (() => performance.now());
    this.random = deps.random ?? Math.random;
    this.lag = Math.max(0, Number(opts.lag) || 0);
    this.jitter = Math.max(0, Number(opts.jitter) || 0);
    this.drop = Math.min(1, Math.max(0, Number(opts.drop) || 0));
    this.lobby = new RoomImpl(this, null);
    const g = globalThis as unknown as { addEventListener?: unknown };
    this.target = deps.target ?? (typeof g.addEventListener === 'function' ? (globalThis as unknown as LanDeps['target']) : undefined);
    this.target?.addEventListener('pagehide', this.onPageHide);
  }
  private readonly deps: LanDeps;

  now(): number {
    return this.nowFn();
  }

  defer(fn: () => void): void {
    let done = false;
    const run = (): void => {
      if (done) return;
      done = true;
      fn();
    };
    const raf = this.deps.raf ?? (typeof requestAnimationFrame === 'function' ? (cb: () => void) => void requestAnimationFrame(cb) : null);
    if (raf) {
      raf(run);
      setTimeout(run, 50); // hidden tabs do not run rAF
    } else setTimeout(run, 16);
  }

  stats(): LanStats {
    return { peer: this.self, sent: this.sent, received: this.received, reconnects: this.reconnects, linkOpen: this.linkOpen };
  }

  simulate(o: LanSimulate): void {
    if (o.lag !== undefined) this.lag = Math.max(0, Number(o.lag) || 0);
    if (o.jitter !== undefined) this.jitter = Math.max(0, Number(o.jitter) || 0);
    if (o.drop !== undefined) this.drop = Math.min(1, Math.max(0, Number(o.drop) || 0));
  }

  cut(ms: number): void {
    if (this.disposed) return;
    const dur = Math.max(0, Number(ms) || 0);
    this.blockedUntil = this.now() + dur;
    if (this.ws) {
      this.dropSocket(4000, 'cut');
    } else if (this.retryTimer !== null) {
      clearTimeout(this.retryTimer);
      this.retryDue = Math.max(this.retryDue, this.blockedUntil);
      this.retryTimer = setTimeout(() => this.attemptConnect(), Math.max(0, this.retryDue - this.now()));
    }
  }

  // ---- join / leave ----

  join(name: string): Promise<NetRoom> {
    if (this.disposed) return Promise.reject(new Error('disposed'));
    if (typeof name !== 'string' || !ROOM_NAME_RE.test(name)) return Promise.reject(new Error('invalid_argument'));
    const existing = this.rooms.get(name);
    if (existing && !existing.dead) {
      if (existing.joined) return Promise.resolve(existing);
      return new Promise((resolve, reject) => {
        const prev = existing.joinWaiter;
        if (!prev) return resolve(existing);
        const { resolve: r0, reject: j0 } = prev;
        prev.resolve = (r) => (r0(r), resolve(r));
        prev.reject = (e) => (j0(e), reject(e));
      });
    }
    const room = new RoomImpl(this, name);
    room.lastConnected = this.linkOpen;
    this.rooms.set(name, room);
    const p = new Promise<NetRoom>((resolve, reject) => {
      const timer = setTimeout(() => this.failJoin(room, 'upstream_error'), LAN_CLIENT.joinMs);
      room.joinWaiter = { resolve, reject, timer };
    });
    if (this.linkOpen) this.sendFrame({ t: 'join', room: name });
    return p;
  }

  leaveRoom(room: RoomImpl): void {
    room.dead = true;
    if (room.sendTimer !== null) clearTimeout(room.sendTimer);
    room.sendTimer = null;
    if (this.rooms.get(room.wire) === room) this.rooms.delete(room.wire);
    if (room.joinWaiter) {
      clearTimeout(room.joinWaiter.timer);
      room.joinWaiter.reject(new Error('left'));
      room.joinWaiter = null;
    }
    if (this.linkOpen) this.sendFrame({ t: 'leave', room: room.wire });
    room.emitConnection();
  }

  private failJoin(room: RoomImpl, code: string): void {
    const w = room.joinWaiter;
    room.joinWaiter = null;
    room.dead = true;
    if (this.rooms.get(room.wire) === room) this.rooms.delete(room.wire);
    if (this.linkOpen) this.sendFrame({ t: 'leave', room: room.wire }); // best effort if the hub half-joined us
    if (w) {
      clearTimeout(w.timer);
      w.reject(new Error(code));
    }
  }

  // ---- sending ----

  sendFrame(frame: C2S, countPresence = false): void {
    const ws = this.ws;
    if (!ws || !this.linkOpen) return;
    try {
      ws.send(JSON.stringify(frame));
      if (countPresence) this.sent++;
    } catch {
      /* the close event follows */
    }
  }

  // ---- socket lifecycle ----

  /** Take over a socket that already received a valid welcome (used by the probe). */
  adopt(ws: WebSocketLike, welcome: Obj): void {
    this.attach(ws);
    this.onWelcome(welcome);
  }

  private attach(ws: WebSocketLike): void {
    const g = ++this.gen;
    this.ws = ws;
    ws.onmessage = (ev) => this.onData(g, ev.data);
    ws.onclose = (ev) => {
      if (g !== this.gen) return;
      this.ws = null;
      this.linkLost(ev && typeof ev.code === 'number' ? ev.code : 1006);
    };
    ws.onerror = () => {};
  }

  private attemptConnect(): void {
    this.retryTimer = null;
    if (this.disposed || this.fatal) return;
    const wait = this.blockedUntil - this.now();
    if (wait > 0) {
      this.retryDue = this.now() + wait;
      this.retryTimer = setTimeout(() => this.attemptConnect(), wait);
      return;
    }
    this.reconnects++;
    let ws: WebSocketLike;
    try {
      ws = new this.WS(this.url);
    } catch {
      this.scheduleRetry();
      return;
    }
    this.attach(ws);
    const g = this.gen;
    ws.onopen = () => {
      if (g !== this.gen) return;
      try {
        ws.send(JSON.stringify({ t: 'hello', v: LAN_WIRE_VERSION, peer: this.self, key: this.key } satisfies C2S));
      } catch {
        /* close follows */
      }
    };
    this.connectTimer = setTimeout(() => {
      this.connectTimer = null;
      if (g === this.gen && !this.linkOpen) this.dropSocket(4001, 'connect timeout');
    }, LAN_CLIENT.connectMs);
  }

  private dropSocket(code: number, reason: string): void {
    const ws = this.ws;
    this.ws = null;
    this.gen++; // events of the old socket are ignored from here on
    if (ws) {
      ws.onmessage = ws.onclose = ws.onerror = ws.onopen = null;
      try {
        ws.close(code, reason);
      } catch {
        /* ignore */
      }
    }
    this.linkLost(code);
  }

  private linkLost(_code: number): void {
    if (this.connectTimer !== null) clearTimeout(this.connectTimer);
    this.connectTimer = null;
    if (this.watchdog !== null) clearInterval(this.watchdog);
    this.watchdog = null;
    if (this.disposed) return;
    const wasOpen = this.linkOpen;
    this.linkOpen = false;
    if (wasOpen) {
      for (const r of this.allRooms()) r.emitConnection();
      if (this.endedTimer === null) this.endedTimer = setTimeout(() => this.outageExpired(), LAN_CLIENT.endedMs);
    }
    if (!this.fatal) this.scheduleRetry();
  }

  private scheduleRetry(): void {
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    const b = LAN_CLIENT.backoffMs;
    const base = this.background ? LAN_CLIENT.backgroundMs : this.attempt < b.length ? b[this.attempt] : LAN_CLIENT.steadyMs;
    this.attempt++;
    let delay = base * (1 + LAN_CLIENT.jitterFrac * this.random());
    delay = Math.max(delay, this.blockedUntil - this.now());
    this.retryDue = this.now() + delay;
    this.retryTimer = setTimeout(() => this.attemptConnect(), delay);
  }

  private outageExpired(): void {
    this.endedTimer = null;
    this.background = true;
    for (const r of [...this.rooms.values()]) {
      if (r.joinWaiter) this.failJoin(r, 'upstream_error');
      r.dead = true;
      this.rooms.delete(r.wire);
      r.fireEnded('upstream_error');
    }
    this.lobby.fireEnded('upstream_error');
  }

  private allRooms(): RoomImpl[] {
    return [this.lobby, ...this.rooms.values()];
  }

  private onWelcome(w: Obj): void {
    if (typeof w.peer !== 'string' || typeof w.key !== 'string') return;
    for (const t of [this.connectTimer, this.retryTimer, this.endedTimer]) if (t !== null) clearTimeout(t);
    this.connectTimer = this.retryTimer = this.endedTimer = null;
    this.attempt = 0;
    this.background = false;
    this.lobby.endedFired = false;
    const labelChanged = this.self !== w.peer;
    this.self = w.peer;
    this.key = w.key;
    this.linkOpen = true;
    this.lastRx = this.now();
    if (this.watchdog !== null) clearInterval(this.watchdog);
    this.watchdog = setInterval(() => {
      if (this.linkOpen && this.now() - this.lastRx > LAN_CLIENT.silentMs) this.dropSocket(4001, 'silent');
    }, LAN_CLIENT.watchdogMs);
    const rooms = this.allRooms();
    for (const r of rooms) if (r.name !== null) this.sendFrame({ t: 'join', room: r.name });
    for (const r of rooms) {
      if (labelChanged) r.selfChanged();
      r.reassert();
      r.emitConnection();
    }
  }

  private warnOnce(key: string, msg: string): void {
    if (this.warned.has(key)) return;
    this.warned.add(key);
    console.warn(`[lan] ${msg}`);
  }

  private onData(g: number, data: unknown): void {
    if (g !== this.gen || this.disposed) return;
    this.lastRx = this.now();
    this.received++;
    const f = parseFrame(data);
    if (!f) return;
    if (!this.linkOpen) {
      if (f.t === 'welcome' && f.app === 'agr-hub' && f.v === LAN_WIRE_VERSION) this.onWelcome(f);
      else if (f.t === 'error' && f.code === 'bad_version') this.onBadVersion();
      return;
    }
    switch (f.t) {
      case 'ping':
        this.sendFrame({ t: 'pong' });
        return;
      case 'error':
        this.onHubError(f);
        return;
      case 'room':
      case 'joined':
      case 'updated':
      case 'left':
        this.deliver(g, f);
        return;
      default:
        return;
    }
  }

  private onBadVersion(): void {
    this.fatal = true;
    this.dropSocket(1000, 'bad_version');
    for (const r of this.allRooms()) r.fireEnded('bad_version');
  }

  private onHubError(f: Obj): void {
    const code = typeof f.code === 'string' ? f.code : 'invalid_argument';
    const room = typeof f.room === 'string' ? this.rooms.get(f.room) : undefined;
    if (room?.joinWaiter) return this.failJoin(room, code);
    if (code === 'bad_version') return this.onBadVersion();
    this.warnOnce(code, `hub error ${code}${typeof f.room === 'string' ? ` (room ${f.room})` : ''}`);
  }

  /** Simulated link: delay and drop apply on receive, order is preserved. */
  private deliver(g: number, f: Obj): void {
    if (f.t === 'updated' && this.drop > 0 && this.random() < this.drop) return;
    if (this.lag <= 0 && this.jitter <= 0) return this.apply(f);
    const now = this.now();
    const due = Math.max(this.lastDue, now + this.lag + this.random() * this.jitter);
    this.lastDue = due;
    setTimeout(() => {
      if (g === this.gen && !this.disposed) this.apply(f);
    }, due - now);
  }

  private apply(f: Obj): void {
    const wire = typeof f.room === 'string' ? f.room : null;
    if (wire === null) return;
    const room = wire === '' ? this.lobby : this.rooms.get(wire);
    if (!room || room.dead) return;
    switch (f.t) {
      case 'room':
        room.applySnapshot(f.peers, this.self);
        if (room.joinWaiter) {
          const w = room.joinWaiter;
          room.joinWaiter = null;
          clearTimeout(w.timer);
          room.joined = true;
          w.resolve(room);
        }
        room.joined = true;
        return;
      case 'joined':
      case 'updated':
        room.applyPresence(f.peer, f.presence, this.self);
        return;
      case 'left':
        room.applyLeft(f.peer);
        return;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.target?.removeEventListener('pagehide', this.onPageHide);
    for (const t of [this.connectTimer, this.retryTimer, this.endedTimer]) if (t !== null) clearTimeout(t);
    if (this.watchdog !== null) clearInterval(this.watchdog);
    this.connectTimer = this.retryTimer = this.endedTimer = this.watchdog = null;
    const ws = this.ws;
    this.ws = null;
    this.gen++;
    this.linkOpen = false;
    if (ws) {
      ws.onmessage = ws.onclose = ws.onerror = ws.onopen = null;
      try {
        ws.close(1000, 'dispose');
      } catch {
        /* ignore */
      }
    }
    for (const r of this.allRooms()) {
      if (r.sendTimer !== null) clearTimeout(r.sendTimer);
      r.sendTimer = null;
      if (r.joinWaiter) {
        clearTimeout(r.joinWaiter.timer);
        r.joinWaiter.reject(new Error('disposed'));
        r.joinWaiter = null;
      }
      r.dead = true;
      r.emitConnection();
    }
    this.rooms.clear();
  }
}

function defaultUrl(): string | null {
  const loc = (globalThis as { location?: { protocol: string; host: string } }).location;
  if (!loc || !loc.host) return null;
  return (loc.protocol === 'https:' ? 'wss://' : 'ws://') + loc.host + '/ws';
}

/**
 * Probe the hub (wait up to 1500 ms for a valid welcome). Resolves a LanTransport, or null when there is no
 * hub (not served by it, timeout, wrong protocol). The optional `deps` parameter exists for tests.
 */
export function createLanTransport(opts: TransportOptions, deps: LanDeps = {}): Promise<LanTransport | null> {
  const WS = deps.WebSocket ?? (globalThis as { WebSocket?: WebSocketCtor }).WebSocket;
  const url = opts.wsUrl ?? defaultUrl();
  if (!WS || !url) return Promise.resolve(null);
  return new Promise((resolve) => {
    let done = false;
    let ws: WebSocketLike | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const finish = (t: LanTransport | null): void => {
      if (done) return;
      done = true;
      if (timer !== null) clearTimeout(timer);
      if (!t && ws) {
        ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
        try {
          ws.close();
        } catch {
          /* ignore */
        }
      }
      resolve(t);
    };
    timer = setTimeout(() => finish(null), LAN_CLIENT.probeMs);
    try {
      const sock = new WS(url);
      ws = sock;
      sock.onopen = () => {
        try {
          sock.send(JSON.stringify({ t: 'hello', v: LAN_WIRE_VERSION } satisfies C2S));
        } catch {
          finish(null);
        }
      };
      sock.onmessage = (ev) => {
        if (done) return;
        const f = parseFrame(ev.data);
        if (f && f.t === 'welcome' && f.app === 'agr-hub' && f.v === LAN_WIRE_VERSION && typeof f.peer === 'string' && typeof f.key === 'string') {
          const t = new LanImpl(url, opts, deps, WS);
          t.adopt(sock, f); // handlers are swapped in this same tick: no frame can slip through
          finish(t);
        } else finish(null);
      };
      sock.onclose = () => finish(null);
      sock.onerror = () => finish(null);
    } catch {
      finish(null);
    }
  });
}
