import { beforeEach, describe, expect, it } from 'vitest';
import type { Snapshot } from '../shared/session';
import { FakeClock, FakeStorage, FakeTarget, FakeWebSocket, sampleGameView, sampleRoom } from './fakeSocket';
import { createOnlineSession, LINK_DEBOUNCE_MS, SEAT_KEY, type OnlineSession } from './onlineSession';

let clock: FakeClock;
let storage: FakeStorage;
let target: FakeTarget;

function make(extra: { seatKey?: string; name?: string } = {}): OnlineSession {
  return createOnlineSession({
    url: 'ws://hub/ws', name: 'Аня', storage, WebSocket: FakeWebSocket, timers: clock.timers, now: clock.now,
    random: () => 0, target, ...extra,
  });
}

/** Opens the first socket and plays the hub's greeting. */
function connect(): FakeWebSocket {
  const ws = FakeWebSocket.last();
  ws.open();
  ws.recv({ t: 'welcome', app: 'office-hub', v: 1 });
  ws.recv({ t: 'rooms', open: [] });
  return ws;
}

function seatInto(ws: FakeWebSocket, seat: 0 | 1 = 0): void {
  ws.recv({ t: 'seated', code: 'ABCD', seat, token: 'aabbccddeeff001122334455' });
  ws.recv({ t: 'state', room: sampleRoom({ game: sampleGameView(seat) }) });
}

const storedSeat = (): unknown => {
  const raw = storage.getItem(SEAT_KEY);
  return raw ? (JSON.parse(raw) as { data: unknown }).data : null;
};

beforeEach(() => {
  FakeWebSocket.reset();
  clock = new FakeClock();
  storage = new FakeStorage();
  target = new FakeTarget();
});

