// BroadcastChannel transport for `?net=local` (dev: two tabs of one browser). 3.2.
import type { NetPeer, NetRoom, NetTransport, TransportOptions, Unsub } from './transport';

const CHANNEL = 'agr-net-v1';
const HB_MS = 1000;
const EXPIRE_MS = 3000;
const SWEEP_MS = 500;
const MAX_BYTES = 4096;
const NAME_RE = /^[a-z0-9][a-z0-9_.-]{0,47}$/;

export interface ChannelLike {
  postMessage(m: unknown): void;
  onmessage: ((e: { data: unknown }) => void) | null;
  close(): void;
}
/** Injection points for tests; the defaults are the browser globals. */
export interface LocalDeps {
  channel?: (name: string) => ChannelLike | null;
  now?: () => number;
  setTimeout?: (fn: () => void, ms: number) => unknown;
  clearTimeout?: (id: unknown) => void;
  setInterval?: (fn: () => void, ms: number) => unknown;
  clearInterval?: (id: unknown) => void;
  random?: () => number;
  peerId?: string;
}

interface Member {
  peer: NetPeer;
  lastSeen: number;
}
interface LRoom {
  name: string;
  members: Map<string, Member>;
  own: Record<string, unknown>;
  cache: readonly NetPeer[] | null;
  peerCbs: Set<(p: readonly NetPeer[]) => void>;
  endCbs: Set<(c: string) => void>;
  connCbs: Set<(c: boolean) => void>;
  handle: NetRoom;
}

function isObj(r: unknown): r is Record<string, unknown> {
  return typeof r === 'object' && r !== null && !Array.isArray(r);
}

