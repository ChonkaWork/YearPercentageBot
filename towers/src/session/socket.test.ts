import { beforeEach, describe, expect, it } from 'vitest';
import { FakeClock, FakeTarget, FakeWebSocket } from './fakeSocket.ts';
import { backoffDelay, createSocket, SOCKET_TIMING, wsUrlFor, type ReconnectingSocket } from './socket.ts';

let clock: FakeClock;
let target: FakeTarget;
let log: string[];
let frames: Record<string, unknown>[];

function make(random: () => number = () => 0): ReconnectingSocket {
  return createSocket({
    url: 'ws://hub/ws', WebSocket: FakeWebSocket, timers: clock.timers, now: clock.now, random, target,
    onOpen: () => log.push('open'),
    onFrame: (f) => frames.push(f),
    onDown: () => log.push('down'),
  });
}

beforeEach(() => {
  FakeWebSocket.reset();
  clock = new FakeClock();
  target = new FakeTarget();
  log = [];
  frames = [];
});

describe('url', () => {
  it('maps the page location to /ws', () => {
    expect(wsUrlFor({ protocol: 'http:', host: '192.168.0.5:5211' })).toBe('ws://192.168.0.5:5211/ws');
    expect(wsUrlFor({ protocol: 'https:', host: 'x.example' })).toBe('wss://x.example/ws');
  });
});

describe('backoff', () => {
  it('follows 250, 500, 1000, 2000 and then 3000 ms', () => {
    make();
    const reconnects: number[] = [];
    for (let i = 0; i < 7; i++) {
      FakeWebSocket.last().drop();
      const delay = clock.delays[clock.delays.length - 1];   // the reconnect timer armed by the drop
      reconnects.push(delay);
      clock.advance(delay);
    }
    expect(FakeWebSocket.instances.length).toBe(8);
    expect(reconnects).toEqual([250, 500, 1000, 2000, 3000, 3000, 3000]);
  });

  it('adds up to 20 percent of jitter', () => {
    expect(backoffDelay(0, () => 0)).toBe(250);
    expect(backoffDelay(0, () => 0.999)).toBe(300);
    expect(backoffDelay(3, () => 0.5)).toBe(2200);
    expect(backoffDelay(9, () => 1)).toBe(3600);
    for (let i = 0; i < 50; i++) {
      const d = backoffDelay(4, Math.random);
      expect(d).toBeGreaterThanOrEqual(3000);
      expect(d).toBeLessThanOrEqual(3600);
    }
  });

  it('starts over at 250 ms once a frame has arrived', () => {
    make();
    FakeWebSocket.last().drop();
    clock.advance(250);
    FakeWebSocket.last().drop();
    clock.advance(500);
    const ws = FakeWebSocket.last();
    ws.open();
    ws.recv({ t: 'welcome' });
    ws.drop();
    const last = clock.delays[clock.delays.length - 1];
    expect(last).toBe(250);
  });

  it('does not reset the backoff on a bare open without frames', () => {
    make();
    FakeWebSocket.last().drop();
    clock.advance(250);
    const ws = FakeWebSocket.last();
    ws.open();
    ws.drop();
    expect(clock.delays[clock.delays.length - 1]).toBe(500);
  });
});