describe('snapshot', () => {
  it('starts connecting, offline, then idle once the link is open', () => {
    const s = make();
    expect(s.get()).toEqual({
      status: 'connecting', link: 'offline', code: null, seat: 0, names: [null, null], connected: [false, false],
      rooms: [], view: null, lastError: null,
    });
    const ws = FakeWebSocket.last();
    ws.open();
    expect(s.get()).toMatchObject({ status: 'idle', link: 'online' });
    expect(ws.frames()[0]).toEqual({ t: 'hello', v: 1 });
    ws.recv({ t: 'rooms', open: [{ code: '1111', name: 'Богдан' }, { bad: true }] });
    expect(s.get().rooms).toEqual([{ code: '1111', name: 'Богдан' }]);
  });

  it('create: connecting, then lobby, then game', () => {
    const s = make();
    const seen: Snapshot[] = [];
    s.subscribe((x) => seen.push(x));
    const ws = connect();
    s.create('Аня');
    expect(ws.frames().at(-1)).toEqual({ t: 'create', name: 'Аня' });
    expect(s.get().status).toBe('connecting');
    ws.recv({ t: 'seated', code: 'ABCD', seat: 0, token: 'tok' });
    ws.recv({ t: 'state', room: sampleRoom({ game: null, seats: [{ name: 'Аня', connected: true }, null] }) });
    expect(s.get()).toMatchObject({ status: 'lobby', code: 'ABCD', seat: 0, names: ['Аня', null], connected: [true, false], view: null, rooms: [] });
    expect(storedSeat()).toEqual({ code: 'ABCD', token: 'tok' });
    const room = sampleRoom();
    ws.recv({ t: 'state', room });
    expect(s.get()).toMatchObject({ status: 'game', names: ['Аня', 'Богдан'], connected: [true, true] });
    expect(s.get().view).toEqual(room.game);
    expect(seen.length).toBeGreaterThan(3);
  });

  it('create and join fall back to the default name; join upper-cases and trims the code', () => {
    const s = make();
    const ws = connect();
    s.create('');
    expect(ws.frames().at(-1)).toEqual({ t: 'create', name: 'Аня' });
    ws.recv({ t: 'rejected', error: 'limit_reached' });
    s.join(' 1111 ', 'Богдан');
    expect(ws.frames().at(-1)).toEqual({ t: 'join', code: '1111', name: 'Богдан' });
    s.join(' abcd ', '');
    expect(ws.frames().at(-1)).toEqual({ t: 'join', code: 'ABCD', name: 'Аня' });
    ws.recv({ t: 'rejected', error: 'no_room' });
    expect(s.get()).toMatchObject({ status: 'idle', lastError: 'no_room' });
    ws.recv({ t: 'rejected', error: 'room_full' });
    expect(s.get().lastError).toBe('room_full');
  });

  it('queues a create issued before the link is open', () => {
    const s = make();
    s.create('Аня');
    const ws = FakeWebSocket.last();
    ws.open();
    expect(ws.types()).toEqual(['hello', 'create']);
  });

  it('sends intents as frames and shows the seat of a joiner', () => {
    const s = make();
    const ws = connect();
    s.join('abcd', 'Б');
    seatInto(ws, 1);
    expect(s.get().seat).toBe(1);
    s.send({ t: 'ready', on: true });
    s.send({ t: 'freeze', on: true });
    expect(ws.frames().slice(-2)).toEqual([
      { t: 'intent', intent: { t: 'ready', on: true } },
      { t: 'intent', intent: { t: 'freeze', on: true } },
    ]);
  });

  it('shows rejected intents as lastError, clears it on the next action and on the next state', () => {
    const s = make();
    const ws = connect();
    s.create('Аня');
    seatInto(ws);
    s.send({ t: 'ready', on: true });
    ws.recv({ t: 'rejected', error: 'bad_phase' });
    expect(s.get().lastError).toBe('bad_phase');
    const seen: (string | null)[] = [];
    s.subscribe((x) => seen.push(x.lastError));
    s.send({ t: 'ready', on: true });
    ws.recv({ t: 'rejected', error: 'bad_phase' });
    expect(seen).toEqual([null, 'bad_phase']);
    ws.recv({ t: 'state', room: sampleRoom() });
    expect(s.get().lastError).toBeNull();
    expect(s.get().status).toBe('game');
  });

  it('ignores invalid state frames', () => {
    const s = make();
    const ws = connect();
    s.create('Аня');
    seatInto(ws);
    const before = s.get();
    ws.recv({ t: 'state', room: { code: 'ABCD' } });
    ws.recv({ t: 'state', room: sampleRoom({ game: { v: 2 } as never }) });
    ws.recv({ t: 'state' });
    ws.recv({ t: 'seated', code: 1 });
    expect(s.get()).toBe(before);
  });

  it('no optimistic update: sending changes nothing until a state arrives', () => {
    const s = make();
    const ws = connect();
    s.create('Аня');
    seatInto(ws);
    const before = s.get();
    s.send({ t: 'ready', on: true });
    expect(s.get()).toBe(before);
  });

  it('leave sends leave, forgets the seat and goes idle', () => {
    const s = make();
    const ws = connect();
    s.create('Аня');
    seatInto(ws);
    expect(storedSeat()).not.toBeNull();
    s.leave();
    expect(ws.frames().at(-1)).toEqual({ t: 'leave' });
    expect(storage.getItem(SEAT_KEY)).toBeNull();
    expect(s.get()).toMatchObject({ status: 'idle', code: null, view: null, seat: 0 });
  });

  it('honours seatKey and reads a bare stored record', () => {
    storage.setItem('office.session.t1', JSON.stringify({ code: 'QQQQ', token: 'abc' }));
    const s = make({ seatKey: 'office.session.t1' });
    const ws = FakeWebSocket.last();
    ws.open();
    expect(ws.frames()[1]).toEqual({ t: 'rejoin', code: 'QQQQ', token: 'abc' });
    ws.recv({ t: 'seated', code: 'QQQQ', seat: 1, token: 'abc' });
    expect(storage.getItem(SEAT_KEY)).toBeNull();
    expect(JSON.parse(storage.getItem('office.session.t1')!).data).toEqual({ code: 'QQQQ', token: 'abc' });
    expect(s.get().seat).toBe(1);
  });

  it('the seat key is office.session', () => {
    expect(SEAT_KEY).toBe('office.session');
  });
});

