// Helpers shared by the hub tests (not imported by production code).
import WebSocket from 'ws';
import { legalActions, legalWillowCells } from '../src/engine/index.ts';
import { stdPair } from '../src/engine/testkit.ts';
import type { GameState, Intent, MapPair, Seat } from '../src/shared/types.ts';
import type { RoomView, S2C } from '../src/shared/wire.ts';
import type { Conn, Rooms } from './rooms.ts';

export const TEST_PAIRS: MapPair[] = [stdPair()];

/** A legal next intent for this seat, or null when it has nothing to do (waiting for the other seat, or game over). */
export function nextIntent(g: GameState, seat: Seat, rng: () => number): Intent | null {
  if (g.phase === 'over') return null;
  const p = g.players[seat];
  if (g.phase === 'willow') {
    if (p.willowPick !== null) return null;
    const cells = legalWillowCells(g, seat === 0 ? 1 : 0);
    return cells.length ? { t: 'willow', cell: cells[Math.floor(rng() * cells.length)] } : null;
  }
  if (p.done) return null;
  const dice = [0, 1, 2, 3] as const;
  const open = dice.filter((d) => legalActions(g, seat, d).length > 0);
  if (open.length === 0) return { t: 'done' };
  const acts = legalActions(g, seat, open[Math.floor(rng() * open.length)]);
  return { t: 'act', action: acts[Math.floor(rng() * acts.length)] };
}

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
  async waitFor(pred: (f: S2C) => boolean, ms = 3000): Promise<S2C> {
    const end = Date.now() + ms;
    let from = 0;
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

/** Plays legal intents for both seats over real sockets until `until` holds for client a's view. */
export async function drive(a: WsClient, b: WsClient, until: (g: GameState) => boolean, rng: () => number, paceMs = 25): Promise<void> {
  const end = Date.now() + 60000;
  while (Date.now() < end) {
    const g = a.view()?.game;
    if (g && until(g)) return;
    let moved = false;
    for (const c of [a, b]) {
      const v = c.view();
      if (!v?.game || c.seat === null) continue;
      const intent = nextIntent(v.game, c.seat, rng);
      if (intent) {
        c.send({ t: 'intent', intent });
        moved = true;
        await sleep(paceMs);
      }
    }
    if (!moved) await sleep(paceMs);
  }
  throw new Error('drive timed out');
}