describe('link events and frames', () => {
  it('reports open, parsed frames and down', () => {
    const s = make();
    expect(s.isOpen()).toBe(false);
    expect(s.send({ t: 'pong' })).toBe(false);
    const ws = FakeWebSocket.last();
    ws.open();
    expect(s.isOpen()).toBe(true);
    expect(s.send({ t: 'create', name: 'x', powers: false })).toBe(true);
    expect(ws.frames()).toEqual([{ t: 'create', name: 'x', powers: false }]);
    ws.recv({ t: 'welcome', app: 'chuh-hub', v: 1 });
    ws.recv('not json');
    ws.recv('[1]');
    ws.recv({ x: 1 });
    ws.recv('7');
    expect(frames).toEqual([{ t: 'welcome', app: 'chuh-hub', v: 1 }]);
    ws.drop();
    expect(log).toEqual(['open', 'down']);
    expect(s.isOpen()).toBe(false);
  });

  it('answers ping with pong and does not forward it', () => {
    make();
    const ws = FakeWebSocket.last();
    ws.open();
    ws.recv({ t: 'ping' });
    expect(ws.frames()).toEqual([{ t: 'pong' }]);
    expect(frames).toEqual([]);
  });

  it('ignores events of a socket it already replaced', () => {
    make();
    const old = FakeWebSocket.last();
    old.open();
    old.drop();
    clock.advance(250);
    const fresh = FakeWebSocket.last();
    expect(fresh).not.toBe(old);
    log.length = 0;
    old.onclose?.({ code: 1006 } as never);
    old.onmessage?.({ data: '{"t":"state"}' } as never);
    expect(log).toEqual([]);
    expect(frames).toEqual([]);
  });

  it('survives a constructor that throws', () => {
    let n = 0;
    class Throwing extends FakeWebSocket {
      constructor(url: string) {
        if (n++ < 2) throw new Error('blocked');
        super(url);
      }
    }
    createSocket({ url: 'x', WebSocket: Throwing, timers: clock.timers, now: clock.now, random: () => 0, target, onOpen: () => {}, onFrame: () => {}, onDown: () => log.push('down') });
    expect(log).toEqual(['down']);
    clock.advance(250);
    clock.advance(500);
    expect(FakeWebSocket.instances.length).toBe(1);
  });
});

describe('watchdog', () => {
  it('treats 8 s without any frame as a dead link', () => {
    make();
    const ws = FakeWebSocket.last();
    ws.open();
    ws.recv({ t: 'welcome' });
    clock.advance(7500);
    expect(log).toEqual(['open']);
    clock.advance(1600);   // checked once a second: dead between 8 and 9 s of silence
    expect(log).toEqual(['open', 'down']);
    expect(ws.closeCalls).toBe(1);
    clock.advance(250);
    expect(FakeWebSocket.instances.length).toBe(2);
  });

  it('is kept alive by pings', () => {
    make();
    const ws = FakeWebSocket.last();
    ws.open();
    for (let i = 0; i < 6; i++) {
      clock.advance(5000);
      ws.recv({ t: 'ping' });
    }
    expect(log).toEqual(['open']);
    expect(ws.types().filter((t) => t === 'pong').length).toBe(6);
  });

  it('abandons a connection attempt that never opens', () => {
    make();
    const ws = FakeWebSocket.last();
    clock.advance(SOCKET_TIMING.connectMs + 1500);
    expect(ws.closeCalls).toBe(1);
    expect(log).toEqual(['down']);
    clock.advance(300);
    expect(FakeWebSocket.instances.length).toBe(2);
  });
});

describe('cut, pagehide, close', () => {
  it('cut drops the link and reconnects after the given time', () => {
    const s = make();
    const ws = FakeWebSocket.last();
    ws.open();
    ws.recv({ t: 'welcome' });
    s.cut(4000);
    expect(log).toEqual(['open', 'down']);
    expect(s.isOpen()).toBe(false);
    clock.advance(3900);
    expect(FakeWebSocket.instances.length).toBe(1);
    clock.advance(200);
    expect(FakeWebSocket.instances.length).toBe(2);
  });

  it('cut while waiting for a reconnect postpones it', () => {
    const s = make();
    FakeWebSocket.last().drop();
    s.cut(2000);
    clock.advance(1900);
    expect(FakeWebSocket.instances.length).toBe(1);
    clock.advance(200);
    expect(FakeWebSocket.instances.length).toBe(2);
  });

  it('pagehide closes with 1000 and stays down until pageshow', () => {
    make();
    const ws = FakeWebSocket.last();
    ws.open();
    target.fire('pagehide');
    expect(ws.closeCode).toBe(1000);
    expect(log).toEqual(['open', 'down']);
    clock.advance(60000);
    expect(FakeWebSocket.instances.length).toBe(1);
    target.fire('pageshow');
    expect(FakeWebSocket.instances.length).toBe(2);
  });

  it('close is permanent and removes its listeners', () => {
    const s = make();
    const ws = FakeWebSocket.last();
    ws.open();
    s.close();
    expect(ws.closeCode).toBe(1000);
    expect(target.count('pagehide')).toBe(0);
    ws.drop();
    clock.advance(60000);
    expect(FakeWebSocket.instances.length).toBe(1);
    expect(clock.pendingCount).toBe(0);
    s.cut(10);
    clock.advance(100);
    expect(FakeWebSocket.instances.length).toBe(1);
  });
});
