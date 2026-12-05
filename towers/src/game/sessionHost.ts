// Creates and holds the one Session (online through the hub, or local: bot / hot seat) and feeds the UI store.
import { errorText } from '../content/uk.ts';
import { vibrate } from '../platform';
import type { LocalSession } from '../session/localSession.ts';
import type { Session, Snapshot } from '../shared/session.ts';
import type { BotLevel, GameState, Intent, Seat } from '../shared/types.ts';
import { clearSavedLocal, clearSavedSession, cleanName, loadName } from '../state/profile.ts';
import { IDLE_SNAPSHOT, useApp } from '../state/store.ts';
import { confirm } from './composer.ts';

type DebugSession = Session & { debugCut?(ms: number): void; load?(state: GameState): void };

/**
 * Extension point: called with every pair of consecutive snapshots after the store has been updated.
 * Toasts from `view.last` (PLAN 9.3, `src/game/lastTurn.ts`, WS3) plug in here.
 */
export type SnapshotHook = (prev: Snapshot, next: Snapshot) => void;
export const snapshotHooks: SnapshotHook[] = [];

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

/** It just became my turn in a game that was running (not the first view, not a rematch deal). */
function becameMyTurn(prev: Snapshot, next: Snapshot): boolean {
  const a = prev.view;
  const b = next.view;
  return !!a && !!b && a.game === b.game && a.phase !== 'done' && b.phase !== 'done' && !a.yourTurn && b.yourTurn;
}

/** Puts a session behind the store. */
export function attach(s: DebugSession, k: 'online' | 'local'): void {
  detach();
  session = s;
  kind = k;
  lastToastError = null;
  let prev = s.get();
  useApp.getState().setSnap(prev);
  off = s.subscribe((next) => {
    const ui = useApp.getState();
    if (next.mode !== 'hotseat' && becameMyTurn(prev, next)) vibrate(30);
    if (next.lastError && next.lastError !== lastToastError && next.status !== 'idle') {
      ui.pushToast(errorText(next.lastError), 'error');
      ui.resetComposer();                     // a rejected turn: clear the steps and unlock «Готово»
    }
    lastToastError = next.lastError;
    if (k === 'online' && next.status === 'idle' && (next.lastError === 'no_room' || next.lastError === 'bad_token')) clearSavedSession();
    if (prev.view && !next.view) ui.reset();
    if (next.view?.phase === 'done' && prev.view?.phase !== 'done' && next.view.result?.reason === 'climb') vibrate([40, 60, 40]);
    useApp.getState().setSnap(next);
    for (const hook of snapshotHooks) {
      try { hook(prev, next); } catch { /* a hook must not break the session */ }
    }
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

/** A local game is starting: the hub must not be opened over it. */
export function setHoldOnline(on: boolean): void { holdOnline = on; }

/** The online session, loaded on demand. Resolves to null if it cannot be made. */
export function openOnline(): Promise<DebugSession | null> {
  if (holdOnline) return Promise.resolve(session);
  if (session && kind === 'online') return Promise.resolve(session);
  if (opening) return opening;
  opening = (async () => {
    try {
      const [{ createOnlineSession }, { wsUrlFor }] = await Promise.all([import('../session/onlineSession.ts'), import('../session/socket.ts')]);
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

export interface LocalStart { level?: BotLevel; seed?: number; powers?: boolean; first?: Seat; botDelay?: number; resume?: boolean }

/** A game that runs in this tab: against a bot, or two people on one phone. `?seed=` and `?botdelay=` override the defaults. */
export async function startLocal(mode: 'bot' | 'hotseat', o: LocalStart = {}, name?: string): Promise<DebugSession> {
  const { createLocalSession } = await import('../session/localSession.ts');
  const p = urlParams();
  const seedParam = p.get('seed');
  const delayParam = p.get('botdelay');
  holdOnline = true;
  useApp.getState().reset();
  const s = createLocalSession({
    mode, level: o.level, resume: o.resume, first: o.first,
    seed: o.seed ?? (seedParam !== null && /^\d+$/.test(seedParam) ? Number(seedParam) : undefined),
    botDelay: o.botDelay ?? (delayParam !== null && /^\d+$/.test(delayParam) ? Number(delayParam) : undefined),
    storage: storage(),
  });
  attach(s, 'local');
  s.create(cleanName(name ?? loadName()), o.powers ?? false);
  return s;
}

export function send(intent: Intent): void { session?.send(intent); }
export function setSeat(seat: Seat): void { session?.setSeat?.(seat); }
export function loadLocalState(state: GameState): boolean {
  const s = session as LocalSession | null;
  if (kind !== 'local' || !s?.load) return false;
  s.load(state);
  return true;
}

/** «Готово»: sends what the composer holds and locks it until the next view (or a rejection) arrives. */
export function confirmTurn(): boolean {
  const ui = useApp.getState();
  const v = ui.snap.view;
  if (!ui.composer || !v || ui.locked) return false;
  const intent = confirm(ui.composer, v);
  if (!intent) return false;
  vibrate(8);
  ui.setLocked(true);
  session?.send(intent);
  return true;
}

export function leaveGame(): void {
  const wasLocal = kind === 'local';
  session?.leave();
  if (!wasLocal) clearSavedSession();
  useApp.getState().reset();
  if (wasLocal) { detach(); useApp.getState().setSnap(IDLE_SNAPSHOT); holdOnline = false; void openOnline(); }
}

/** After a finished local game: forget the save. */
export function forgetLocal(): void { clearSavedLocal(); }
