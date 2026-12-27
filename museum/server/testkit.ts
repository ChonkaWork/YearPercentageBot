// Helpers shared by the hub tests (not imported by production code).
import WebSocket from 'ws';
import { chooseIntent } from '../src/ai/bot.ts';
import type { GameView, Intent, Seat } from '../src/shared/types.ts';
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

/** A real `ws` client of a running hub. `send` keeps under the hub's rate limit (WIRE_LIMITS: 40 at once, 20 a second). */
export class WsClient {
  frames: S2C[] = [];
  closed: { code: number } | null = null;
  seat: Seat | null = null;
  token = '';
  code = '';
  private allowance = 30;
  private refilled = Date.now();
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
  async paced(frame: unknown): Promise<void> {
    for (;;) {
      const t = Date.now();
      this.allowance = Math.min(30, this.allowance + ((t - this.refilled) / 1000) * 18);
      this.refilled = t;
      if (this.allowance >= 1) break;
      await sleep(30);
    }
    this.allowance -= 1;
    this.send(frame);
  }
  async waitFor(pred: (f: S2C) => boolean, ms = 3000, fromIndex = 0): Promise<S2C> {
    const end = Date.now() + ms;
    let from = fromIndex;
    while (Date.now() < end) {
      for (; from < this.frames.length; from++) if (pred(this.frames[from])) return this.frames[from];
      await sleep(2);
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

/** What a seat does now, per its own view: ready, start, or the bot's decision on its turn. Null otherwise. */
export function botIntent(v: GameView): Intent | null {
  if ((v.phase === 'setup' || v.phase === 'intro') && !v.setup.ready[v.you]) return chooseIntent(v);
  return v.phase === 'play' && v.yourTurn ? chooseIntent(v) : null;
}

type Pair<T> = [T, T];

/** The seat that has something to do, or null when the night is over. */
function mover(views: Pair<GameView>): Seat | null {
  for (const i of [0, 1] as const) if (botIntent(views[i]) !== null) return i;
  return null;
}

/** Plays `moves` bot moves (the whole night when omitted) through two fake clients. `each` runs before every one (move the
 *  clock there, or the rate limit bites). Returns the number of moves. */
export function driveFake(clients: Pair<FakeClient>, moves = Infinity, each: () => void = () => {}): number {
  let n = 0;
  while (n < moves) {
    const seat = mover([clients[0].view()!.game!, clients[1].view()!.game!]);
    if (seat === null) break;
    each();
    const before = clients[seat].count('rejected');
    clients[seat].send({ t: 'intent', intent: botIntent(clients[seat].view()!.game!)! });
    if (clients[seat].count('rejected') > before) throw new Error(`rejected: ${clients[seat].lastRejected()}`);
    n += 1;
  }
  return n;
}

/** Sends one intent through a real client and waits for the hub's answer (a state or a rejection). */
export async function sendAndWait(c: WsClient, intent: Intent): Promise<S2C> {
  const before = c.frames.length;
  await c.paced({ t: 'intent', intent });
  return c.waitFor((f) => f.t === 'state' || f.t === 'rejected', 3000, before);
}

/** Plays `moves` bot moves (the whole night when omitted) over real sockets; waits until both clients hold the new state. */
export async function playReal(clients: Pair<WsClient>, moves = Infinity): Promise<number> {
  let n = 0;
  while (n < moves) {
    const seat = mover([clients[0].view()!.game!, clients[1].view()!.game!]);
    if (seat === null) break;
    const c = clients[seat];
    const intent = botIntent(c.view()!.game!)!;
    const other = clients[seat === 0 ? 1 : 0];
    const before = other.frames.length;
    const r = await sendAndWait(c, intent);
    if (r.t === 'rejected') throw new Error(`rejected: ${r.error}`);
    await other.waitFor((f) => f.t === 'state', 3000, before);
    n += 1;
  }
  return n;
}
