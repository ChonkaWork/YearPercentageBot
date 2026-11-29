// Test doubles for the online session: a fake WebSocket, a manual clock with timers and a fake page event target.
// Not imported by production code. The sample view is a literal, so these doubles need no engine.
import { RULES } from '../shared/constants';
import type { GameView } from '../shared/types';
import type { RoomView } from '../shared/wire';
import type { StorageLike } from './onlineSession';
import type { EventTargetLike, TimerLike, WebSocketLike } from './socket';

export class FakeWebSocket implements WebSocketLike {
  static instances: FakeWebSocket[] = [];
  static reset(): void {
    FakeWebSocket.instances = [];
  }
  static last(): FakeWebSocket {
    return FakeWebSocket.instances[FakeWebSocket.instances.length - 1];
  }
  readyState = 0;
  sent: string[] = [];
  closeCode: number | undefined;
  closeCalls = 0;
  onopen: ((ev: never) => void) | null = null;
  onmessage: ((ev: never) => void) | null = null;
  onclose: ((ev: never) => void) | null = null;
  onerror: ((ev: never) => void) | null = null;
  constructor(readonly url: string) {
    FakeWebSocket.instances.push(this);
  }
  send(data: string): void {
    if (this.readyState !== 1) throw new Error('socket is not open');
    this.sent.push(data);
  }
  close(code?: number): void {
    this.readyState = 3;
    this.closeCode = code;
    this.closeCalls += 1;
  }
  // test controls
  open(): void {
    this.readyState = 1;
    this.onopen?.(undefined as never);
  }
  recv(frame: unknown): void {
    this.onmessage?.({ data: typeof frame === 'string' ? frame : JSON.stringify(frame) } as never);
  }
  /** The server (or the network) drops the connection. */
  drop(): void {
    this.readyState = 3;
    this.onclose?.({ code: 1006 } as never);
  }
  frames(): { t: string; [k: string]: unknown }[] {
    return this.sent.map((s) => JSON.parse(s) as { t: string });
  }
  types(): string[] {
    return this.frames().map((f) => f.t);
  }
}

export class FakeClock {
  t = 1000;
  delays: number[] = [];
  private seq = 0;
  private pending = new Map<number, { at: number; fn: () => void }>();
  now = (): number => this.t;
  timers: TimerLike = {
    set: (fn, ms) => {
      const id = ++this.seq;
      this.delays.push(ms);
      this.pending.set(id, { at: this.t + ms, fn });
      return id;
    },
    clear: (h) => void this.pending.delete(h as number),
  };
  advance(ms: number): void {
    const end = this.t + ms;
    for (;;) {
      let best: [number, { at: number; fn: () => void }] | null = null;
      for (const e of this.pending) if (e[1].at <= end && (!best || e[1].at < best[1].at)) best = e;
      if (!best) break;
      this.pending.delete(best[0]);
      this.t = Math.max(this.t, best[1].at);
      best[1].fn();
    }
    this.t = end;
  }
  get pendingCount(): number {
    return this.pending.size;
  }
}

export class FakeTarget implements EventTargetLike {
  private map = new Map<string, Set<() => void>>();
  addEventListener(type: string, fn: () => void): void {
    if (!this.map.has(type)) this.map.set(type, new Set());
    this.map.get(type)!.add(fn);
  }
  removeEventListener(type: string, fn: () => void): void {
    this.map.get(type)?.delete(fn);
  }
  fire(type: string): void {
    for (const fn of [...(this.map.get(type) ?? [])]) fn();
  }
  count(type: string): number {
    return this.map.get(type)?.size ?? 0;
  }
}

export class FakeStorage implements StorageLike {
  map = new Map<string, string>();
  getItem(k: string): string | null {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.map.set(k, v);
  }
  removeItem(k: string): void {
    this.map.delete(k);
  }
}

/** The view a freshly seated pair would get (setup phase, nobody started). A literal, so no engine is needed. */
export function sampleGameView(seat: 0 | 1 = 0): GameView {
  const me = (branch: 'scranton' | 'stamford'): GameView['me'] => ({
    branch, health: RULES.health, floor: 1, upCost: RULES.upCost[0], coins: 0, staffCost: RULES.staffCost, board: [],
    hand: [], played: [], deck: [], discard: [], staff: [], cards: [], frozen: false, freeRefresh: 0, shredded: false,
    events: [], bonus: null, ready: false,
  });
  return {
    v: 1, phase: 'setup', round: 0, seat, start: [false, false],
    me: me(seat === 0 ? 'scranton' : 'stamford'),
    opp: { branch: seat === 0 ? 'stamford' : 'scranton', health: RULES.health, ready: false, floor: 1, board: [] },
    battle: null, history: [], winner: null, again: [false, false],
  };
}

export function sampleRoom(o: Partial<RoomView> = {}): RoomView {
  return {
    code: 'ABCD', rev: 1,
    seats: [{ name: 'Аня', connected: true }, { name: 'Богдан', connected: true }],
    game: sampleGameView(), ...o,
  };
}
