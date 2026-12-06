// Player name, the saved online seat and the saved local game (localStorage; every access is guarded).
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

/** The solo game the Title can resume (`timecase.local`), if it is still going. */
export function savedLocal(): boolean {
  try {
    const raw = ls()?.getItem(STORAGE.local);
    if (!raw) return false;
    const v = JSON.parse(raw) as { v?: number; state?: { phase?: string } } | null;
    return !!v && v.v === 1 && !!v.state && v.state.phase !== undefined && v.state.phase !== 'done';
  } catch { return false; }
}

export function clearSavedLocal(): void {
  try { ls()?.removeItem(STORAGE.local); } catch { /* storage unavailable */ }
}

/** The first-run hint over the document viewer (`timecase.docHint`, docs/PLAN.md 4.2). */
export function docHintSeen(): boolean {
  try { return ls()?.getItem(STORAGE.docHint) === '1'; } catch { return true; }
}

export function markDocHintSeen(): void {
  try { ls()?.setItem(STORAGE.docHint, '1'); } catch { /* storage unavailable */ }
}

/** The `rev` of each document when I last closed it (`timecase.seen`): a changed document gets the badge «змінилося». */
export function loadSeenRev(): Record<string, string> {
  try {
    const raw = ls()?.getItem(STORAGE.seen);
    const v: unknown = raw ? JSON.parse(raw) : null;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => typeof x === 'string')) as Record<string, string>;
    }
  } catch { /* storage unavailable */ }
  return {};
}

export function saveSeenRev(seen: Record<string, string>): void {
  try { ls()?.setItem(STORAGE.seen, JSON.stringify(seen)); } catch { /* storage unavailable */ }
}
