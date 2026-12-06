// Reconnecting WebSocket wrapper (PLAN 8, 9), ported from express: injectable WebSocket constructor
// and timers, backoff with jitter, a silence watchdog, `pong` replies, `pagehide` and a debug cut. Imports only `shared`.
import type { C2S } from '../shared/wire.ts';

export interface TimerLike { set(fn: () => void, ms: number): unknown; clear(h: unknown): void }

/** The slice of the WebSocket API used here. The real `WebSocket` is assignable to it. */
export interface WebSocketLike {
  readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  onopen: ((ev: never) => void) | null;
  onmessage: ((ev: never) => void) | null;
  onclose: ((ev: never) => void) | null;
  onerror: ((ev: never) => void) | null;
}
export type WebSocketCtor = new (url: string) => WebSocketLike;

export const SOCKET_TIMING = {
  backoffMs: [250, 500, 1000, 2000],
  steadyMs: 3000,
  jitterFrac: 0.2,
  silentMs: 8000,        // no frame at all on an open link: dead (the hub pings every 5 s)
  connectMs: 4000,       // an attempt that has not opened by now is abandoned
  watchdogMs: 1000,
} as const;

export interface EventTargetLike {
  addEventListener(type: string, fn: () => void): void;
  removeEventListener(type: string, fn: () => void): void;
}

export interface SocketOptions {
  url: string;
  WebSocket?: WebSocketCtor;
  timers?: TimerLike;
  now?: () => number;
  random?: () => number;
  /** Where `pagehide` / `pageshow` are listened for; default globalThis when it has addEventListener. */
  target?: EventTargetLike | null;
  /** The link opened (send `hello` here). */
  onOpen(): void;
  /** A parsed server frame (`ping` is answered internally and not forwarded). */
  onFrame(frame: Record<string, unknown>): void;
  /** The link went down: a closed socket, a failed attempt, or the watchdog. Called once per loss. */
  onDown(): void;
}

export interface ReconnectingSocket {
  /** False when the link is not open (the frame is dropped). */
  send(frame: C2S): boolean;
  isOpen(): boolean;
  /** Drops the link and keeps it down for `ms`, then reconnects (tests and the debug API). */
  cut(ms: number): void;
  /** Permanent: no more reconnects. */
  close(): void;
}

/** `ws(s)://<host>/ws` for the page that served the game. */
export function wsUrlFor(loc: { protocol: string; host: string }): string {
  return `${loc.protocol === 'https:' ? 'wss' : 'ws'}://${loc.host}/ws`;
}

export function backoffDelay(retry: number, random: () => number): number {
  const base = retry < SOCKET_TIMING.backoffMs.length ? SOCKET_TIMING.backoffMs[retry] : SOCKET_TIMING.steadyMs;
  return Math.round(base * (1 + random() * SOCKET_TIMING.jitterFrac));
}

function defaultTimers(): TimerLike {
  return { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) };
}

