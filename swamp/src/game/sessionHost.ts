// Creates and holds the one Session (online through the hub, or local: bot / one phone) and feeds the UI store.
import { fmt, errorText, UK } from '../content/uk';
import { STORAGE } from '../shared/constants';
import type { Session, Snapshot } from '../shared/session';
import type { BotKind, Intent, Seat } from '../shared/types';
import { clearSavedLocal, clearSavedSession, cleanName, loadName } from '../state/profile';
import { IDLE_SNAPSHOT, useApp } from '../state/store';
import { diffToasts } from './diff';

type DebugSession = Session & { debugCut?(ms: number): void };

let session: DebugSession | null = null;
let kind: 'online' | 'local' | 'fixture' | null = null;
let off: (() => void) | null = null;
let holdOnline = false;
let opening: Promise<DebugSession | null> | null = null;
let lastToastError: string | null = null;

export function urlParams(): URLSearchParams {
  try { return new URLSearchParams(typeof location !== 'undefined' ? location.search : ''); } catch { return new URLSearchParams(); }
}

export function currentSession(): DebugSession | null { return session; }
export function sessionKind(): 'online' | 'local' | 'fixture' | null { return kind; }
export function latestSnapshot(): Snapshot { return session?.get() ?? useApp.getState().snap; }

const memStore = (): { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void } => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: (k) => { m.delete(k); } };
};
function storage(): { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void } {
  try { if (typeof localStorage !== 'undefined') { localStorage.getItem('x'); return localStorage; } } catch { /* blocked */ }
  return memStore();
}

/** Puts any session behind the store and the toasts. Fixtures use it too. */
export function attach(s: DebugSession, k: 'online' | 'local' | 'fixture'): void {
  detach();
  session = s;
  kind = k;
  lastToastError = null;
  let prev = s.get();
  useApp.getState().setSnap(prev);
  off = s.subscribe((next) => {
    const ui = useApp.getState();
    for (const text of diffToasts(prev.view, next.view, next.names, next.mode === 'hotseat')) ui.pushToast(text);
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

/** The online session, loaded on demand. Resolves to null if it cannot be made. */
/** A fixture or a ?bot / ?hotseat start is under way: the hub must not be opened over it. */
export function setHoldOnline(on: boolean): void { holdOnline = on; }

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

export interface LocalStart { bot?: BotKind; seed?: number; botDelayMs?: number }

/** A game that runs in this tab: against a bot, or two people on one phone. */
export async function startLocal(mode: 'bot' | 'hotseat', o: LocalStart = {}, name?: string): Promise<DebugSession> {
  const { createLocalSession } = await import('../session/localSession');
  const p = urlParams();
  const seedParam = p.get('seed');
  const delayParam = p.get('botdelay');
  holdOnline = false;
  const s = createLocalSession({
    mode, bot: o.bot,
    seed: o.seed ?? (seedParam !== null && /^\d+$/.test(seedParam) ? Number(seedParam) : undefined),
    botDelayMs: o.botDelayMs ?? (delayParam !== null && /^\d+$/.test(delayParam) ? Number(delayParam) : undefined),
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
  if (wasLocal) clearSavedLocal(); else clearSavedSession();
  useApp.getState().reset();
  if (wasLocal) { detach(); useApp.getState().setSnap(IDLE_SNAPSHOT); void openOnline(); }
}

export function partnerSeat(snap: Snapshot): Seat { return snap.seat === 0 ? 1 : 0; }
export function partnerName(snap: Snapshot): string { return snap.names[partnerSeat(snap)] ?? ''; }
export function partnerAwayText(snap: Snapshot): string { return fmt(UK.partnerAway, { name: partnerName(snap) }); }
