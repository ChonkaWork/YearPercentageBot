// What this phone remembers (localStorage; every access is guarded): the name, the hints, the saved online seat, the saved
// local night and the campaign of local nights.
import { isCampaign, newCampaign } from '../content/nights.ts';
import { UK, type TipId } from '../content/uk.ts';
import { NAME_MAX, STORAGE } from '../shared/constants.ts';
import type { Campaign } from '../shared/types.ts';

function ls(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}
function read(key: string): string | null {
  try { return ls()?.getItem(key) ?? null; } catch { return null; }
}
function write(key: string, value: string | null): void {
  try { if (value === null) ls()?.removeItem(key); else ls()?.setItem(key, value); } catch { /* storage unavailable */ }
}
const parsed = (key: string): unknown => { try { return JSON.parse(read(key) ?? 'null'); } catch { return null; } };

export function loadName(): string {
  const v = read(STORAGE.name);
  return v && v.trim() ? v.slice(0, NAME_MAX) : UK.defaultName;
}
export function saveName(name: string): void { write(STORAGE.name, name.slice(0, NAME_MAX)); }
export function cleanName(raw: string): string { return raw.trim().slice(0, NAME_MAX) || UK.defaultName; }

export function hasSavedSession(): boolean {
  const v = parsed(STORAGE.session);
  const d = (v && typeof v === 'object' && 'data' in v ? (v as { data: unknown }).data : v) as { code?: unknown; token?: unknown } | null;
  return !!d && typeof d.code === 'string' && typeof d.token === 'string' && !!d.code && !!d.token;
}
export function clearSavedSession(): void { write(STORAGE.session, null); }

/** The local night the Title can resume (`museum.local`), if it is still going. */
export function savedLocal(): { mode: 'bot' | 'hotseat' } | null {
  const v = parsed(STORAGE.local) as { v?: number; mode?: string; state?: { phase?: string } } | null;
  if (!v || v.v !== 1 || (v.mode !== 'bot' && v.mode !== 'hotseat') || (v.state?.phase !== 'play' && v.state?.phase !== 'intro')) return null;
  return { mode: v.mode };
}

/** The campaign of local nights (`museum.campaign`); the hub keeps its own. */
export function loadCampaign(): Campaign {
  const c = parsed(STORAGE.campaign);
  return isCampaign(c) ? c : newCampaign();
}

/** `museum.hints`: hints off altogether, and the tips already shown. */
export interface HintsProfile { off: boolean; seen: TipId[] }
export function loadHints(): HintsProfile {
  const v = parsed(STORAGE.hints) as Partial<HintsProfile> | null;
  return { off: v?.off === true, seen: Array.isArray(v?.seen) ? v.seen.filter((x): x is TipId => typeof x === 'string' && x in UK.tips) : [] };
}
export function saveHints(h: HintsProfile): void { write(STORAGE.hints, JSON.stringify(h)); }
