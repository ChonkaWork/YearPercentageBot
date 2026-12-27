// First-game hints (docs/PLAN.md 4.3). `tipFor` is pure: which tip belongs to this moment, given what has been seen.
// The hints profile (`kahli.hints` = { off, seen }) lives in localStorage; every access is guarded.
import { STORAGE } from '../shared/constants';
import type { TipId } from '../content/uk';
import type { GameView, Target } from '../shared/types';

export interface HintsProfile { off: boolean; seen: TipId[] }

export const TIP_IDS: readonly TipId[] = ['firstPick', 'chooseShelf', 'overflow', 'center', 'rooster', 'tiling', 'scoring', 'floor', 'lastRound', 'freePlace'];

export type TipSide = 'above' | 'below' | 'top' | 'bottom';
/** Where a bubble points: a zone by its test id (the first one found wins). `prefer` is the side the bubble likes to sit on.
 *  The hints of the end-of-round playback talk about the board, so they sit at the bottom of the screen and leave all of it in view. */
export const TIP_ANCHOR: Record<TipId, { ids: string[]; prefer: TipSide }> = {
  firstPick: { ids: ['trays'], prefer: 'below' },
  chooseShelf: { ids: ['my-board'], prefer: 'above' },
  overflow: { ids: ['floor'], prefer: 'top' },
  center: { ids: ['center'], prefer: 'below' },
  rooster: { ids: ['floor'], prefer: 'below' },
  tiling: { ids: ['tiling-overlay'], prefer: 'bottom' },
  scoring: { ids: ['tiling-score', 'tiling-overlay'], prefer: 'bottom' },
  floor: { ids: ['tiling-score', 'tiling-overlay'], prefer: 'bottom' },
  lastRound: { ids: ['top-bar'], prefer: 'below' },
  freePlace: { ids: ['place-chooser', 'my-board'], prefer: 'bottom' },
};

/** The step of the end-of-round playback that is on show, as far as the hints care. */
export interface OverlayStep { k: string; points?: number; penalty?: number }

export interface TipUi {
  /** The pick in progress (the store's `sel`). */
  sel: { to: Target | null } | null;
  /** `broke` of the preview of the chosen target; 0 until a target is chosen. */
  broke: number;
  /** Set only for the layer inside the tiling overlay: the step on show (null = no overlay). */
  overlay: OverlayStep | null;
}

export function freshProfile(): HintsProfile { return { off: false, seen: [] }; }

function ls(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

/** Reads `kahli.hints`; anything unexpected (including the plain 'on' / 'off' of step 0) gives a fresh profile. */
export function parseHints(raw: string | null): HintsProfile {
  if (raw === 'off') return { off: true, seen: [] };
  if (!raw) return freshProfile();
  try {
    const v = JSON.parse(raw) as { off?: unknown; seen?: unknown } | null;
    const seen = Array.isArray(v?.seen) ? (v!.seen as unknown[]).filter((t): t is TipId => typeof t === 'string' && (TIP_IDS as readonly string[]).includes(t)) : [];
    return { off: v?.off === true, seen: [...new Set(seen)] };
  } catch { return freshProfile(); }
}

export function loadHints(): HintsProfile { try { return parseHints(ls()?.getItem(STORAGE.hints) ?? null); } catch { return freshProfile(); } }
export function saveHints(h: HintsProfile): void { try { ls()?.setItem(STORAGE.hints, JSON.stringify(h)); } catch { /* storage unavailable */ } }

/** The Title's switch: turning the hints back on also brings back the ones already seen (a fresh start). */
export function withHintsOn(h: HintsProfile, on: boolean): HintsProfile {
  if (on) return h.off ? { off: false, seen: [] } : h;
  return { ...h, off: true };
}

export function markSeen(h: HintsProfile, id: TipId): HintsProfile { return h.seen.includes(id) ? h : { ...h, seen: [...h.seen, id] }; }

const iMadeAPick = (v: GameView): boolean => v.log.some((e) => e.k === 'pick' && e.seat === v.you);
const centerHasTiles = (v: GameView): boolean => Object.values(v.center).some((n) => n > 0);

/** The rooster was taken in this round (by anybody); 'mine' says whose it is. */
export function roosterTaken(v: GameView): 'mine' | 'theirs' | null {
  const e = [...v.log].reverse().find((x) => x.k === 'pick' && x.rooster && x.round === v.round);
  if (!e) return null;
  return e.seat === v.you ? 'mine' : 'theirs';
}

/** Which tip, if any, belongs to this moment. In the order of the table of 4.3; a seen tip never returns; `off` silences all. */
export function tipFor(view: GameView | null, ui: TipUi, hints: HintsProfile): TipId | null {
  if (!view || hints.off) return null;
  const want = (id: TipId): TipId | null => (hints.seen.includes(id) ? null : id);
  const o = ui.overlay;
  if (o) {
    // inside the end-of-round playback
    if (view.phase === 'wall' && view.toPlace[view.you] && o.k === 'choose') return want('freePlace');
    return want('tiling') ?? (o.k === 'tile' && (o.points ?? 0) > 1 ? want('scoring') : null) ?? (o.k === 'floor' && (o.penalty ?? 0) > 0 ? want('floor') : null);
  }
  if (view.phase === 'wall') return view.toPlace[view.you] ? want('freePlace') : null;
  if (view.phase !== 'draft') return null;
  const mine = view.yourTurn;
  if (mine && !ui.sel && !iMadeAPick(view)) { const t = want('firstPick'); if (t) return t; }
  if (mine && ui.sel && ui.sel.to === null) { const t = want('chooseShelf'); if (t) return t; }
  if (mine && ui.sel && ui.sel.to !== null && ui.broke > 0) { const t = want('overflow'); if (t) return t; }
  if (mine && !ui.sel && centerHasTiles(view) && hints.seen.includes('firstPick')) { const t = want('center'); if (t) return t; }
  if (roosterTaken(view)) { const t = want('rooster'); if (t) return t; }
  if (view.lastRound) { const t = want('lastRound'); if (t) return t; }
  return null;
}

/** The zone a tip points at; the rooster tip points at where the rooster now lies (my shards or the opponent's strip). */
export function anchorIds(id: TipId, view: GameView | null): string[] {
  if (id === 'rooster' && view) return roosterTaken(view) === 'theirs' ? ['opp-strip'] : ['floor'];
  return TIP_ANCHOR[id].ids;
}
