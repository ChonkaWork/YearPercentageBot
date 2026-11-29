// Creates and holds the one Session (online through the hub, or solo against a bot) and feeds the UI store.
import type { BotLevel } from '../ai/bots';
import { STORAGE } from '../shared/constants';
import type { Session, Snapshot } from '../shared/session';
import type { Intent } from '../shared/types';
import { errorText } from '../content/uk';
import { clearSavedLocal, clearSavedSession, loadName } from '../state/profile';
import { IDLE_SNAPSHOT, useApp } from '../state/store';
import { diffToasts } from './diff';

type DebugSession = Session;
type Kind = 'online' | 'local' | 'fixture';

let session: DebugSession | null = null;
let kind: Kind | null = null;
let off: (() => void) | null = null;
let holdOnline = false;
let opening: Promise<DebugSession | null> | null = null;
let lastToastError: string | null = null;

export function urlParams(): URLSearchParams {
  try { return new URLSearchParams(typeof location !== 'undefined' ? location.search : ''); } catch { return new URLSearchParams(); }
}
export const currentSession = (): DebugSession | null => session;
export const sessionKind = (): Kind | null => kind;
export const latestSnapshot = (): Snapshot => session?.get() ?? useApp.getState().snap;

interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
function storage(): Store {
  try { if (typeof localStorage !== 'undefined') { localStorage.getItem('x'); return localStorage; } } catch { /* blocked */ }
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); } };
}

/** Puts any session behind the store and the toasts. Fixtures use it too. */
export function attach(s: DebugSession, k: Kind): void {
  detach();
  session = s;
  kind = k;
  lastToastError = null;
  let prev = s.get();
  useApp.getState().setSnap(prev);
  off = s.subscribe((next) => {
    const ui = useApp.getState();
    for (const text of diffToasts(prev.view, next.view, next.names[next.seat === 0 ? 1 : 0] ?? '')) ui.pushToast(text);
    if (next.lastError && next.lastError !== lastToastError && next.status !== 'idle') ui.pushToast(errorText(next.lastError), 'error');
    lastToastError = next.lastError;
    if (k === 'online' && next.status === 'idle' && (next.lastError === 'no_room' || next.lastError === 'bad_token')) clearSavedSession();
    if (prev.view && !next.view) ui.reset();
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

/** A fixture or a solo start is under way: the hub must not be opened over it. */
export function setHoldOnline(on: boolean): void { holdOnline = on; }

/** The online session, loaded on demand. Resolves to null if it cannot be made. */
export function openOnline(): Promise<DebugSession | null> {
  if (holdOnline) return Promise.resolve(session);
  if (session && (kind === 'online' || kind === 'fixture')) return Promise.resolve(session);
  if (opening) return opening;
  opening = (async () => {
    try {
      const [{ createOnlineSession }, { wsUrlFor }] = await Promise.all([import('../session/onlineSession'), import('../session/socket')]);
      const s = createOnlineSession({ url: wsUrlFor(location), name: loadName(), storage: storage(), seatKey: STORAGE.session });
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

export interface SoloStart { seed?: number; readyMs?: number }

/** A game that runs in this tab: seat 0 is the human, seat 1 the bot. Resumes the saved game if there is one. */
export async function startSolo(level: BotLevel, name: string, o: SoloStart = {}): Promise<DebugSession> {
  const { createLocalSession } = await import('../session/localSession');
  const p = urlParams();
  const num = (k: string): number | undefined => { const v = p.get(k); return v !== null && /^\d+$/.test(v) ? Number(v) : undefined; };
  holdOnline = false;
  const s = createLocalSession({ level, seed: o.seed ?? num('seed'), readyMs: o.readyMs ?? num('readyms'), storage: storage() });
  attach(s, 'local');
  s.create(name);
  return s;
}

export function send(intent: Intent): void { session?.send(intent); }

export function leaveGame(): void {
  const wasLocal = kind === 'local';
  session?.leave();
  if (wasLocal) clearSavedLocal(); else clearSavedSession();
  useApp.getState().reset();
  if (wasLocal || kind === 'fixture') { detach(); useApp.getState().setSnap(IDLE_SNAPSHOT); holdOnline = false; void openOnline(); }
}

export const partnerSeat = (snap: Snapshot): 0 | 1 => (snap.seat === 0 ? 1 : 0);
export const partnerName = (snap: Snapshot): string => snap.names[partnerSeat(snap)] ?? '';
