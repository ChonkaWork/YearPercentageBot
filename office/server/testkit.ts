// Helpers shared by the hub tests (not imported by production code).
import WebSocket from 'ws';
import { botStep, type BotLevel } from '../src/ai/bots.ts';
import type { GameView, Intent, Seat } from '../src/shared/types.ts';
import { WIRE_LIMITS, type RoomView, type S2C } from '../src/shared/wire.ts';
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


/** The bot's next intent for the seat of `view`, or null when it has nothing to do (ready and waiting, or the game is over and the battle seen). */
export function botIntent(view: GameView, level: BotLevel = 'manager'): Intent | null {
  if (view.phase === 'setup' && view.start[view.seat]) return null;
  if (view.phase === 'recruit' && view.me.ready && !view.battle) return null;
  if (view.phase === 'done' && !view.battle) return null;   // «Ще партію» is the test's own decision
  return botStep(view, level);
}

type Pair<T> = [T, T];

/** Plays a whole game (setup, every round, up to the result screen) through two fake clients with bots.
 *  `after` runs after every accepted intent. Returns the number of intents. */
export function driveFake(clients: Pair<FakeClient>, level: BotLevel = 'manager', after?: (seat: Seat, intent: Intent) => void): number {
  let n = 0;
  for (let guard = 0; guard < 20000; guard++) {
    const g = clients.map((c) => c.view()!.game!) as Pair<GameView>;
    if (g[0].phase === 'done' && !g[0].battle && !g[1].battle) return n;
    let moved = false;
    for (const seat of [0, 1] as const) {
      const intent = botIntent(clients[seat].view()!.game!, level);
      if (!intent) continue;
      clients[seat].send({ t: 'intent', intent });
      if (clients[seat].lastRejected()) throw new Error(`rejected: ${clients[seat].lastRejected()} for ${JSON.stringify(intent)}`);
      n += 1;
      moved = true;
      after?.(seat, intent);
    }
    if (!moved) throw new Error('nobody can move');
  }
  throw new Error('the game did not end');
}

/** Sends one intent through a real client and waits for the hub's answer (a state or a rejection). */
export async function sendAndWait(c: WsClient, intent: Intent): Promise<S2C> {
  const before = c.frames.length;
  c.send({ t: 'intent', intent });
  return c.waitFor((f) => f.t === 'state' || f.t === 'rejected', 3000, before);
}

/** Plays a whole game over real sockets (or until `stop` says so): each seat sends its next bot intent and the hub's answer is awaited. */
export async function playReal(clients: Pair<WsClient>, level: BotLevel = 'manager', stop?: (views: Pair<GameView>) => boolean): Promise<number> {
  let n = 0;
  // the hub allows a burst of 40 and then 20 messages a second per socket: pace like a (fast) phone
  const bucket = [{ tokens: 40 as number, at: Date.now() }, { tokens: 40 as number, at: Date.now() }];
  const pace = async (seat: Seat): Promise<void> => {
    const b = bucket[seat];
    for (;;) {
      const t = Date.now();
      b.tokens = Math.min(WIRE_LIMITS.burst, b.tokens + ((t - b.at) / 1000) * WIRE_LIMITS.msgsPerSec);
      b.at = t;
      if (b.tokens >= 3) break;
      await sleep(25);
    }
    b.tokens -= 1;
  };
  for (let guard = 0; guard < 20000; guard++) {
    const g = clients.map((c) => c.view()!.game!) as Pair<GameView>;
    if (g[0].phase === 'done' && !g[0].battle && !g[1].battle) return n;
    if (stop?.(g)) return n;
    let moved = false;
    for (const seat of [0, 1] as const) {
      const intent = botIntent(clients[seat].view()!.game!, level);
      if (!intent) continue;
      await pace(seat);
      const before = clients.map((c) => c.frames.length);
      clients[seat].send({ t: 'intent', intent });
      // wait for the hub's answer to this socket: a state or a rejection (an intent that changes nothing this seat sees sends nothing)
      const r = await clients[seat].waitFor((f) => f.t === 'state' || f.t === 'rejected', 500, before[seat]).catch(() => null);
      if (r && r.t === 'rejected') throw new Error(`rejected: ${r.error}`);
      n += 1;
      moved = true;
    }
    if (!moved) throw new Error('nobody can move');
    await sleep(2);
  }
  throw new Error('the game did not end');
}

export type { Intent };
