import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Game2State } from '../shared/types2';
import { FakeClock, FakeStorage, FakeTarget, FakeWebSocket, sampleView } from './fakeSocket';
import { createOnlineSession, type OnlineSession } from './onlineSession';

// V1's serializer is not needed here: a night game is "valid" when it has the shape below.
vi.mock('../engine2/serialize', () => ({
  encodeGame2: (g: unknown) => JSON.stringify(g),
  decodeGame2: (t: string) => {
    const g = JSON.parse(t) as { v?: unknown; phase?: unknown };
    return g.v === 2 && typeof g.phase === 'string' ? g : null;
  },
}));

let clock: FakeClock;
let storage: FakeStorage;
let target: FakeTarget;

const make = (): OnlineSession => createOnlineSession({
  url: 'ws://hub/ws', name: 'Аня', storage, WebSocket: FakeWebSocket, timers: clock.timers, now: clock.now, random: () => 0, target,
});
function connect(): FakeWebSocket {
  const ws = FakeWebSocket.last();
  ws.open();
  ws.recv({ t: 'welcome', app: 'chuh-hub', v: 1 });
  ws.recv({ t: 'rooms', open: [] });
  return ws;
}
const nightGame = (phase: 'place' | 'sealed' | 'over' = 'place'): Game2State => ({ v: 2, rules: 'night', seed: 1, round: 1, phase } as unknown as Game2State);
const nightView = (phase: 'place' | 'sealed' | 'over' = 'place', extra: Record<string, unknown> = {}): unknown => ({
  ...sampleView(), game: nightGame(phase), rules: 'night', ...extra,
});

beforeEach(() => {
  FakeWebSocket.reset();
  clock = new FakeClock();
  storage = new FakeStorage();
  target = new FakeTarget();
});

describe('online session, night ruleset', () => {
  it('a night state frame yields a snapshot with rules night and a Game2State', () => {
    const s = make();
    const ws = connect();
    ws.recv({ t: 'seated', code: 'ABCD', seat: 1, token: 'tok' });
    ws.recv({ t: 'state', room: nightView() });
    const snap = s.get();
    expect(snap.rules).toBe('night');
    expect(snap.status).toBe('playing');
    expect(snap.seat).toBe(1);
    expect((snap.game as unknown as Game2State).v).toBe(2);
    ws.recv({ t: 'state', room: nightView('sealed') });
    expect(s.get().status).toBe('playing');
    ws.recv({ t: 'state', room: nightView('over') });
    expect(s.get().status).toBe('over');
  });

  it('a pax frame yields a snapshot without a rules key', () => {
    const s = make();
    const ws = connect();
    ws.recv({ t: 'seated', code: 'ABCD', seat: 0, token: 'tok' });
    ws.recv({ t: 'state', room: sampleView() });
    expect('rules' in s.get()).toBe(false);
    expect(s.get().status).toBe('playing');
  });

  it('send2 sends an intent2 frame; send still sends intent', () => {
    const s = make();
    const ws = connect();
    ws.recv({ t: 'seated', code: 'ABCD', seat: 0, token: 'tok' });
    ws.recv({ t: 'state', room: nightView() });
    s.send2({ t: 'done' });
    expect(ws.frames().at(-1)).toEqual({ t: 'intent2', intent: { t: 'done' } });
    s.send({ t: 'done' });
    expect(ws.frames().at(-1)).toEqual({ t: 'intent', intent: { t: 'done' } });
  });

  it('send2 is dropped before a room exists', () => {
    const s = make();
    const ws = connect();
    const n = ws.frames().length;
    s.send2({ t: 'done' });
    expect(ws.frames().length).toBe(n);
  });

  it('ignores a malformed night game like a malformed pax game', () => {
    const s = make();
    const ws = connect();
    ws.recv({ t: 'seated', code: 'ABCD', seat: 0, token: 'tok' });
    ws.recv({ t: 'state', room: nightView() });
    ws.recv({ t: 'state', room: { ...(nightView('sealed') as object), game: { v: 2, phase: 7 } } });
    expect(s.get().game).toMatchObject({ phase: 'place' });
    // a v1 game under a night marker is not a valid night game either
    ws.recv({ t: 'state', room: { ...sampleView(), rules: 'night' } });
    expect(s.get().game).toMatchObject({ phase: 'place', v: 2 });
  });

  it('create sends rules night, plain create stays byte-identical to v1, bare mapMode still works', () => {
    const s = make();
    const ws = connect();
    s.create('Аня', { rules: 'night', mapMode: 'same' });
    expect(ws.frames().at(-1)).toEqual({ t: 'create', name: 'Аня', rules: 'night' });
    ws.recv({ t: 'rejected', error: 'no_room' });
    s.create('Аня', 'different');
    expect(ws.frames().at(-1)).toEqual({ t: 'create', name: 'Аня', mapMode: 'different' });
    s.create('Аня', { rules: 'pax', mapMode: 'same' });
    expect(ws.frames().at(-1)).toEqual({ t: 'create', name: 'Аня', mapMode: 'same' });
    s.create();
    expect(ws.frames().at(-1)).toEqual({ t: 'create', name: 'Аня' });
  });

  it('keeps rules on open rooms of the list', () => {
    const s = make();
    const ws = connect();
    ws.recv({ t: 'rooms', open: [{ code: 'WXYZ', name: 'Б', rules: 'night' }, { code: 'ABCD', name: 'В', rules: 'bogus' }] });
    expect(s.get().openRooms).toEqual([{ code: 'WXYZ', name: 'Б', rules: 'night' }, { code: 'ABCD', name: 'В' }]);
  });
});