describe('reconnect and rejoin', () => {
  it('sends hello then rejoin on a fresh page with a stored seat', () => {
    storage.setItem(SEAT_KEY, JSON.stringify({ saveVersion: 1, savedAt: 1, data: { code: 'ABCD', token: 'tok' } }));
    const s = make();
    const ws = FakeWebSocket.last();
    ws.open();
    expect(ws.frames()).toEqual([{ t: 'hello', v: 1 }, { t: 'rejoin', code: 'ABCD', token: 'tok' }]);
    expect(s.get().status).toBe('connecting');
    seatInto(ws, 1);
    expect(s.get()).toMatchObject({ status: 'game', seat: 1 });
  });

  it('rejoins after a reconnect with the stored token', () => {
    const s = make();
    const ws = connect();
    s.create('Аня');
    ws.recv({ t: 'seated', code: 'ABCD', seat: 0, token: 'tok' });
    ws.recv({ t: 'state', room: sampleRoom() });
    ws.drop();
    clock.advance(250);
    const ws2 = FakeWebSocket.last();
    expect(ws2).not.toBe(ws);
    ws2.open();
    expect(ws2.frames()).toEqual([{ t: 'hello', v: 1 }, { t: 'rejoin', code: 'ABCD', token: 'tok' }]);
    ws2.recv({ t: 'seated', code: 'ABCD', seat: 0, token: 'tok' });
    ws2.recv({ t: 'state', room: sampleRoom({ rev: 9 }) });
    expect(s.get()).toMatchObject({ status: 'game', link: 'online', seat: 0 });
  });

  it('clears the stored seat and goes idle on bad_token and on no_room', () => {
    for (const error of ['bad_token', 'no_room'] as const) {
      FakeWebSocket.reset();
      storage = new FakeStorage();
      storage.setItem(SEAT_KEY, JSON.stringify({ saveVersion: 1, savedAt: 1, data: { code: 'ABCD', token: 'old' } }));
      const s = make();
      const ws = FakeWebSocket.last();
      ws.open();
      ws.recv({ t: 'rejected', error });
      expect(storage.getItem(SEAT_KEY), error).toBeNull();
      expect(s.get(), error).toMatchObject({ status: 'idle', lastError: error, code: null });
      ws.drop();
      clock.advance(250);
      FakeWebSocket.last().open();
      expect(FakeWebSocket.last().types(), error).toEqual(['hello']);
    }
  });

  it('drops a room the hub says is gone while playing', () => {
    const s = make();
    const ws = connect();
    s.create('Аня');
    seatInto(ws);
    ws.recv({ t: 'rejected', error: 'no_room' });
    expect(s.get()).toMatchObject({ status: 'idle', code: null });
    expect(storage.getItem(SEAT_KEY)).toBeNull();
  });

  it('keeps the room on screen while down and drops intents', () => {
    const s = make();
    const ws = connect();
    s.create('Аня');
    seatInto(ws);
    ws.drop();
    expect(s.get()).toMatchObject({ status: 'game', connected: [false, true] });
    s.send({ t: 'ready', on: true });
    clock.advance(250);
    const ws2 = FakeWebSocket.last();
    ws2.open();
    expect(ws2.types()).toEqual(['hello', 'rejoin']);   // nothing queued from while the link was down
    ws2.recv({ t: 'state', room: sampleRoom() });
    s.send({ t: 'ready', on: true });
    expect(ws2.types()).toEqual(['hello', 'rejoin', 'intent']);
  });
});

