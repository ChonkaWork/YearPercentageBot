// Adapter over the claude.ai artifact `room` capability (3.2). Presence only: never emit/on.
import type { NetPeer, NetRoom, NetTransport, TransportOptions, Unsub } from './transport';
import { presenceBytes } from './protocol';

const WRITE_FLOOR_MS = 50;
const DEBOUNCE_MS = 2000;
const TERMINAL = new Set(['revoked', 'not_granted', 'capability_disabled', 'capability_removed', 'transform_error']);
const NAME_RE = /^[a-z0-9][a-z0-9_.-]{0,47}$/;

export interface RoomDeps {
  use?: (capability: string) => Promise<unknown>;
  now?: () => number;
  setTimeout?: (fn: () => void, ms: number) => unknown;
  clearTimeout?: (id: unknown) => void;
}

function codeOf(e: unknown): string {
  if (typeof e === 'object' && e !== null) {
    const c = (e as { code?: unknown }).code;
    if (typeof c === 'string') return c;
    const m = (e as { message?: unknown }).message;
    if (typeof m === 'string') return m;
  }
  return 'upstream_error';
}

export async function createRoomTransport(_opts?: TransportOptions, deps: RoomDeps = {}): Promise<NetTransport | null> {
  const w = (globalThis as { window?: Window }).window;
  const use = deps.use ?? w?.claude?.use?.bind(w.claude);
  if (typeof use !== 'function') return null;
  let ns: ClaudeRoomNamespace | null = null;
  try {
    const got = await use('room');
    if (got && typeof got === 'object') ns = got as ClaudeRoomNamespace;
  } catch {
    ns = null;
  }
  if (!ns) return null;
  const root: ClaudeRoomNamespace = ns;

  const now = deps.now ?? ((): number => performance.now());
  const setT = deps.setTimeout ?? ((fn: () => void, ms: number): unknown => setTimeout(fn, ms));
  const clearT = deps.clearTimeout ?? ((id: unknown): void => clearTimeout(id as ReturnType<typeof setTimeout>));

  const wrappers = new Set<Wrapper>();
  let loggedInvalid = false;

  interface Wrapper {
    ended(code: string): void;
    handle: NetRoom;
  }

  const endAll = (code: string): void => {
    for (const wr of [...wrappers]) wr.ended(code);
  };

  const makeRoom = (api: ClaudeRoomShared, name: string | null, leaveFn: (() => Promise<void>) | null): Wrapper => {
    let pending: Record<string, unknown> = {};
    let hasPending = false;
    let lastWrite = Number.NEGATIVE_INFINITY;
    let writeTimer: unknown = null;
    let isEnded = false;
    let connState = false;
    let connTimer: unknown = null;
    const endCbs = new Set<(c: string) => void>();
    const connCbs = new Set<(c: boolean) => void>();
    const subs: Unsub[] = [];
    const cache = new WeakMap<ClaudeRoomPeer, NetPeer>();
    let lastSnap: readonly ClaudeRoomPeer[] | null = null;
    let lastList: readonly NetPeer[] = Object.freeze([]);

    const setConn = (c: boolean): void => {
      if (connState === c) return;
      connState = c;
      for (const cb of [...connCbs]) cb(c);
    };
    const ended = (code: string): void => {
      if (isEnded) return;
      isEnded = true;
      if (writeTimer !== null) clearT(writeTimer);
      if (connTimer !== null) clearT(connTimer);
      writeTimer = connTimer = null;
      setConn(false);
      for (const cb of [...endCbs]) cb(code);
    };
    const onErr = (e: ClaudeRoomError): void => {
      const code = codeOf(e);
      if (name === null && !TERMINAL.has(code)) return; // lobby: only terminal codes end it
      if (TERMINAL.has(code)) endAll(code);
      else ended(code);
    };
    const onWriteError = (e: unknown, size: number): void => {
      const code = codeOf(e);
      if (code === 'invalid_argument') {
        if (!loggedInvalid) {
          loggedInvalid = true;
          console.error(`agr-net room: presence rejected as invalid_argument (patch ${size} bytes) - this is a bug`);
        }
      } else if (TERMINAL.has(code)) endAll(code);
    };
    const flush = (): void => {
      writeTimer = null;
      if (isEnded || !hasPending) return;
      const patch = pending;
      pending = {};
      hasPending = false;
      lastWrite = now();
      const size = presenceBytes(patch);
      try {
        api.presence(patch).catch((e: unknown) => onWriteError(e, size));
      } catch (e) {
        onWriteError(e, size);
      }
    };

    try {
      connState = api.connected();
    } catch {
      connState = false;
    }
    try {
      subs.push(api.onPeers(() => {}, onErr));
      subs.push(
        api.onConnection((c) => {
          if (isEnded) return;
          if (c) {
            if (connTimer !== null) {
              clearT(connTimer);
              connTimer = null;
            }
            setConn(true);
          } else if (connState && connTimer === null) {
            connTimer = setT(() => {
              connTimer = null;
              let still = false;
              try {
                still = api.connected();
              } catch {
                still = false;
              }
              if (!still) setConn(false);
            }, DEBOUNCE_MS);
          }
        }, onErr),
      );
    } catch {
      /* a throwing capability is treated as unavailable below via onErr paths */
    }

    const handle: NetRoom = {
      name,
      setPresence(patch: Record<string, unknown>): void {
        if (isEnded) return;
        try {
          for (const k of Object.keys(patch)) pending[k] = patch[k];
          hasPending = true;
          if (writeTimer !== null) return;
          const wait = lastWrite + WRITE_FLOOR_MS - now();
          if (wait <= 0) flush();
          else writeTimer = setT(flush, wait);
        } catch {
          /* never throws */
        }
      },
      peers(): readonly NetPeer[] {
        let snap: readonly ClaudeRoomPeer[];
        try {
          snap = api.peers();
        } catch {
          return lastList;
        }
        if (snap === lastSnap) return lastList;
        lastSnap = snap;
        const out: NetPeer[] = [];
        for (const p of snap) {
          if (p.kind === 'agent') continue;
          let np = cache.get(p);
          if (!np) {
            np = { peer: p.peer, self: p.sameTab === true, presence: p.presence, updatedAt: p.updatedAt };
            cache.set(p, np);
          }
          out.push(np);
        }
        lastList = Object.freeze(out);
        return lastList;
      },
      onPeers(cb): Unsub {
        try {
          const un = api.onPeers(() => cb(handle.peers()));
          subs.push(un);
          return un;
        } catch {
          return () => {};
        }
      },
      connected: () => connState && !isEnded,
      onConnection(cb): Unsub {
        connCbs.add(cb);
        return () => connCbs.delete(cb);
      },
      onEnded(cb): Unsub {
        endCbs.add(cb);
        return () => endCbs.delete(cb);
      },
      leave(): void {
        if (name === null || isEnded) return;
        isEnded = true;
        if (writeTimer !== null) clearT(writeTimer);
        if (connTimer !== null) clearT(connTimer);
        for (const u of subs) {
          try {
            u();
          } catch {
            /* ignore */
          }
        }
        wrappers.delete(wr);
        try {
          void leaveFn?.().catch(() => {});
        } catch {
          /* ignore */
        }
      },
    };
    const wr: Wrapper = { ended, handle };
    wrappers.add(wr);
    return wr;
  };

  const lobby = makeRoom(root, null, null);
  const named = new Map<string, Wrapper>();

  return {
    kind: 'room',
    lobby: lobby.handle,
    async join(name: string): Promise<NetRoom> {
      if (typeof name !== 'string' || !NAME_RE.test(name)) throw new Error('invalid_argument');
      const have = named.get(name);
      if (have) return have.handle;
      let nr: ClaudeNamedRoom;
      try {
        nr = await root.join(name);
      } catch (e) {
        throw new Error(codeOf(e));
      }
      const wr = makeRoom(nr, name, () => nr.leave());
      named.set(name, wr);
      wr.handle.onEnded(() => named.delete(name));
      const origLeave = wr.handle.leave;
      wr.handle.leave = (): void => {
        named.delete(name);
        origLeave();
      };
      return wr.handle;
    },
    now,
    dispose(): void {
      for (const wr of [...wrappers]) wr.handle.leave();
    },
  };
}
