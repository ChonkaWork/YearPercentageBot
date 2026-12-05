// Player name, the charm and camera preferences, the saved online seat and the saved local game (localStorage; every access is guarded).
import { UK } from '../content/uk.ts';
import { NAME_MAX, STORAGE } from '../shared/constants.ts';
import type { CameraMode } from '../scene/api.ts';
import type { BotLevel } from '../shared/types.ts';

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

/** The «З чарами» switch of the Title (`towers.charms`, '1' | '0'); off by default. */
export function loadCharms(): boolean {
  try { return ls()?.getItem(STORAGE.charms) === '1'; } catch { return false; }
}
export function saveCharms(on: boolean): void {
  try { ls()?.setItem(STORAGE.charms, on ? '1' : '0'); } catch { /* storage unavailable */ }
}

/** The last camera mode (`towers.view`). */
export function loadView(): CameraMode {
  try { return ls()?.getItem(STORAGE.view) === 'top' ? 'top' : 'orbit'; } catch { return 'orbit'; }
}
export function saveView(m: CameraMode): void {
  try { ls()?.setItem(STORAGE.view, m); } catch { /* storage unavailable */ }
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

export interface SavedLocal { mode: 'bot' | 'hotseat'; level: BotLevel | null }

/**
 * The local game the Title can offer to resume (`towers.local`), if it is still going. A light check only (no engine in the first
 * bundle): `LocalSession.create` checks the whole state again and starts a fresh game when the save does not hold up.
 */
export function savedLocal(): SavedLocal | null {
  try {
    const raw = ls()?.getItem(STORAGE.local);
    if (!raw) return null;
    const v = JSON.parse(raw) as { v?: number; mode?: string; level?: string | null; state?: { phase?: string } } | null;
    if (!v || v.v !== 1 || (v.mode !== 'bot' && v.mode !== 'hotseat')) return null;
    if (v.state?.phase !== 'pick' && v.state?.phase !== 'setup' && v.state?.phase !== 'play') return null;
    return { mode: v.mode, level: v.level === 'greedy' || v.level === 'strong' ? v.level : null };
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
