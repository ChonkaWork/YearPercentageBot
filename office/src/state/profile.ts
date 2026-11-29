// Player name, the saved online seat, the saved local game and the battle speed (localStorage; every access is guarded).
import { UI } from '../content/uk';
import { NAME_MAX, STORAGE } from '../shared/constants';
import type { BotLevel } from '../ai/bots';

function ls(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

export function loadName(): string {
  try {
    const v = ls()?.getItem(STORAGE.name);
    if (v && v.trim()) return v.slice(0, NAME_MAX);
  } catch { /* storage unavailable */ }
  return '';
}
export function saveName(name: string): void {
  try { ls()?.setItem(STORAGE.name, name.slice(0, NAME_MAX)); } catch { /* storage unavailable */ }
}
export function cleanName(raw: string): string {
  const n = raw.trim().slice(0, NAME_MAX);
  return n || UI.nameDefault;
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

/** The solo game the title can resume (`office.local`), if its game is still going. */
export function savedLocal(): { level: BotLevel } | null {
  try {
    const raw = ls()?.getItem(STORAGE.local);
    if (!raw) return null;
    const v = JSON.parse(raw) as { v?: number; level?: string; state?: { phase?: string } } | null;
    if (!v || v.v !== 1) return null;
    if (v.level !== 'intern' && v.level !== 'assistant' && v.level !== 'manager') return null;
    return { level: v.level };
  } catch { return null; }
}
export function clearSavedLocal(): void {
  try { ls()?.removeItem(STORAGE.local); } catch { /* storage unavailable */ }
}

export type Speed = 1 | 2 | 4;
export function loadSpeed(): Speed {
  try {
    const v = Number(ls()?.getItem(STORAGE.speed));
    if (v === 2 || v === 4) return v;
  } catch { /* storage unavailable */ }
  return 1;
}
export function saveSpeed(s: Speed): void {
  try { ls()?.setItem(STORAGE.speed, String(s)); } catch { /* storage unavailable */ }
}