export function createSocket(o: SocketOptions): ReconnectingSocket {
  const Ctor: WebSocketCtor | undefined = o.WebSocket ?? (typeof WebSocket !== 'undefined' ? (WebSocket as unknown as WebSocketCtor) : undefined);
  const timers = o.timers ?? defaultTimers();
  const now = o.now ?? (() => Date.now());
  const random = o.random ?? Math.random;
  const target: EventTargetLike | null = o.target !== undefined ? o.target
    : typeof globalThis !== 'undefined' && typeof (globalThis as { addEventListener?: unknown }).addEventListener === 'function'
      ? (globalThis as unknown as EventTargetLike) : null;

  let ws: WebSocketLike | null = null;
  let gen = 0;
  let open = false;
  let gotFrame = false;
  let lastFrame = 0;
  let startedAt = 0;
  let retry = 0;
  let reconnectTimer: unknown = null;
  let watchTimer: unknown = null;
  let forever = false;
  let hidden = false;

  const clearReconnect = (): void => {
    if (reconnectTimer !== null) timers.clear(reconnectTimer);
    reconnectTimer = null;
  };
  const clearWatch = (): void => {
    if (watchTimer !== null) timers.clear(watchTimer);
    watchTimer = null;
  };

  function scheduleReconnect(delay?: number): void {
    clearReconnect();
    if (forever || hidden) return;
    const d = delay ?? backoffDelay(retry++, random);
    reconnectTimer = timers.set(() => {
      reconnectTimer = null;
      connect();
    }, d);
  }

  /** The current socket is gone (or being dropped): tear it down, tell the owner, plan the next attempt. */
  function down(delay?: number): void {
    const sock = ws;
    if (!sock) return;
    ws = null;
    open = false;
    gen++;
    clearWatch();
    sock.onopen = sock.onmessage = sock.onclose = null;
    sock.onerror = () => {};   // `ws` emits an error when closed while connecting
    try {
      sock.close();
    } catch {
      /* already closed */
    }
    o.onDown();
    scheduleReconnect(delay);
  }

  function armWatch(mine: number): void {
    clearWatch();
    watchTimer = timers.set(() => {
      watchTimer = null;
      if (mine !== gen || !ws) return;
      const t = now();
      const stuck = open ? t - lastFrame > SOCKET_TIMING.silentMs : t - startedAt > SOCKET_TIMING.connectMs;
      if (stuck) down();
      else armWatch(mine);
    }, SOCKET_TIMING.watchdogMs);
  }

  function connect(): void {
    if (forever || ws || !Ctor) return;
    clearReconnect();
    const mine = ++gen;
    let sock: WebSocketLike;
    try {
      sock = new Ctor(o.url);
    } catch {
      o.onDown();
      scheduleReconnect();
      return;
    }
    ws = sock;
    open = false;
    gotFrame = false;
    startedAt = lastFrame = now();
    sock.onopen = () => {
      if (mine !== gen) return;
      open = true;
      lastFrame = now();
      o.onOpen();
    };
    sock.onmessage = (ev: { data: unknown }) => {
      if (mine !== gen) return;
      lastFrame = now();
      if (!gotFrame) {
        gotFrame = true;
        retry = 0;
      }
      let v: unknown;
      try {
        v = typeof ev.data === 'string' ? JSON.parse(ev.data) : null;
      } catch {
        return;
      }
      if (typeof v !== 'object' || v === null || Array.isArray(v) || typeof (v as { t?: unknown }).t !== 'string') return;
      const frame = v as Record<string, unknown>;
      if (frame.t === 'ping') {
        try {
          sock.send(JSON.stringify({ t: 'pong' }));
        } catch {
          /* the watchdog notices a broken link */
        }
        return;
      }
      o.onFrame(frame);
    };
    sock.onclose = () => {
      if (mine !== gen) return;
      down();
    };
    sock.onerror = () => {
      /* a close always follows */
    };
    armWatch(mine);
  }

  const onPageHide = (): void => {
    hidden = true;
    clearReconnect();
    const sock = ws;
    if (!sock) return;
    ws = null;
    open = false;
    gen++;
    clearWatch();
    sock.onopen = sock.onmessage = sock.onclose = null;
    sock.onerror = () => {};   // `ws` emits an error when closed while connecting
    try {
      sock.close(1000);
    } catch {
      /* already closed */
    }
    o.onDown();
  };
  const onPageShow = (): void => {
    if (!hidden) return;
    hidden = false;
    retry = 0;
    connect();
  };
  target?.addEventListener('pagehide', onPageHide);
  target?.addEventListener('pageshow', onPageShow);

  connect();

  return {
    send(frame) {
      if (!ws || !open) return false;
      try {
        ws.send(JSON.stringify(frame));
        return true;
      } catch {
        return false;
      }
    },
    isOpen: () => open,
    cut(ms) {
      if (forever) return;
      const d = Math.max(0, ms);
      if (ws) down(d);
      else scheduleReconnect(d);
    },
    close() {
      forever = true;
      clearReconnect();
      clearWatch();
      target?.removeEventListener('pagehide', onPageHide);
      target?.removeEventListener('pageshow', onPageShow);
      const sock = ws;
      ws = null;
      open = false;
      gen++;
      if (sock) {
        sock.onopen = sock.onmessage = sock.onclose = null;
        sock.onerror = () => {};   // a close while still connecting makes `ws` emit an error; nobody is listening any more
        try {
          sock.close(1000);
        } catch {
          /* already closed */
        }
      }
    },
  };
}
