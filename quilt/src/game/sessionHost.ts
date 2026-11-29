// Creates and holds the one Session (online through the hub, or local: bot / one phone) and feeds the UI store.
import { errorText } from '../content/uk';
import { STORAGE } from '../shared/constants';
import type { Session, Snapshot } from '../shared/session';
import type { BotLevel, Intent, Seat } from '../shared/types';
import { vibrate } from '../platform';
import { clearSavedLocal, clearSavedSession, cleanName, loadName } from '../state/profile';
import { IDLE_SNAPSHOT, useApp } from '../state/store';
import { becameMyTurn, toastsFor } from './lastAction';
import { reconcilePlacing } from './placing';

type DebugSession = Session & { debugCut?(ms: number): void };

let session: DebugSession | null = null;
let kind: 'online' | 'local' | null = null;
let off: (() => void) | null = null;
let holdOnline = false;
let opening: Promise<DebugSession | null> | null = null;
let lastToastError: string | null = null;

export function urlParams(): URLSearchParams {
  try { return new URLSearchParams(typeof location !== 'undefined' ? location.search : ''); } catch { return new URLSearchParams(); }
}

export function currentSession(): DebugSession | null { return session; }
export function sessionKind(): 'online' | 'local' | null { return kind; }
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

/** Puts a session behind the store, the toasts and the placement bookkeeping. */
export function attach(s: DebugSession, k: 'online' | 'local'): void {
  detach();
  session = s;
  kind = k;
  lastToastError = null;
  let prev = s.get();
  useApp.getState().setSnap(prev);
  off = s.subscribe((next) => {
    const ui = useApp.getState();
    for (const t of toastsFor(prev.view, next.view, next.names, next.mode === 'hotseat')) ui.pushToast(t.text, t.kind);
    if (next.mode !== 'hotseat' && becameMyTurn(prev.view, next.view)) vibrate(30);
    if (next.lastError && next.lastError !== lastToastError && next.status !== 'idle') ui.pushToast(errorText(next.lastError), 'error');
    lastToastError = next.lastError;
    if (k === 'online' && next.status === 'idle' && (next.lastError === 'no_room' || next.lastError === 'bad_token')) clearSavedSession();
    if (prev.view && !next.view) ui.reset();
    // the optimistic patch lives until the next accepted action or an error
    const sewn = ui.sewn && next.view?.last?.seq === ui.sewn.fromSeq && !next.lastError ? ui.sewn : null;
    useApp.setState({ snap: next, sewn, placing: reconcilePlacing(next.view, ui.placing), passArmed: next.view?.yourTurn ? ui.passArmed : false });
    prev = next;
  });
}

function detach(): void {
  off?.();
  off = null;
  try { session?.dispose(); } catch { /* already gone */ }
  session = null;
  kind = null;
}

interface OnlineMod { createOnlineSession(o: { url: string; name?: string; storage: Store; seatKey?: string }): DebugSession }
interface SocketMod { wsUrlFor(loc: Location): string }

// `import.meta.glob` is a dynamic import that does not break the build while the file is missing (WS1 delivers it).
const onlineLoaders = import.meta.glob('../session/onlineSession.ts');
const socketLoaders = import.meta.glob('../session/socket.ts');

/** A local game is starting: the hub must not be opened over it. */
export function setHoldOnline(on: boolean): void { holdOnline = on; }

/** The online session, loaded on demand. Resolves to null if it cannot be made. */
export function openOnline(): Promise<DebugSession | null> {
  if (holdOnline) return Promise.resolve(session);
  if (session && kind === 'online') return Promise.resolve(session);
  if (opening) return opening;
  opening = (async () => {
    try {
      const lo = Object.values(onlineLoaders)[0];
      const ls = Object.values(socketLoaders)[0];
      if (!lo || !ls) throw new Error('online session is not built yet');
      const [{ createOnlineSession }, { wsUrlFor }] = await Promise.all([lo() as Promise<OnlineMod>, ls() as Promise<SocketMod>]);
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

export function send(intent: Intent): void { session?.send(intent); }
export function setSeat(seat: Seat): void { session?.setSeat?.(seat); }

export function leaveGame(): void {
  const wasLocal = kind === 'local';
  session?.leave();
  if (!wasLocal) clearSavedSession();
  useApp.getState().reset();
  if (wasLocal) { detach(); useApp.getState().setSnap(IDLE_SNAPSHOT); holdOnline = false; void openOnline(); }
}

/** Title after a finished local game: forget the save. */
export function forgetLocal(): void { clearSavedLocal(); }
