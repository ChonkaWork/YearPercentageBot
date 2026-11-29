// Creates and holds the one Session (online through the hub, or local for ?solo) and feeds the UI store.
import { fmt, errorText, UK } from '../content/uk';
import { STORAGE } from '../shared/constants';
import type { Session, Snapshot } from '../shared/session';
import type { Intent, Seat } from '../shared/types';
import { clearSavedSession, cleanName, loadName } from '../state/profile';
import { IDLE_SNAPSHOT, useApp } from '../state/store';
import { diffToasts } from './diff';

type DebugSession = Session & { debugCut?(ms: number): void };

let session: DebugSession | null = null;
let kind: 'online' | 'local' | null = null;
let off: (() => void) | null = null;
let opening: Promise<DebugSession | null> | null = null;
let lastToastError: string | null = null;

export function urlParams(): URLSearchParams {
  try { return new URLSearchParams(typeof location !== 'undefined' ? location.search : ''); } catch { return new URLSearchParams(); }
}

export function currentSession(): DebugSession | null { return session; }
export function sessionKind(): 'online' | 'local' | null { return kind; }
export function latestSnapshot(): Snapshot { return session?.get() ?? useApp.getState().snap; }

function attach(s: DebugSession, k: 'online' | 'local'): void {
  detach();
  session = s;
  kind = k;
  lastToastError = null;
  let prev = s.get();
  useApp.getState().setSnap(prev);
  off = s.subscribe((next) => {
    const ui = useApp.getState();
    for (const text of diffToasts(prev.view, next.view)) ui.pushToast(text);
    if (next.lastError && next.lastError !== lastToastError && next.status !== 'idle') ui.pushToast(errorText(next.lastError), 'error');
    lastToastError = next.lastError;
    // a rejected rejoin: forget the saved seat so the Title is shown
    if (k === 'online' && next.status === 'idle' && (next.lastError === 'no_room' || next.lastError === 'bad_token')) clearSavedSession();
    if (prev.view?.caseId !== next.view?.caseId || (prev.view && !next.view)) ui.reset();
    prev = next;
    ui.setSnap(next);
  });
}

function detach(): void {
  off?.();
  off = null;
  try { session?.dispose(); } catch { /* already gone */ }
  session = null;
  kind = null;
}

/** The online session (loaded on demand: its chunk never holds case text). Resolves to null if the hub client is unavailable. */
export function openOnline(): Promise<DebugSession | null> {
  if (session && kind === 'online') return Promise.resolve(session);
  if (opening) return opening;
  opening = (async () => {
    try {
      const [{ createOnlineSession }, { wsUrlFor }] = await Promise.all([import('../session/onlineSession'), import('../session/socket')]);
      const s = createOnlineSession({ url: wsUrlFor(location), name: loadName(), storage: localStorage, seatKey: STORAGE.session });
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

/** One-device mode: the engine runs in this tab (chunk with the case, loaded on demand). */
export async function startSolo(name?: string): Promise<DebugSession> {
  if (session && kind === 'local' && session.get().status === 'game') return session;
  const { createLocalSession } = await import('../session/localSession');
  const s = createLocalSession() as DebugSession;
  attach(s, 'local');
  s.create(cleanName(name ?? loadName()));
  return s;
}

export function send(intent: Intent): void { session?.send(intent); }
export function setSeat(seat: Seat): void { session?.setSeat?.(seat); }

export function leaveGame(): void {
  const wasLocal = kind === 'local';
  session?.leave();
  clearSavedSession();
  useApp.getState().reset();
  if (wasLocal) { detach(); useApp.getState().setSnap(IDLE_SNAPSHOT); void openOnline(); }
}

export function partnerName(snap: Snapshot): string {
  return snap.names[snap.seat === 0 ? 1 : 0] ?? '';
}

export function partnerAwayText(snap: Snapshot): string {
  return fmt(UK.partnerAway, { name: partnerName(snap) });
}
