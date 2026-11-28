// In-memory transport with a virtual clock for unit tests (3.2). Deterministic: one seeded rng, one event queue
// ordered by (due time, sequence). Nothing happens unless the test calls `advance`.
import { mulberry32, type Rng } from '../shared/rng';
import type { NetPeer, NetRoom, NetTransport, Unsub } from './transport';

const FLUSH_MS = 1000 / 30; // coalescing floor per peer per room (30 Hz)
const RESYNC_MS = 250; // a dropped frame is re-asserted by the hub (state is latest-wins, as on a real relay)
const MAX_BYTES = 4096;
const NAME_RE = /^[a-z0-9][a-z0-9_.-]{0,47}$/;

interface HubEvent {
  due: number;
  seq: number;
  run: () => void;
}
interface RoomView {
  name: string;
  members: Map<string, NetPeer>;
  own: Record<string, unknown>;
  lastFlush: number;
  flushQueued: boolean;
  held: boolean; // a flush was swallowed while disconnected
  notifyQueued: boolean;
  cache: readonly NetPeer[] | null;
  streamDue: Map<string, number>;
  peerCbs: Set<(p: readonly NetPeer[]) => void>;
  connCbs: Set<(c: boolean) => void>;
  endCbs: Set<(code: string) => void>;
  handle: NetRoom;
}
interface PeerState {
  id: string;
  alive: boolean;
  connected: boolean;
  rooms: Map<string, RoomView>;
  sent: number;
  evicted: boolean;
  transport: NetTransport;
}

export interface LinkOptions {
  lag?: number;
  jitter?: number;
  drop?: number;
}

export class MemoryHub {
  private clock = 0;
  private seq = 0;
  private queue: HubEvent[] = [];
  private rng: Rng;
  private link = { lag: 0, jitter: 0, drop: 0 };
  private peers = new Map<string, PeerState>();
  private membership = new Map<string, Set<string>>(); // room name ('' lobby) -> peer ids
  readonly errors: string[] = [];

  constructor(seed = 1) {
    this.rng = mulberry32(seed);
  }

  now(): number {
    return this.clock;
  }
  setLink(o: LinkOptions): void {
    if (o.lag !== undefined) this.link.lag = Math.max(0, o.lag);
    if (o.jitter !== undefined) this.link.jitter = Math.max(0, o.jitter);
    if (o.drop !== undefined) this.link.drop = Math.min(1, Math.max(0, o.drop));
  }
  sent(peerId: string): number {
    return this.peers.get(peerId)?.sent ?? 0;
  }
  /** The peer's own merged presence in a room ('' = lobby), for assertions. */
  presence(peerId: string, room = ''): Readonly<Record<string, unknown>> {
    return this.peers.get(peerId)?.rooms.get(room)?.own ?? {};
  }

  advance(ms: number): void {
    const target = this.clock + Math.max(0, ms);
    for (;;) {
      const ev = this.queue[0];
      if (!ev || ev.due > target) break;
      this.queue.shift();
      if (ev.due > this.clock) this.clock = ev.due;
      ev.run();
    }
    this.clock = target;
  }

  disconnect(peerId: string): void {
    const p = this.peers.get(peerId);
    if (!p || !p.alive || !p.connected) return;
    p.connected = false;
    for (const rv of p.rooms.values()) this.fireConn(rv, false);
  }
  reconnect(peerId: string): void {
    const p = this.peers.get(peerId);
    if (!p || !p.alive || p.connected) return;
    p.connected = true;
    for (const rv of p.rooms.values()) {
      this.fireConn(rv, true);
      if (p.evicted) {
        let set = this.membership.get(rv.name);
        if (!set) this.membership.set(rv.name, (set = new Set()));
        set.add(p.id);
      }
      this.sendSnapshotTo(p, rv.name);
      this.assertOwn(p, rv);
    }
    p.evicted = false;
  }
  /** Others see the peer leave (a relay's grace period expired) while it stays alive but disconnected; reconnect re-joins it. */
  evict(peerId: string): void {
    const p = this.peers.get(peerId);
    if (!p || !p.alive) return;
    this.disconnect(peerId);
    p.evicted = true;
    for (const name of p.rooms.keys()) {
      this.membership.get(name)?.delete(p.id);
      this.notifyLeft(p, name);
    }
  }
  kill(peerId: string): void {
    const p = this.peers.get(peerId);
    if (!p || !p.alive) return;
    for (const name of [...p.rooms.keys()]) this.leaveRoom(p, name);
    p.alive = false;
    p.connected = false;
  }

