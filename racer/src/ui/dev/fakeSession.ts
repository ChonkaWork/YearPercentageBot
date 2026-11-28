// DEV FIXTURE. A CoopSession whose view() can be set to any state. Never imported by production code.
import type { CoopSession, SessionView } from '../../net/session';

export interface FakeSession extends CoopSession {
  setView(v: SessionView): void;
  calls: string[];
}

export const idleView = (over: Partial<SessionView> = {}): SessionView => ({
  status: 'idle',
  transport: 'lan',
  connected: true,
  openGames: [],
  error: null,
  room: null,
  ...over,
});

export function roomView(over: Partial<NonNullable<SessionView['room']>> = {}, top: Partial<SessionView> = {}): SessionView {
  return idleView({
    status: 'in-room',
    room: {
      code: 'k7mq',
      role: 'host',
      phase: 'lobby',
      raceId: 0,
      trackIndex: 3,
      meReady: false,
      canStart: true,
      partner: { nick: 'Orla', paint: 4, carIndex: 1, ready: true, progMask: 0b111111, suggest: 7, link: 'ok' },
      duel: [7, 5],
      notice: null,
      ...over,
    },
    ...top,
  });
}

export function createFakeSession(initial: SessionView): FakeSession {
  let view = initial;
  const subs = new Set<() => void>();
  const calls: string[] = [];
  const noop = (): void => {};
  const set = (v: SessionView): void => {
    view = v;
    subs.forEach((cb) => cb());
  };
  const patchRoom = (p: Partial<NonNullable<SessionView['room']>>): void => {
    if (view.room) set({ ...view, room: { ...view.room, ...p } });
  };
  return {
    calls,
    setView: set,
    view: () => view,
    subscribe: (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    setIdentity: noop,
    create: () => {
      calls.push('create');
      set(roomView({ partner: null, canStart: true, role: 'host', trackIndex: 0 }));
      return Promise.resolve();
    },
    join: (code) => {
      calls.push(`join:${code}`);
      set(roomView({ role: 'guest', code, canStart: false }));
      return Promise.resolve();
    },
    leave: () => {
      calls.push('leave');
      set(idleView());
    },
    setReady: (r) => {
      calls.push(`ready:${r}`);
      patchRoom({ meReady: r });
    },
    suggestTrack: (i) => calls.push(`suggest:${i}`),
    selectTrack: (i) => {
      calls.push(`select:${i}`);
      patchRoom({ trackIndex: i });
    },
    start: () => calls.push('start'),
    continueToLobby: () => calls.push('continue'),
    onRaceStart: () => noop,
    raceLoaded: noop,
    preTick: noop,
    postTick: noop,
    onSplit: () => noop,
    onResults: () => noop,
    update: noop,
    sendReaction: (k) => {
      calls.push(`react:${k}`);
      return true;
    },
    onReaction: () => noop,
    dispose: noop,
  };
}
