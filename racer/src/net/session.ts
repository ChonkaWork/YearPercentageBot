// WS0: public session types plus the `unavailable` session. WS5 adds the real implementation
// behind createSession when a transport is present.
import type { CarId, FinalRow, RaceEntry, RaceState, TrackId } from '../shared/types';
import type { NetTransport, Unsub } from './transport';

export interface SessionIdentity {
  nick: string;
  paint: number;
  carId: CarId;
  progMask: number;
}
export type RoomPhase = 'lobby' | 'load' | 'count' | 'race' | 'results' | 'spectate';
export interface SessionView {
  status: 'unavailable' | 'idle' | 'joining' | 'in-room';
  transport: 'lan' | 'room' | 'local' | 'memory' | 'none';
  connected: boolean;
  openGames: { code: string; nick: string; paint: number; trackIndex: number }[];
  error: string | null; // last user-facing error, cleared on next action
  room: null | {
    code: string;
    role: 'host' | 'guest';
    phase: RoomPhase;
    raceId: number;
    trackIndex: number;
    meReady: boolean;
    canStart: boolean;
    partner: null | {
      nick: string;
      paint: number;
      carIndex: number;
      ready: boolean;
      progMask: number;
      suggest: number;
      link: 'ok' | 'weak' | 'lost';
    };
    duel: [me: number, partner: number];
    notice: string | null;
  };
}
export interface RaceStartInfo {
  raceId: number;
  trackId: TrackId;
  seed: number;
  entries: RaceEntry[];
  localSlot: number;
  partnerSlot: number;
  isHost: boolean;
}
export interface CoopSession {
  view(): SessionView;
  subscribe(cb: () => void): Unsub; // view() returns the same object until something changes (useSyncExternalStore friendly)
  setIdentity(me: SessionIdentity): void;
  create(): Promise<void>;
  join(code: string): Promise<void>;
  leave(): void;
  setReady(ready: boolean): void;
  suggestTrack(index: number): void;
  selectTrack(index: number): void;
  start(): void;
  continueToLobby(): void; // host only, no-ops for the guest
  // race binding, called by game/coopController
  onRaceStart(cb: (info: RaceStartInfo) => void): Unsub;
  raceLoaded(raceId: number): void; // guest: sets ack; host: marks own load
  preTick(race: RaceState, nowMs: number): void; // writes Remote cars, drives the guest countdown clock, detects split, applies remote finishes
  postTick(race: RaceState, nowMs: number): void; // publishes k (+ ai for the host) every 4th tick, fin when finished
  onSplit(cb: (reason: 'partner-lost' | 'host-lost') => void): Unsub;
  onResults(cb: (res: { rows: FinalRow[]; partner: { orbs: number; bestLapMs: number } | null }) => void): Unsub;
  update(nowMs: number): void; // call at >= 4 Hz outside races (timers: promotion, join timeouts)
  dispose(): void;
}

/** Engine and ai functions the session needs; injected so `net` never imports them. */
export interface SessionDeps {
  setRemoteCar(race: RaceState, slot: number, s: number, x: number, v: number, flags: number, meter: number): void;
  forceFinish(race: RaceState, slot: number, timeMs: number): void;
  dropCar(race: RaceState, slot: number): void;
  adoptCars(race: RaceState, slots: number[]): void;
  finalRows(race: RaceState): FinalRow[];
  buildEntries(opts: {
    trackId: TrackId;
    seed: number;
    mode: 'solo' | 'coop';
    humans: { carId: CarId; paint: number; name: string; isLocal: boolean }[];
    raceId: number;
    localIsHost: boolean;
  }): { entries: RaceEntry[]; localSlot: number; partnerSlot: number };
}

const noop = (): void => {};
const noopUnsub: Unsub = noop;

function unavailableSession(): CoopSession {
  const view: SessionView = {
    status: 'unavailable',
    transport: 'none',
    connected: false,
    openGames: [],
    error: null,
    room: null,
  };
  return {
    view: () => view,
    subscribe: () => noopUnsub,
    setIdentity: noop,
    create: () => Promise.resolve(),
    join: () => Promise.resolve(),
    leave: noop,
    setReady: noop,
    suggestTrack: noop,
    selectTrack: noop,
    start: noop,
    continueToLobby: noop,
    onRaceStart: () => noopUnsub,
    raceLoaded: noop,
    preTick: noop,
    postTick: noop,
    onSplit: () => noopUnsub,
    onResults: () => noopUnsub,
    update: noop,
    dispose: noop,
  };
}

/** WS0 stub: always the unavailable session. WS5 builds a live session when `transport` is non-null. */
export function createSession(_transport: NetTransport | null, _me: SessionIdentity, _deps?: SessionDeps): CoopSession {
  return unavailableSession();
}