  createTransport(peerId: string): NetTransport {
    if (this.peers.has(peerId)) throw new Error(`peer ${peerId} exists`);
    const st: PeerState = { id: peerId, alive: true, connected: true, rooms: new Map(), sent: 0, evicted: false, transport: null as unknown as NetTransport };
    this.peers.set(peerId, st);
    const lobbyView = this.openRoom(st, '');
    const hub = this;
    const transport: NetTransport = {
      kind: 'memory',
      lobby: lobbyView.handle,
      join(name: string): Promise<NetRoom> {
        if (!st.alive) return Promise.reject(new Error('upstream_error'));
        if (typeof name !== 'string' || !NAME_RE.test(name)) return Promise.reject(new Error('invalid_argument'));
        const have = st.rooms.get(name);
        if (have) return Promise.resolve(have.handle);
        if (!st.connected) return Promise.reject(new Error('upstream_error'));
        const rv = hub.openRoom(st, name);
        hub.announceJoin(st, rv);
        return Promise.resolve(rv.handle);
      },
      now: () => this.clock,
      dispose: () => {
        for (const n of [...st.rooms.keys()]) if (n !== '') this.leaveRoom(st, n);
        this.kill(peerId);
      },
    };
    st.transport = transport;
    this.announceJoin(st, lobbyView);
    return transport;
  }

  // ---- internals ----