describe('link', () => {
  it('goes online, then reconnecting after 1.5 s of silence, and back at once', () => {
    const s = make();
    const links: string[] = [];
    s.subscribe((x) => links.push(x.link));
    const ws = connect();
    s.create('Аня');
    seatInto(ws);
    ws.drop();
    clock.advance(LINK_DEBOUNCE_MS - 100);
    expect(s.get().link).toBe('online');
    clock.advance(200);
    expect(s.get().link).toBe('reconnecting');
    FakeWebSocket.last().open();
    expect(s.get().link).toBe('online');
    expect([...new Set(links)]).toEqual(['online', 'reconnecting']);
  });

  it('a brief blip never shows reconnecting', () => {
    const s = make();
    const ws = connect();
    const links: string[] = [];
    s.subscribe((x) => links.push(x.link));
    ws.drop();
    clock.advance(250);
    FakeWebSocket.last().open();
    clock.advance(5000);
    expect(links.includes('reconnecting')).toBe(false);
    expect(s.get().link).toBe('online');
  });

  it('reads offline until the hub was reached, then reconnecting while it is unreachable', () => {
    const s = make();
    expect(s.get().link).toBe('offline');
    FakeWebSocket.last().drop();
    clock.advance(1600);
    expect(s.get()).toMatchObject({ link: 'reconnecting', status: 'connecting' });
  });

  it('the watchdog turns a silent link into reconnecting', () => {
    const s = make();
    const ws = connect();
    s.create('Аня');
    seatInto(ws);
    clock.advance(9100);
    expect(ws.closeCalls).toBe(1);
    clock.advance(LINK_DEBOUNCE_MS + 100);
    expect(s.get().link).toBe('reconnecting');
  });

  it('answers pings so the hub keeps the socket', () => {
    make();
    const ws = connect();
    ws.recv({ t: 'ping' });
    expect(ws.types().at(-1)).toBe('pong');
  });

  it('debugCut drops the link for the given time and rejoins afterwards', () => {
    const s = make();
    const ws = connect();
    s.create('Аня');
    seatInto(ws);
    s.debugCut(5000);
    expect(s.get().connected[0]).toBe(false);
    clock.advance(4900);
    expect(FakeWebSocket.instances.length).toBe(1);
    expect(s.get().link).toBe('reconnecting');
    clock.advance(200);
    const ws2 = FakeWebSocket.last();
    ws2.open();
    expect(ws2.types()).toEqual(['hello', 'rejoin']);
    ws2.recv({ t: 'state', room: sampleRoom() });
    expect(s.get()).toMatchObject({ link: 'online', status: 'game' });
  });

  it('dispose closes the socket, goes offline and stops reconnecting', () => {
    const s = make();
    const ws = connect();
    let calls = 0;
    s.subscribe(() => calls++);
    s.dispose();
    expect(ws.closeCode).toBe(1000);
    expect(s.get().link).toBe('offline');
    ws.drop();
    clock.advance(60000);
    expect(FakeWebSocket.instances.length).toBe(1);
    s.send({ t: 'ready', on: true });
    s.create('x');
    expect(calls).toBe(0);
    s.dispose();
  });

  it('survives a throwing subscriber and unsubscribes', () => {
    const s = make();
    let n = 0;
    s.subscribe(() => {
      throw new Error('boom');
    });
    const off = s.subscribe(() => n++);
    FakeWebSocket.last().open();
    expect(n).toBeGreaterThan(0);
    const before = n;
    off();
    FakeWebSocket.last().recv({ t: 'rooms', open: [] });
    expect(n).toBe(before);
  });
});

describe('rev (PLAN 7.2)', () => {
  it('ignores a frame older than the last applied one, and starts again after a reconnect (a restarted hub counts from 0)', () => {
    const s = make();
    const ws = connect();
    ws.recv({ t: 'seated', code: 'ABCD', seat: 0, token: 'aabbccddeeff001122334455' });
    ws.recv({ t: 'state', room: sampleRoom({ rev: 9, game: sampleGameView(0) }) });
    const newer = { ...sampleGameView(0), round: 3 };
    ws.recv({ t: 'state', room: sampleRoom({ rev: 12, game: newer }) });
    expect(s.get().view!.round).toBe(3);
    ws.recv({ t: 'state', room: sampleRoom({ rev: 10, game: sampleGameView(0) }) });
    expect(s.get().view!.round).toBe(3);
    ws.drop();
    clock.advance(60000);
    const ws2 = FakeWebSocket.last();
    ws2.open();
    ws2.recv({ t: 'state', room: sampleRoom({ rev: 1, game: { ...sampleGameView(0), round: 4 } }) });
    expect(s.get().view!.round).toBe(4);
  });

  it('drops a frame whose game view is malformed', () => {
    const s = make();
    const ws = connect();
    seatInto(ws);
    const bad = { ...sampleGameView(0), me: null } as unknown;
    ws.recv({ t: 'state', room: sampleRoom({ rev: 50, game: bad as never }) });
    expect(s.get().view!.me).not.toBeNull();
  });
});
