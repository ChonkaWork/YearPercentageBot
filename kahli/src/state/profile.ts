// Player name, the stove choice, hints, the saved online seat and the saved local game (localStorage; every access is guarded).
import { NAME_MAX, STORAGE } from '../shared/constants';
import { UK } from '../content/uk';
import type { BotLevel } from '../shared/types';

function ls(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

export function loadName(): string {
  try {
    const v = ls()?.getItem(STORAGE.name);
    if (v && v.trim()) return v.slice(0, NAME_MAX);
  } catch { /* storage unavailable */ }
  return UK.defaultName;
}

export function saveName(name: string): void {
  try { ls()?.setItem(STORAGE.name, name.slice(0, NAME_MAX)); } catch { /* storage unavailable */ }
}

export function cleanName(raw: string): string {
  const n = raw.trim().slice(0, NAME_MAX);
  return n || UK.defaultName;
}

/** The stove chosen on the Title (`kahli.free`), painted by default. */
export function loadFree(): boolean {
  try { return ls()?.getItem(STORAGE.free) === '1'; } catch { return false; }
}

export function saveFree(free: boolean): void {
  try { ls()?.setItem(STORAGE.free, free ? '1' : '0'); } catch { /* storage unavailable */ }
}

export function hasSavedSession(): boolean {
  try {
    const raw = ls()?.getItem(STORAGE.session);
    if (!raw) return false;
    const v: unknown = JSON.parse(raw);
    const d = (v && typeof v === 'object' && 'data' in v ? (v as { data: unknown }).data : v) as { code?: unknown; token?: unknown } | null;
    return !!d && typeof d.code === 'string' && typeof d.token === 'string' && !!d.code && !!d.token;
  } catch { return false; }
}

export function clearSavedSession(): void {
  try { ls()?.removeItem(STORAGE.session); } catch { /* storage unavailable */ }
}

export interface SavedLocal { mode: 'bot' | 'hotseat'; level: BotLevel | null; free: boolean }

/** The local game the Title can resume (`kahli.local`), if its game is still going. */
export function savedLocal(): SavedLocal | null {
  try {
    const raw = ls()?.getItem(STORAGE.local);
    if (!raw) return null;
    const v = JSON.parse(raw) as { v?: number; mode?: string; level?: string | null; state?: { phase?: string; free?: boolean } } | null;
    if (!v || v.v !== 1 || (v.mode !== 'bot' && v.mode !== 'hotseat')) return null;
    if (v.state?.phase !== 'draft' && v.state?.phase !== 'wall') return null;
    return { mode: v.mode, level: v.level === 'greedy' || v.level === 'strong' ? v.level : null, free: v.state.free === true };
  } catch { return null; }
}

export function clearSavedLocal(): void {
  try { ls()?.removeItem(STORAGE.local); } catch { /* storage unavailable */ }
}

export function howToSeen(): boolean {
  try { return ls()?.getItem(STORAGE.seenHowTo) === '1'; } catch { return true; }
}

export function markHowToSeen(): void {
  try { ls()?.setItem(STORAGE.seenHowTo, '1'); } catch { /* storage unavailable */ }
}
