// Helpers shared by the hub tests (not imported by production code).
import WebSocket from 'ws';
import { RULES } from '../src/content/cards.ts';
import { legalIntents } from '../src/engine/engine.ts';
import { step as rngStep } from '../src/shared/rng.ts';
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


/**
 * What a seat does now, per its own view: a random legal intent on its turn, else null. The choice depends on the view
 * alone, so that a game continued after a restart is played the same way.
 */
export function randomMove(v: GameView): Intent | null {
  const legal = legalIntents(RULES, v, v.you);
  return legal.length === 0 ? null : legal[Math.floor(rngStep(v.seq * 31 + v.turnNo).x * legal.length)];
}

type Pair<T> = [T, T];

/** The seat that has something to do, or null when the game is over (or nobody can act). */
function mover(views: [GameView, GameView]): Seat | null {
  for (const i of [0, 1] as const) if (randomMove(views[i]) !== null) return i;
  return null;
}

/** Plays `moves` random moves (the whole game when omitted) through two fake clients. Returns the number of moves. */
export function driveFake(clients: Pair<FakeClient>, moves = Infinity): number {
  let n = 0;
  while (n < moves) {
    const seat = mover([clients[0].view()!.game!, clients[1].view()!.game!]);
    if (seat === null) break;
    const intent = randomMove(clients[seat].view()!.game!)!;
    clients[seat].send({ t: 'intent', intent });
    if (clients[seat].lastRejected()) throw new Error(`rejected: ${clients[seat].lastRejected()}`);
    n += 1;
  }
  return n;
}

/** Sends one intent through a real client and waits for the hub's answer (a state or a rejection). */
export async function sendAndWait(c: WsClient, intent: Intent): Promise<S2C> {
  const before = c.frames.length;
  c.send({ t: 'intent', intent });
  return c.waitFor((f) => f.t === 'state' || f.t === 'rejected', 3000, before);
}

/** Plays `moves` random moves (the whole game when omitted) over real sockets; waits until both clients hold the new state. */
export async function playReal(clients: Pair<WsClient>, moves = Infinity): Promise<number> {
  let n = 0;
  while (n < moves) {
    const seat = mover([clients[0].view()!.game!, clients[1].view()!.game!]);
    if (seat === null) break;
    const c = clients[seat];
    const intent = randomMove(c.view()!.game!)!;
    const other = clients[seat === 0 ? 1 : 0];
    const before = other.frames.length;
    const r = await sendAndWait(c, intent);
    if (r.t === 'rejected') throw new Error(`rejected: ${r.error}`);
    await other.waitFor((f) => f.t === 'state', 3000, before);
    n += 1;
  }
  return n;
}

export type { Intent };
