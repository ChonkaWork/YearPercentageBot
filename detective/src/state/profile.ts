// Player name and the saved room seat (localStorage; every access is guarded).
import { NAME_MAX, STORAGE } from '../shared/constants';
import { UK } from '../content/uk';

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

export function hasSavedSolo(): boolean {
  try { return !!ls()?.getItem(STORAGE.solo); } catch { return false; }
}