export function createLocalTransport(opts: TransportOptions, deps: LocalDeps = {}): NetTransport | null {
  const mkChannel =
    deps.channel ??
    ((n: string): ChannelLike | null => {
      const C = (globalThis as { BroadcastChannel?: new (n: string) => ChannelLike }).BroadcastChannel;
      return C ? new C(n) : null;
    });
  let chan: ChannelLike | null = null;
  try {
    chan = mkChannel(CHANNEL);
  } catch {
    chan = null;
  }
  if (!chan) return null;
  const channel: ChannelLike = chan;
  const now = deps.now ?? ((): number => performance.now());
  const rand = deps.random ?? Math.random;
  const setT = deps.setTimeout ?? ((fn: () => void, ms: number): unknown => setTimeout(fn, ms));
  const clearT = deps.clearTimeout ?? ((id: unknown): void => clearTimeout(id as ReturnType<typeof setTimeout>));
  const setI = deps.setInterval ?? ((fn: () => void, ms: number): unknown => setInterval(fn, ms));
  const clearI = deps.clearInterval ?? ((id: unknown): void => clearInterval(id as ReturnType<typeof setInterval>));
  const lag = Math.max(0, opts.lag ?? 0);
  const jitter = Math.max(0, opts.jitter ?? 0);
  const drop = Math.min(1, Math.max(0, opts.drop ?? 0));

  const myId =
    deps.peerId ??
    (() => {
      const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
      const bytes = new Uint8Array(16);
      const c = (globalThis as { crypto?: Crypto }).crypto;
      if (c && typeof c.getRandomValues === 'function') c.getRandomValues(bytes);
      else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
      let s = '';
      for (let i = 0; i < 16; i++) s += alphabet[bytes[i] % alphabet.length];
      return s;
    })();

  const rooms = new Map<string, LRoom>();
  const timers = new Set<unknown>();
  let disposed = false;

  const post = (m: Record<string, unknown>): void => {
    if (disposed) return;
    try {
      channel.postMessage(m);
    } catch {
      /* channel closed */
    }
  };
  const selfPeer = (r: LRoom): NetPeer => ({ peer: myId, self: true, presence: Object.freeze({ ...r.own }), updatedAt: now() });
  const notify = (r: LRoom): void => {
    r.cache = null;
    if (!r.peerCbs.size) return;
    const list = r.handle.peers();
    for (const cb of [...r.peerCbs]) cb(list);
  };

  const openRoom = (name: string): LRoom => {
    const r: LRoom = {
      name,
      members: new Map(),
      own: {},
      cache: null,
      peerCbs: new Set(),
      endCbs: new Set(),
      connCbs: new Set(),
      handle: null as unknown as NetRoom,
    };
    r.members.set(myId, { peer: selfPeer(r), lastSeen: now() });
    r.handle = {
      name: name === '' ? null : name,
      setPresence(patch: Record<string, unknown>): void {
        if (disposed || rooms.get(name) !== r) return;
        const merged: Record<string, unknown> = { ...r.own };
        for (const k of Object.keys(patch)) {
          if (patch[k] === null) delete merged[k];
          else merged[k] = patch[k];
        }
        let bytes = 0;
        try {
          bytes = new TextEncoder().encode(JSON.stringify(merged)).length;
        } catch {
          bytes = Infinity;
        }
        if (bytes > MAX_BYTES) {
          console.error(`agr-net local: presence is ${bytes} bytes (limit ${MAX_BYTES}), write ignored`);
          return;
        }
        r.own = merged;
        r.members.set(myId, { peer: selfPeer(r), lastSeen: now() });
        notify(r);
        post({ t: 'p', room: name, peer: myId, presence: merged });
      },
      peers(): readonly NetPeer[] {
        if (!r.cache) r.cache = Object.freeze([...r.members.values()].map((m) => m.peer));
        return r.cache;
      },
      onPeers(cb): Unsub {
        r.peerCbs.add(cb);
        return () => r.peerCbs.delete(cb);
      },
      connected: () => !disposed && rooms.get(name) === r,
      onConnection(cb): Unsub {
        r.connCbs.add(cb);
        return () => r.connCbs.delete(cb);
      },
      onEnded(cb): Unsub {
        r.endCbs.add(cb);
        return () => r.endCbs.delete(cb);
      },
      leave(): void {
        if (name === '' || rooms.get(name) !== r) return;
        rooms.delete(name);
        post({ t: 'bye', room: name, peer: myId });
      },
    };
    rooms.set(name, r);
    post({ t: 'hello', room: name, peer: myId });
    post({ t: 'hb', room: name, peer: myId });
    return r;
  };

  const handle = (data: Record<string, unknown>): void => {
    const room = data['room'];
    if (typeof room !== 'string') return;
    const r = rooms.get(room);
    if (!r) return;
    const t = data['t'];
    if (t === 'hello') {
      if (Object.keys(r.own).length) post({ t: 'p', room, peer: myId, presence: r.own });
      else post({ t: 'hb', room, peer: myId });
      return;
    }
    const peer = data['peer'];
    if (typeof peer !== 'string' || peer === myId || peer.length === 0 || peer.length > 64) return;
    if (t === 'bye') {
      if (r.members.delete(peer)) notify(r);
      return;
    }
    if (t === 'p') {
      const presence = data['presence'];
      if (!isObj(presence)) return;
      let bytes = 0;
      try {
        bytes = new TextEncoder().encode(JSON.stringify(presence)).length;
      } catch {
        return;
      }
      if (bytes > MAX_BYTES) return;
      r.members.set(peer, { peer: { peer, self: false, presence: Object.freeze(presence), updatedAt: now() }, lastSeen: now() });
      notify(r);
      return;
    }
    if (t === 'hb') {
      const m = r.members.get(peer);
      if (m) m.lastSeen = now();
      else {
        r.members.set(peer, { peer: { peer, self: false, presence: Object.freeze({}), updatedAt: now() }, lastSeen: now() });
        notify(r);
      }
    }
  };

  channel.onmessage = (e): void => {
    if (disposed) return;
    const data = e.data;
    if (!isObj(data)) return;
    const t = data['t'];
    const run = (): void => {
      if (!disposed) handle(data);
    };
    if (t !== 'bye' && drop > 0 && rand() < drop) return;
    const d = lag + rand() * jitter;
    if (d > 0) {
      const id = setT(() => {
        timers.delete(id);
        run();
      }, d);
      timers.add(id);
    } else run();
  };

  const hb = setI(() => {
    for (const r of rooms.values()) post({ t: 'hb', room: r.name, peer: myId });
  }, HB_MS);
  const sweep = setI(() => {
    const t = now();
    for (const r of rooms.values()) {
      let changed = false;
      for (const [id, m] of r.members) {
        if (id !== myId && t - m.lastSeen > EXPIRE_MS) {
          r.members.delete(id);
          changed = true;
        }
      }
      if (changed) notify(r);
    }
  }, SWEEP_MS);

  const byeAll = (): void => {
    for (const r of rooms.values()) post({ t: 'bye', room: r.name, peer: myId });
  };
  const g = globalThis as { addEventListener?: (t: string, f: () => void) => void; removeEventListener?: (t: string, f: () => void) => void };
  if (typeof g.addEventListener === 'function') g.addEventListener('pagehide', byeAll);

  const lobby = openRoom('');
  return {
    kind: 'local',
    lobby: lobby.handle,
    join(name: string): Promise<NetRoom> {
      if (disposed) return Promise.reject(new Error('upstream_error'));
      if (typeof name !== 'string' || !NAME_RE.test(name)) return Promise.reject(new Error('invalid_argument'));
      const have = rooms.get(name);
      if (have) return Promise.resolve(have.handle);
      return Promise.resolve(openRoom(name).handle);
    },
    now,
    dispose(): void {
      if (disposed) return;
      byeAll();
      disposed = true;
      clearI(hb);
      clearI(sweep);
      for (const id of timers) clearT(id);
      timers.clear();
      if (typeof g.removeEventListener === 'function') g.removeEventListener('pagehide', byeAll);
      channel.onmessage = null;
      channel.close();
      rooms.clear();
    },
  };
}