  private schedule(due: number, run: () => void): void {
    const ev: HubEvent = { due: Math.max(due, this.clock), seq: this.seq++, run };
    let lo = 0;
    let hi = this.queue.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      const q = this.queue[mid];
      if (q.due < ev.due || (q.due === ev.due && q.seq < ev.seq)) lo = mid + 1;
      else hi = mid;
    }
    this.queue.splice(lo, 0, ev);
  }

  private delay(): number {
    return this.link.lag + this.rng.next() * this.link.jitter;
  }

  private selfPeer(st: PeerState, rv: RoomView): NetPeer {
    return { peer: st.id, self: true, presence: Object.freeze({ ...rv.own }), updatedAt: this.clock };
  }

  private openRoom(st: PeerState, name: string): RoomView {
    const hub = this;
    const rv: RoomView = {
      name,
      members: new Map(),
      own: {},
      lastFlush: -1e9,
      flushQueued: false,
      held: false,
      notifyQueued: false,
      cache: null,
      streamDue: new Map(),
      peerCbs: new Set(),
      connCbs: new Set(),
      endCbs: new Set(),
      handle: null as unknown as NetRoom,
    };
    rv.members.set(st.id, this.selfPeer(st, rv));
    let left = false;
    rv.handle = {
      name: name === '' ? null : name,
      setPresence(patch: Record<string, unknown>): void {
        if (left || !st.alive) return;
        try {
          hub.applyOwn(st, rv, patch);
        } catch (e) {
          hub.errors.push(String(e));
        }
      },
      peers(): readonly NetPeer[] {
        if (!rv.cache) rv.cache = Object.freeze([...rv.members.values()]);
        return rv.cache;
      },
      onPeers(cb): Unsub {
        rv.peerCbs.add(cb);
        return () => rv.peerCbs.delete(cb);
      },
      connected: () => st.alive && st.connected && !left,
      onConnection(cb): Unsub {
        rv.connCbs.add(cb);
        return () => rv.connCbs.delete(cb);
      },
      onEnded(cb): Unsub {
        rv.endCbs.add(cb);
        return () => rv.endCbs.delete(cb);
      },
      leave(): void {
        if (left || name === '') return;
        left = true;
        hub.leaveRoom(st, name);
      },
    };
    st.rooms.set(name, rv);
    let set = this.membership.get(name);
    if (!set) this.membership.set(name, (set = new Set()));
    set.add(st.id);
    return rv;
  }

  private applyOwn(st: PeerState, rv: RoomView, patch: Record<string, unknown>): void {
    const merged: Record<string, unknown> = { ...rv.own };
    for (const k of Object.keys(patch)) {
      if (patch[k] === null) delete merged[k];
      else merged[k] = patch[k];
    }
    const bytes = new TextEncoder().encode(JSON.stringify(merged)).length;
    if (bytes > MAX_BYTES) {
      const msg = `invalid_argument: presence is ${bytes} bytes (limit ${MAX_BYTES})`;
      this.errors.push(msg);
      console.error(msg);
      return;
    }
    rv.own = merged;
    rv.members.set(st.id, this.selfPeer(st, rv));
    rv.cache = null;
    this.queueNotify(rv);
    this.queueFlush(st, rv);
  }

  private queueNotify(rv: RoomView): void {
    if (rv.notifyQueued) return;
    rv.notifyQueued = true;
    this.schedule(this.clock, () => {
      rv.notifyQueued = false;
      if (!rv.peerCbs.size) return;
      const list = rv.handle.peers();
      for (const cb of [...rv.peerCbs]) cb(list);
    });
  }

  private fireConn(rv: RoomView, c: boolean): void {
    this.schedule(this.clock, () => {
      for (const cb of [...rv.connCbs]) cb(c);
    });
  }

  private queueFlush(st: PeerState, rv: RoomView): void {
    if (rv.flushQueued) return;
    rv.flushQueued = true;
    this.schedule(Math.max(this.clock, rv.lastFlush + FLUSH_MS), () => {
      rv.flushQueued = false;
      rv.lastFlush = this.clock;
      if (!st.alive || !st.rooms.has(rv.name)) return;
      if (!st.connected) {
        rv.held = true;
        return;
      }
      st.sent++;
      this.assertOwn(st, rv, true);
    });
  }

  /** Send the peer's full presence to every other member of the room. */
  private assertOwn(st: PeerState, rv: RoomView, droppable = false): void {
    const set = this.membership.get(rv.name);
    if (!set) return;
    const snapshot = { ...rv.own };
    for (const id of set) if (id !== st.id) this.deliver(st, id, rv.name, snapshot, droppable);
  }

  private deliver(from: PeerState, toId: string, room: string, presence: Record<string, unknown>, droppable: boolean): void {
    const to = this.peers.get(toId);
    if (!to) return;
    const rv = from.rooms.get(room);
    if (!rv) return;
    if (droppable && this.link.drop > 0 && this.rng.next() < this.link.drop) {
      this.schedule(this.clock + this.link.lag + RESYNC_MS, () => {
        const cur = from.rooms.get(room);
        if (!cur || !from.alive || !from.connected) return;
        this.deliver(from, toId, room, { ...cur.own }, false);
      });
      return;
    }
    let due = this.clock + this.delay();
    const last = rv.streamDue.get(toId) ?? 0;
    if (due < last) due = last;
    rv.streamDue.set(toId, due);
    this.schedule(due, () => {
      if (!from.alive || !to.alive || !to.connected || !from.connected) return;
      const view = to.rooms.get(room);
      if (!view) return;
      view.members.set(from.id, { peer: from.id, self: false, presence: Object.freeze(presence), updatedAt: this.clock });
      view.cache = null;
      this.queueNotify(view);
    });
  }

  private announceJoin(st: PeerState, rv: RoomView): void {
    const set = this.membership.get(rv.name);
    if (!set) return;
    for (const id of set) {
      if (id === st.id) continue;
      this.deliver(st, id, rv.name, { ...rv.own }, false);
    }
    this.sendSnapshotTo(st, rv.name);
  }

  /** Replace the joiner's view of the room with the current members. */
  private sendSnapshotTo(st: PeerState, room: string): void {
    const due = this.clock + this.delay();
    this.schedule(due, () => {
      const view = st.rooms.get(room);
      if (!view || !st.alive || !st.connected) return;
      const set = this.membership.get(room);
      if (!set) return;
      const next = new Map<string, NetPeer>();
      next.set(st.id, view.members.get(st.id) as NetPeer);
      for (const id of set) {
        if (id === st.id) continue;
        const other = this.peers.get(id);
        const orv = other?.rooms.get(room);
        if (!other || !orv) continue;
        const prev = view.members.get(id);
        const json = JSON.stringify(orv.own);
        if (prev && JSON.stringify(prev.presence) === json) next.set(id, prev);
        else next.set(id, { peer: id, self: false, presence: Object.freeze({ ...orv.own }), updatedAt: this.clock });
      }
      view.members = next;
      view.cache = null;
      this.queueNotify(view);
    });
  }

  private leaveRoom(st: PeerState, name: string): void {
    const rv = st.rooms.get(name);
    if (!rv) return;
    st.rooms.delete(name);
    this.membership.get(name)?.delete(st.id);
    this.notifyLeft(st, name);
  }

  private notifyLeft(st: PeerState, name: string): void {
    const set = this.membership.get(name);
    if (!set) return;
    for (const id of set) {
      const to = this.peers.get(id);
      if (!to) continue;
      const due = this.clock + this.delay();
      this.schedule(due, () => {
        const view = to.rooms.get(name);
        if (!view || !to.alive) return;
        if (view.members.delete(st.id)) {
          view.cache = null;
          this.queueNotify(view);
        }
      });
    }
  }
}
