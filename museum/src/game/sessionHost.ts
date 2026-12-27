// Creates and holds the one Session (online through the hub, or local: with the partner / one phone) and feeds the store.
import { errorText } from '../content/uk.ts';
import type { LocalSession } from '../session/localSession.ts';
import type { Session, Snapshot } from '../shared/session.ts';
import type { Intent, Keeper, Level, NightNo, Seat } from '../shared/types.ts';
import { cleanName, clearSavedSession, loadName } from '../state/profile.ts';
import { IDLE_SNAPSHOT, useApp, type AppState } from '../state/store.ts';

type AnySession = Session & Partial<Pick<LocalSession, 'botWants' | 'load'>>;

/**
 * Called with every pair of consecutive snapshots BEFORE the store is updated; what it returns goes into the store in the
 * same update as the snapshot, so that no screen is ever drawn with the new view and the old ui state (the playback sets
 * `shown` and `queue` this way, and the result waits for it). Register from a module the app always imports.
 */
export type SnapshotHook = (prev: Snapshot, next: Snapshot) => Partial<AppState> | void;
export const snapshotHooks: SnapshotHook[] = [];

let session: AnySession | null = null;
let kind: 'online' | 'local' | null = null;
let off: (() => void) | null = null;
let holdOnline = false;
let opening: Promise<AnySession | null> | null = null;
let lastToastError: string | null = null;

export function urlParams(): URLSearchParams {
  try { return new URLSearchParams(typeof location !== 'undefined' ? location.search : ''); } catch { return new URLSearchParams(); }
}

export function currentSession(): AnySession | null { return session; }
export function latestSnapshot(): Snapshot { return session?.get() ?? useApp.getState().snap; }

// The partner waits while something is being shown (PLAN 8.2).
const busy = (s: AppState): boolean => s.queue.length > 0 || s.tip !== null || s.sheet !== null || s.help;
useApp.subscribe((s) => session?.hold?.(busy(s)));

type Store = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };
const memStore = (): Store => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); } };
};
function storage(): Store {
  try { if (typeof localStorage !== 'undefined') { localStorage.getItem('x'); return localStorage; } } catch { /* blocked */ }
  return memStore();
}

/** Puts a session behind the store. */
export function attach(s: AnySession, k: 'online' | 'local'): void {
  detach();
  session = s;
  kind = k;
  lastToastError = null;
  let prev = s.get();
  useApp.setState({ snap: prev });
  off = s.subscribe((next) => {
    const ui = useApp.getState();
    if (next.lastError && next.lastError !== lastToastError && next.status !== 'idle') ui.pushToast(errorText(next.lastError), 'error');
    lastToastError = next.lastError;
    if (k === 'online' && next.status === 'idle' && (next.lastError === 'no_room' || next.lastError === 'bad_token')) clearSavedSession();
    if (prev.view && !next.view) ui.reset();
    const patch: Partial<AppState> = { snap: next, botWants: s.botWants?.() ?? null };
    for (const hook of snapshotHooks) {
      try { Object.assign(patch, hook(prev, next)); } catch (err) { console.error(err); /* a hook must not break the session */ }
    }
    prev = next;
    useApp.setState(patch);
  });
  s.hold?.(busy(useApp.getState()));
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
export function openOnline(): Promise<AnySession | null> {
  if (holdOnline) return Promise.resolve(session);
  if (session && kind === 'online') return Promise.resolve(session);
  if (opening) return opening;
  opening = (async () => {
    try {
      const [{ createOnlineSession }, { wsUrlFor }] = await Promise.all([import('../session/onlineSession.ts'), import('../session/socket.ts')]);
      // a local game may have started while the module was loading
      if (holdOnline) return session;
      const s = createOnlineSession({ url: wsUrlFor(location), name: loadName(), storage: storage(), target: window });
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

export interface LocalStart { seed?: number; night?: NightNo; level?: Level; who?: [Keeper, Keeper]; open?: boolean; botDelay?: number; resume?: boolean }

const intParam = (p: URLSearchParams, key: string): number | undefined => {
  const v = p.get(key);
  return v !== null && /^\d+$/.test(v) ? Number(v) : undefined;
};

/** A game that runs in this tab. `?seed=`, `?night=` (opens all nights) and `?botdelay=` override the defaults. */
export async function startLocal(mode: 'bot' | 'hotseat', o: LocalStart = {}, name?: string): Promise<AnySession> {
  holdOnline = true;
  const { createLocalSession } = await import('../session/localSession.ts');
  const p = urlParams();
  const night = o.night ?? (intParam(p, 'night') as NightNo | undefined);
  const nightOk = night !== undefined && night >= 1 && night <= 6;
  useApp.getState().reset();
  const s = createLocalSession({
    mode, resume: o.resume, level: o.level, who: o.who,
    night: nightOk ? night : undefined, open: o.open ?? nightOk,
    seed: o.seed ?? intParam(p, 'seed'),
    botDelay: o.botDelay ?? intParam(p, 'botdelay'),
    storage: storage(),
  });
  attach(s, 'local');
  s.create(cleanName(name ?? loadName()));
  return s;
}

export function send(intent: Intent, as?: Seat): void { session?.send(intent, as); }
export function setSeat(seat: Seat): void { session?.setSeat?.(seat); }

export function leaveGame(): void {
  const wasLocal = kind === 'local';
  session?.leave();
  if (!wasLocal) clearSavedSession();
  useApp.getState().reset();
  if (wasLocal) { detach(); useApp.getState().setSnap(IDLE_SNAPSHOT); holdOnline = false; void openOnline(); }
}
