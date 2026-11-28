// 2.9: `window.__agr`, installed only under `?debug`. Read-mostly; the writes are test conveniences.
import { TRACK_IDS } from '../shared/constants';
import { lanDebug } from '../net/lanAdapter';
import { useGame } from '../state';
import type { CarId, InputFrame, Profile, RaceOutcome, RacePhase, Settings, TrackId } from '../shared/types';

import type { Screen } from '../state';
import { runtime } from './runtime';

export const VERSION = '1.0.0';

export interface AgrCar {
  slot: number;
  kind: number;
  s: number;
  x: number;
  v: number;
  place: number;
  finished: boolean;
  name: string;
  carId: CarId;
  paint: number;
}
export interface AgrRace {
  trackId: TrackId;
  phase: RacePhase;
  tick: number;
  timeMs: number;
  lap: number;
  laps: number;
  place: number;
  s: number;
  x: number;
  v: number;
  meter: number;
  finished: boolean;
  cars: AgrCar[];
}
export interface AgrState {
  screen: Screen;
  race: AgrRace | null;
  outcome: RaceOutcome | null;
  net: {
    status: string;
    transport: string;
    role: 'host' | 'guest' | null;
    code: string | null;
    phase: string | null;
    partner: string | null;
    link: string | null;
    sentPerSec: number;
    /** lan only: the peer label and how often the socket had to reconnect */
    peer: string | null;
    reconnects: number;
    /** co-op reactions seen on this page: the latest, and how many were sent / received */
    lastReaction: { from: 'partner' | 'me'; kind: number; n: number } | null;
    reactionsSent: number;
    reactionsReceived: number;
  };
  profile: Profile;
  settings: Settings;
}
export interface AgrDebug {
  version: string;
  state(): AgrState;
  startRace(trackId: TrackId, opts?: { carId?: CarId; laps?: number; seed?: number }): void;
  autopilot(on: boolean, skill?: number): void;
  timeScale(n: number): void;
  finishNow(place?: number): void;
  grantStars(perTrack: number): void;
  unlockAll(): void;
  resetProfile(): void;
  perf(): { frames: number; avgFrameMs: number; maxFrameMs: number; steps: number; heapMB: number | null; drawCalls: number };
  net: { simulate(o: { lag?: number; jitter?: number; drop?: number }): void; cut(ms: number): void };
  /** Send a reaction through the real session (same path as the buttons). */
  react(kind: number): boolean;
  input(frame: Partial<InputFrame> | null): void;
}

function raceSnapshot(): AgrRace | null {
  const race = runtime.controller?.race ?? runtime.lastRace;
  if (!race) return null;
  const screen = useGame.getState().screen;
  if (screen !== 'race' && screen !== 'results') return null;
  const me = race.cars[race.cfg.localSlot];
  return {
    trackId: race.cfg.trackId,
    phase: race.phase,
    tick: race.tick,
    timeMs: race.timeMs,
    lap: me.lap,
    laps: race.laps,
    place: me.place,
    s: me.s,
    x: me.x,
    v: me.v,
    meter: me.meter,
    finished: me.finishMs >= 0,
    cars: race.cars.map((c) => ({
      slot: c.slot,
      kind: c.kind,
      s: c.s,
      x: c.x,
      v: c.v,
      place: c.place,
      finished: c.finishMs >= 0,
      name: c.name,
      carId: c.carId,
      paint: c.paint,
    })),
  };
}

let rate = 0;
let lastSent = -1;
let lastAt = 0;

function sampleRate(): void {
  const t = runtime.transport as { stats?: () => { sent: number } } | null;
  const now = performance.now();
  if (!t || typeof t.stats !== 'function') {
    rate = 0;
    return;
  }
  const sent = t.stats().sent;
  if (lastSent >= 0 && now > lastAt) rate = Math.round(((sent - lastSent) * 1000) / (now - lastAt));
  lastSent = sent;
  lastAt = now;
}

function grant(perTrack: number, badge: boolean): void {
  const stars = Math.max(0, Math.min(3, Math.round(perTrack)));
  const results: Profile['results'] = {};
  for (const id of TRACK_IDS) {
    results[id] = { stars, badge, bestPlace: stars === 3 ? 1 : stars === 2 ? 2 : stars === 1 ? 4 : 8, bestTimeMs: 100000, bestLapMs: 30000, coop: false };
  }
  useGame.setState((s) => ({ profile: { ...s.profile, results } }));
}

export function installDebugApi(): AgrDebug {
  const api: AgrDebug = {
    version: VERSION,
    state() {
      const st = useGame.getState();
      const view = runtime.session?.view();
      const room = view?.room ?? null;
      const ls = (runtime.transport as { stats?: () => { peer: string; reconnects: number } } | null)?.stats?.();
      return {
        screen: st.screen,
        race: raceSnapshot(),
        outcome: st.lastOutcome,
        net: {
          status: view?.status ?? 'unavailable',
          transport: view?.transport ?? 'none',
          role: room ? room.role : null,
          code: room ? room.code : null,
          phase: room ? room.phase : null,
          partner: room?.partner ? room.partner.nick : null,
          link: room?.partner ? room.partner.link : null,
          sentPerSec: rate,
          peer: ls?.peer ?? null,
          reconnects: ls?.reconnects ?? 0,
          lastReaction: runtime.reactions.last,
          reactionsSent: runtime.reactions.sent,
          reactionsReceived: runtime.reactions.received,
        },
        profile: st.profile,
        settings: st.settings,
      };
    },
    startRace(trackId, opts) {
      runtime.nextRace = opts ?? null;
      useGame.getState().requestRace(trackId, 'solo');
    },
    autopilot(on, skill = 0.9) {
      runtime.autopilot = { on, skill };
    },
    timeScale(n) {
      const v = Number.isFinite(n) ? Math.min(8, Math.max(1, n)) : 1;
      runtime.timeScale = v;
      runtime.loop?.setTimeScale(v);
    },
    finishNow(place) {
      runtime.controller?.finishNow(place);
    },
    grantStars: (n) => grant(n, false),
    unlockAll: () => grant(3, true),
    resetProfile: () => useGame.getState().resetProfile(),
    perf() {
      const s = runtime.loop?.stats() ?? { frames: 0, avgFrameMs: 0, maxFrameMs: 0, steps: 0 };
      const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      return {
        ...s,
        heapMB: mem ? mem.usedJSHeapSize / 1048576 : null,
        drawCalls: runtime.drawCalls,
      };
    },
    net: {
      simulate: (o) => lanDebug(runtime.transport)?.simulate(o),
      cut: (ms) => lanDebug(runtime.transport)?.cut(ms),
    },
    react: (kind) => runtime.session?.sendReaction(kind) ?? false,
    input(frame) {
      runtime.inputOverride = frame ? { ...frame } : null;
    },
  };
  window.setInterval(sampleRate, 1000);
  return api;
}

