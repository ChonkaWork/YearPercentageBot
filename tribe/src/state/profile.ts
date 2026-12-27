// Player name, hints, the saved online seat and the saved local game (localStorage; every access is guarded).
import { UK, type TipId } from '../content/theme/uk';
import { NAME_MAX, STORAGE } from '../shared/constants';
import type { BotLevel } from '../shared/types';

function ls(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}
function read(key: string): string | null {
  try { return ls()?.getItem(key) ?? null; } catch { return null; }
}
function write(key: string, value: string | null): void {
  try { if (value === null) ls()?.removeItem(key); else ls()?.setItem(key, value); } catch { /* storage unavailable */ }
}

export function loadName(): string {
  const v = read(STORAGE.name);
  return v && v.trim() ? v.slice(0, NAME_MAX) : UK.defaultName;
}
export function saveName(name: string): void { write(STORAGE.name, name.slice(0, NAME_MAX)); }
export function cleanName(raw: string): string { return raw.trim().slice(0, NAME_MAX) || UK.defaultName; }

export function hasSavedSession(): boolean {
  try {
    const raw = read(STORAGE.session);
    if (!raw) return false;
    const v: unknown = JSON.parse(raw);
    const d = (v && typeof v === 'object' && 'data' in v ? (v as { data: unknown }).data : v) as { code?: unknown; token?: unknown } | null;
    return !!d && typeof d.code === 'string' && typeof d.token === 'string' && !!d.code && !!d.token;
  } catch { return false; }
}
export function clearSavedSession(): void { write(STORAGE.session, null); }

export interface SavedLocal { mode: 'bot' | 'hotseat'; level: BotLevel | null }

/** The local game the Title can resume (`tribe.local`), if its game is still going. */
export function savedLocal(): SavedLocal | null {
  try {
    const v = JSON.parse(read(STORAGE.local) ?? 'null') as { v?: number; mode?: string; level?: string | null; state?: { phase?: string } } | null;
    if (!v || v.v !== 1 || (v.mode !== 'bot' && v.mode !== 'hotseat') || v.state?.phase !== 'play') return null;
    return { mode: v.mode, level: v.level === 'greedy' || v.level === 'strong' ? v.level : null };
  } catch { return null; }
}
export function clearSavedLocal(): void { write(STORAGE.local, null); }

/** `tribe.hints`: hints off altogether, and the ones already shown (WS-B decides which there are). */
export interface HintsProfile { off: boolean; seen: TipId[] }
export function loadHints(): HintsProfile {
  try {
    const v = JSON.parse(read(STORAGE.hints) ?? 'null') as Partial<HintsProfile> | null;
    return { off: v?.off === true, seen: Array.isArray(v?.seen) ? v.seen.filter((x): x is TipId => typeof x === 'string' && x in UK.tips) : [] };
  } catch { return { off: false, seen: [] }; }
}
export function saveHints(h: HintsProfile): void { write(STORAGE.hints, JSON.stringify(h)); }

export function howToSeen(): boolean {
  try { return ls()?.getItem(STORAGE.seenHowTo) === '1'; } catch { return true; }
}
export function markHowToSeen(): void { write(STORAGE.seenHowTo, '1'); }
