// Helpers shared by the hub tests (not imported by production code).
import WebSocket from 'ws';
import { CASE } from '../src/content/case.ts';
import { goldenSteps, finishSteps, type Step } from '../src/engine/testkit.ts';
import type { Intent, Seat } from '../src/shared/types.ts';
import type { RoomView, S2C } from '../src/shared/wire.ts';
import type { Conn, Rooms } from './rooms.ts';

/** A fake socket attached to a `Rooms` instance. */
export class FakeClient {
  frames: S2C[] = [];
  killed = false;
  conn: Conn;
  seat: Seat | null = null;
  token = '';
  code = '';
  constructor(readonly rooms: Rooms) {
    this.conn = rooms.connect((f) => this.frames.push(JSON.parse(f) as S2C), () => { this.killed = true; });
  }
  send(frame: unknown): void {
    this.conn.receive(typeof frame === 'string' ? frame : JSON.stringify(frame));
  }
  close(): void {
    this.conn.close();
  }
  last<T extends S2C['t']>(t: T): Extract<S2C, { t: T }> | undefined {
    for (let i = this.frames.length - 1; i >= 0; i--) if (this.frames[i].t === t) return this.frames[i] as Extract<S2C, { t: T }>;
    return undefined;
  }
  count(t: S2C['t']): number {
    return this.frames.filter((f) => f.t === t).length;
  }
  /** Latest room view; also records seat, token and code from `seated`. */
  view(): RoomView | null {
    const seated = this.last('seated');
    if (seated) {
      this.seat = seated.seat;
      this.token = seated.token;
      this.code = seated.code;
    }
    return this.last('state')?.room ?? null;
  }
  lastRejected(): string | undefined {
    return this.last('rejected')?.error;
  }
  clear(): void {
    this.frames = [];
  }
}

// ---- real sockets ----

export const sleep = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));

/** A real `ws` client of a running hub. */
export class WsClient {
  frames: S2C[] = [];
  closed: { code: number } | null = null;
  seat: Seat | null = null;
  token = '';
  code = '';
  private constructor(readonly ws: WebSocket) {
    ws.on('message', (d) => {
      const f = JSON.parse(d.toString()) as S2C;
      this.frames.push(f);
      if (f.t === 'seated') {
        this.seat = f.seat;
        this.token = f.token;
        this.code = f.code;
      }
    });
    ws.on('close', (code) => {
      this.closed = { code };
    });
    ws.on('error', () => {});
  }
  static connect(url: string): Promise<WsClient> {
    return new Promise((ok, fail) => {
      const ws = new WebSocket(url);
      const c = new WsClient(ws);
      ws.once('open', () => ok(c));
      ws.once('error', fail);
    });
  }
  send(frame: unknown): void {
    this.ws.send(typeof frame === 'string' ? frame : JSON.stringify(frame));
  }
  async waitFor(pred: (f: S2C) => boolean, ms = 3000, fromIndex = 0): Promise<S2C> {
    const end = Date.now() + ms;
    let from = fromIndex;
    while (Date.now() < end) {
      for (; from < this.frames.length; from++) if (pred(this.frames[from])) return this.frames[from];
      await sleep(4);
    }
    throw new Error('timeout waiting for a frame');
  }
  view(): RoomView | null {
    for (let i = this.frames.length - 1; i >= 0; i--) {
      const f = this.frames[i];
      if (f.t === 'state') return f.room;
    }
    return null;
  }
  close(): void {
    this.ws.close();
  }
}


/** The whole case as per-seat intents for a game whose seat 0 is the scout (the roles `newGame` gives): ready, golden path, final, answers, lock. */
export function fullGame(roles: [string, string] = ['scout', 'scribe']): Step[] {
  return [...goldenSteps(CASE, roles), ...finishSteps(CASE)];
}

/** Sends one step through the right client and waits for the hub to answer (state or wrong or rejected). */
export async function play(clients: [WsClient, WsClient], step: Step): Promise<void> {
  const c = clients[step.seat];
  const before = c.frames.length;
  c.send({ t: 'intent', intent: step.intent });
  await c.waitFor((f) => f.t === 'state' || f.t === 'rejected', 3000, before);
}

export type { Intent };
