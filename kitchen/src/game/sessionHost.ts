// Creates and holds the one Session (online through the hub, or local: bot / one phone) and feeds the UI store and the player.
import { errorText } from '../content/uk';
import type { Session, Snapshot } from '../shared/session';
import type { BotLevel, Intent, Seat } from '../shared/types';
import { clearSavedLocal, clearSavedSession, cleanName, loadName } from '../state/profile';
import { IDLE_SNAPSHOT, useApp } from '../state/store';
import { feed, resetPlayer } from './player';

type DebugSession = Session & { debugCut?(ms: number): void };

let session: DebugSession | null = null;
let kind: 'online' | 'local' | null = null;
let off: (() => void) | null = null;
let holdOnline = false;
let opening: Promise<DebugSession | null> | null = null;
let lastToastError: string | null = null;
let lockTimer: ReturnType<typeof setTimeout> | null = null;

export function urlParams(): URLSearchParams {
  try { return new URLSearchParams(typeof location !== 'undefined' ? location.search : ''); } catch { return new URLSearchParams(); }
}

export function currentSession(): DebugSession | null { return session; }
export function latestSnapshot(): Snapshot { return session?.get() ?? useApp.getState().snap; }

type Store = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };
const memStore = (): Store => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); } };
};
function storage(): Store {
  try { if (typeof localStorage !== 'undefined') { localStorage.getItem('x'); return localStorage; } } catch { /* blocked */ }
  return memStore();
}

function unlock(): void {
  if (lockTimer) { clearTimeout(lockTimer); lockTimer = null; }
  if (useApp.getState().locked) useApp.setState({ locked: false });
}

/** Puts a session behind the store and the player. */
export function attach(s: DebugSession, k: 'online' | 'local'): void {
  detach();
  session = s;
  kind = k;
  lastToastError = null;
  const first = s.get();
  useApp.getState().setSnap(first);
  feed(first);
  off = s.subscribe((next) => {
    const ui = useApp.getState();
    unlock();
    if (next.lastError && next.lastError !== lastToastError && next.status !== 'idle') ui.pushToast(errorText(next.lastError), 'error');
    lastToastError = next.lastError;
    if (k === 'online' && next.status === 'idle' && (next.lastError === 'no_room' || next.lastError === 'bad_token')) clearSavedSession();
    const hadView = !!ui.snap.view;
    useApp.setState({ snap: next, passArmed: next.view?.yourTurn ? ui.passArmed : false });
    if (hadView && !next.view) ui.reset();
    feed(next);
  });
}

function detach(): void {
  off?.();
  off = null;
  try { session?.dispose(); } catch { /* already gone */ }
  session = null;
  kind = null;
  resetPlayer();
}

/** The online session, loaded on demand. Resolves to null if it cannot be made. */
export function openOnline(): Promise<DebugSession | null> {
  if (holdOnline) return Promise.resolve(session);
  if (session && kind === 'online') return Promise.resolve(session);
  if (opening) return opening;
  opening = (async () => {
    try {
      const [{ createOnlineSession }, { wsUrlFor }] = await Promise.all([import('../session/onlineSession'), import('../session/socket')]);
      const s = createOnlineSession({ url: wsUrlFor(location), name: loadName(), storage: storage(), target: window });
      if (session && kind !== 'online') { try { s.dispose(); } catch { /* ignore */ } return session; }
      attach(s, 'online');
      return s;
    } catch {
      useApp.getState().setSnap({ ...IDLE_SNAPSHOT, link: 'offline' });
      return null;
    } finally {
      opening = null;
    }
  })();
  return opening;
}

export function setHoldOnline(on: boolean): void { holdOnline = on; }

export interface LocalStart { level?: BotLevel; seed?: number; botDelay?: number; resume?: boolean }

/** A game that runs in this tab: against a bot, or two people on one phone. */
export async function startLocal(mode: 'bot' | 'hotseat', o: LocalStart = {}, name?: string): Promise<DebugSession> {
  const { createLocalSession } = await import('../session/localSession');
  const p = urlParams();
  const seedParam = p.get('seed');
  const delayParam = p.get('botdelay');
  holdOnline = true;
  useApp.getState().reset();
  const s = createLocalSession({
    mode, level: o.level, resume: o.resume,
    seed: o.seed ?? (seedParam !== null && /^\d+$/.test(seedParam) ? Number(seedParam) : undefined),
    botDelay: o.botDelay ?? (delayParam !== null && /^\d+$/.test(delayParam) ? Number(delayParam) : undefined),
    storage: storage(),
  }) as DebugSession;
  attach(s, 'local');
  s.create(cleanName(name ?? loadName()));
  return s;
}

/** Sends an intent; the buttons stay locked until the next snapshot (state or rejection). */
export function send(intent: Intent): void {
  if (!session) return;
  useApp.setState({ locked: true });
  if (lockTimer) clearTimeout(lockTimer);
  lockTimer = setTimeout(unlock, 3000);
  session.send(intent);
}
export function setSeat(seat: Seat): void { session?.setSeat?.(seat); }

export function leaveGame(): void {
  const wasLocal = kind === 'local';
  session?.leave();
  if (!wasLocal) clearSavedSession();
  useApp.getState().reset();
  if (wasLocal) { detach(); useApp.getState().setSnap(IDLE_SNAPSHOT); holdOnline = false; void openOnline(); }
}

/** A finished local game: forget the save. */
export function forgetLocal(): void { clearSavedLocal(); }
