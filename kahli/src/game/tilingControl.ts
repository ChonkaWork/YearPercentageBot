// Plumbing of the end-of-round playback (docs/PLAN.md 6): turns pairs of snapshots into the store's `tiling` state, answers the skip.
// The playback is a state in the store, not in the component, because the overlay is mounted by the game screen and again by the
// result screen (the last round ends in `done`), and because the script grows while the players choose columns (free stove).
import { debugHooks } from './debugApi';
import { snapshotHooks, setSeat as hostSetSeat } from './sessionHost';
import type { Snapshot } from '../shared/session';
import type { GameView, Seat } from '../shared/types';
import { useApp, type TilingState } from '../state/store';
import { boardsAfterDraft, chooseOnlyScript, stepKey, tilingScript, type TilingStep } from './tiling';

const otherSeat = (s: Seat): Seat => (s === 0 ? 1 : 0);

/** Whose board plays first: the viewer's; in hot seat (one phone) the round's opener's. */
function orderFor(mode: Snapshot['mode'], base: GameView | null, view: GameView): [Seat, Seat] {
  const first: Seat = mode === 'hotseat' ? (base ?? view).first : view.you;
  return [first, otherSeat(first)];
}

/** The seats this phone chooses for. */
export function mySeats(mode: Snapshot['mode'], view: GameView): Seat[] {
  return mode === 'hotseat' ? [view.first, otherSeat(view.first)] : [view.you];
}

function tiledKey(code: string | null, game: number): string { return `kahli.tiled.${code ?? 'local'}.${game}`; }
function lastTiled(code: string | null, game: number): number {
  try { return Number(sessionStorage.getItem(tiledKey(code, game)) ?? 0) || 0; } catch { return 0; }
}
function rememberTiled(code: string | null, game: number, seq: number): void {
  try { sessionStorage.setItem(tiledKey(code, game), String(seq)); } catch { /* storage unavailable */ }
}

function scriptFor(t: Pick<TilingState, 'base' | 'order'>, view: GameView, mode: Snapshot['mode']): TilingStep[] {
  return t.base ? tilingScript(t.base, view, t.order) : chooseOnlyScript(view, mySeats(mode, view));
}

/** Called with every pair of snapshots (installed once). */
export function onSnapshot(prev: Snapshot, next: Snapshot): void {
  const ui = useApp.getState();
  const a = prev.view;
  const b = next.view;
  if (!b) return;
  const cur = ui.tiling;
  if (cur && cur.game !== b.game) ui.setTiling(null);
  const live = useApp.getState().tiling;

  // the draft just ended: a new playback
  if (a && a.game === b.game && a.phase === 'draft' && b.seq > a.seq && (b.phase !== 'draft' || b.round !== a.round)) {
    const order = orderFor(next.mode, a, b);
    const script = tilingScript(a, b, order);
    if (script.length === 0) return;
    const pickSeq = a.seq + 1;
    if (lastTiled(next.code, b.game) >= pickSeq) return;
    rememberTiled(next.code, b.game, pickSeq);
    ui.setTiling({ game: b.game, round: a.round, base: a, view: b, order, script, played: [], t0: Date.now() });
    return;
  }
  // the wall phase goes on (free stove): the same playback gets longer
  if (live && live.game === b.game && live.view.phase === 'wall' && b.seq >= live.view.seq) {
    const script = scriptFor(live, b, next.mode);
    ui.setTiling({ ...live, view: b, script, order: live.base ? live.order : orderFor(next.mode, null, b) });
    return;
  }
  syncFromLive(next);
}

/** A view that waits in the wall phase with no playback (a reload, a reconnect): only the choice is shown. */
export function syncFromLive(snap: Snapshot = useApp.getState().snap): void {
  const ui = useApp.getState();
  const v = snap.view;
  if (!v || ui.tiling || snap.status !== 'game' || v.phase !== 'wall') return;
  const script = chooseOnlyScript(v, mySeats(snap.mode, v));
  if (script.length === 0) return;
  ui.setTiling({ game: v.game, round: v.round, base: null, view: v, order: orderFor(snap.mode, null, v), script, played: [], t0: 0 });
}

/** The first step that has not been shown yet (`board` steps take no time and are never "current"). */
export function currentIndex(t: TilingState): number {
  return t.script.findIndex((s) => s.k !== 'board' && !t.played.includes(stepKey(s)));
}

/** All steps of the round are in the script (nobody waits for a column). */
export function isComplete(t: TilingState): boolean { return t.view.phase !== 'wall'; }

export function markPlayed(key: string): void {
  const ui = useApp.getState();
  const t = ui.tiling;
  if (!t || t.played.includes(key)) return;
  ui.setTiling({ ...t, played: [...t.played, key] });
}

export function closeTiling(): void { useApp.getState().setTiling(null); }

/** Skip: everything before the next choice (or everything) counts as played. */
export function skipTiling(): void {
  const ui = useApp.getState();
  const t = ui.tiling;
  if (!t) return;
  const at = t.script.findIndex((s) => s.k === 'choose');
  const upto = at < 0 ? t.script.length : at;
  const played = [...t.played];
  for (let i = 0; i < upto; i++) { const k = stepKey(t.script[i]); if (!played.includes(k)) played.push(k); }
  ui.setTiling({ ...t, played });
}

/** The boards the playback starts from. */
export function startBoards(t: TilingState): [GameView['players'][0], GameView['players'][1]] {
  return t.base ? boardsAfterDraft(t.base, t.view) : [t.view.players[0], t.view.players[1]];
}

/** Hot seat: the intent is sent as the seat that is choosing. */
export function actAs(mode: Snapshot['mode'], seat: Seat, current: Seat): void {
  if (mode === 'hotseat' && seat !== current) hostSetSeat(seat);
}

let installed = false;
export function installTiling(): void {
  if (installed) return;
  installed = true;
  snapshotHooks.push(onSnapshot);
  debugHooks.tilingSkip = skipTiling;
}
