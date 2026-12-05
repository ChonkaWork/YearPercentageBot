// Owns the current Session, the completion director and the train runtime, and connects them to the client store.
// The UI talks to this module and to the `Session` interface only; it does not know which session it has.
import { clearHost2, handleSnapshot2, startSolo2 as startSoloNight } from '../game2/host2';

// night shell bits for the v1 screens (`ui` reaches `game2` only through `game`)
export { activeRuleset, hasResumable2 } from '../game2/host2';
export { ExpansionsSwitch, HintsRow, nightName, roomBadgeText, RulesSwitch } from '../game2/shellBits';
import { createLocalSession, hasResumableSolo } from '../session/localSession';
import { createOnlineSession } from '../session/onlineSession';
import type { CreateOptions } from '../session/onlineSession';
import type { Session, Session2Snapshot, SessionSnapshot } from '../shared/session';
import type { GameState, Intent, Seat } from '../shared/types';
import { ORDER_FIRST, ORDER_SECOND } from '../shared/constants';
import { browserStorage, keyFor, parseSlot, useGame } from '../state';
import { rulesetOf } from '../state/settings';
import { vibrate, HAPTICS } from '../platform';
import { gameAudio } from './audioHost';
import { createDirector, type DirectorEvent, type Play } from './completionDirector';
import { createTrainRuntime } from './trainRuntime';
import { useUi } from './uiStore';

export type AnySession = Session & {
  setFast?(on: boolean): void; create?(name?: string, o?: CreateOptions | 'same' | 'different'): void; join?(code: string, name?: string): void; debugCut?(ms: number): void;
};

export function urlParams(): URLSearchParams {
  try { return new URLSearchParams(typeof location !== 'undefined' ? location.search : ''); } catch { return new URLSearchParams(); }
}
export const slotParam = (): string | null => parseSlot(urlParams().get('slot'));

export function reducedMotion(): boolean {
  const m = useGame.getState().settings.reducedMotion;
  if (m === 'on') return true;
  if (m === 'off') return false;
  try { return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

let session: AnySession | null = null;
let unsub: (() => void) | null = null;
let latest: SessionSnapshot | null = null;
const eventSubs = new Set<(events: DirectorEvent[], snap: SessionSnapshot) => void>();

export const director = createDirector({ reduced: reducedMotion });

export const runtime = createTrainRuntime({
  audio: gameAudio,
  finished: (id) => director.finished(id),
  reduced: reducedMotion,
  trainAfter: () => useGame.getState().settings.trainAfter,
  fast: () => useUi.getState().fast,
  orderPoints: (play: Play) => {
    const g = latest?.game;
    if (!g || play.completion.kind !== 'order') return ORDER_FIRST;
    const opp = g.players[play.seat === 0 ? 1 : 0];
    return opp.ordersDone[play.completion.order] !== undefined ? ORDER_SECOND : ORDER_FIRST;
  },
  haptic: () => { if (useGame.getState().settings.haptics) vibrate(HAPTICS.complete); },
});

let raf = 0;
let last = 0;
function loop(t: number): void {
  const dt = last ? t - last : 16;
  last = t;
  runtime.tick(dt);
  raf = requestAnimationFrame(loop);
}
export function startLoop(): void {
  if (raf || typeof requestAnimationFrame === 'undefined') return;
  last = 0;
  raf = requestAnimationFrame(loop);
}

export function onDirectorEvents(fn: (events: DirectorEvent[], snap: SessionSnapshot) => void): () => void {
  eventSubs.add(fn);
  return () => { eventSubs.delete(fn); };
}

export function currentSession(): AnySession | null { return session; }
export function latestSnapshot(): SessionSnapshot | null { return latest; }
export function mySeat(): Seat { return latest?.seat ?? 0; }

function handleSnapshot(s: SessionSnapshot): void {
  if (s.rules === 'night') {
    // a night game never reaches the v1 pipeline: v1 screens only see the lobby facts (game left out)
    latest = { ...s, game: null };
    useGame.getState().setSession(latest);
    handleSnapshot2(s as unknown as Session2Snapshot);
    return;
  }
  latest = s;
  useGame.getState().setSession(s);
  if (s.game) {
    const events = director.feed(s.game, s.seat);
    runtime.handle(events);
    if (events.length) eventSubs.forEach((f) => f(events, s));
  }
  const st = useGame.getState();
  if (s.mode === 'online' && s.status === 'lobby' && s.code && st.screen === 'title') st.nav('lobby');
  if (s.status === 'playing' && (st.screen === 'title' || st.screen === 'lobby' || st.screen === 'results')) st.nav('game');
  if (s.status === 'idle' && st.screen === 'game') st.nav('title');
}

/** Makes `s` the current session (used by `game2/host2.ts` for the night solo session). */
export function attachSession(s: AnySession): void { attach(s); }

function attach(s: AnySession): void {
  detach();
  session = s;
  director.log.length = 0;
  unsub = s.subscribe(handleSnapshot);
  handleSnapshot(s.get());
}

export function detach(): void {
  unsub?.();
  unsub = null;
  session?.dispose();
  session = null;
  latest = null;
  runtime.clear();
  useGame.getState().setSession(null);
  clearHost2();
}

export function hasResumable(): boolean {
  try {
    return hasResumableSolo(browserStorage(), slotParam());
  } catch { return false; }
}

/** True when this browser holds a seat token of an online room (a reload or a restart can rejoin it). */
export function hasSavedSeat(): boolean {
  try {
    return browserStorage().getItem(keyFor('seat', slotParam())) !== null;
  } catch { return false; }
}

export function startSolo(o: { seed?: number; bot?: 'greedy' | 'strong'; resume?: boolean } = {}): void {
  if (rulesetOf(useGame.getState().settings) === 'night') return startSoloNight(o);
  const p = urlParams();
  const seedParam = p.get('seed');
  const seed = o.seed ?? (seedParam !== null && /^\d+$/.test(seedParam) ? Number(seedParam) : Math.floor(Math.random() * 2 ** 31));
  const settings = useGame.getState().settings;
  const pairId = p.get('pair') ?? undefined;
  const storage = browserStorage();
  const s: AnySession = createLocalSession({
    seed, name: settings.name, botLevel: o.bot ?? settings.botLevel, storage, resume: o.resume, pairId,
    fast: useUi.getState().fast, slot: slotParam(), mapMode: settings.mapMode,
  });
  useUi.getState().setHubError(false);
  attach(s);
}

export function hubUrl(): string {
  const p = urlParams().get('hub');
  if (p) return p;
  const proto = typeof location !== 'undefined' && location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${typeof location !== 'undefined' ? location.host : 'localhost:5191'}/ws`;
}

/** Opens the online session (connects to the hub). Returns false when the online session is not available. */
export function openOnline(): AnySession | null {
  if (session && session.get().mode === 'online') return session;
  const settings = useGame.getState().settings;
  try {
    const s = createOnlineSession({
      url: hubUrl(), name: settings.name, storage: browserStorage(), seatKey: keyFor('seat', slotParam()),
    });
    useUi.getState().setHubError(false);
    attach(s);
    return s;
  } catch {
    useUi.getState().setHubError(true);
    return null;
  }
}

export function send(intent: Intent): void { session?.send(intent); }
export function rematch(): void { session?.rematch(); }
export function leave(): void {
  session?.leave();
  detach();
  useGame.getState().nav('title');
}

export function setFast(on: boolean): void {
  useUi.getState().setFast(on);
  session?.setFast?.(on);
}

export function gameOf(): GameState | null { return latest?.game ?? null; }
