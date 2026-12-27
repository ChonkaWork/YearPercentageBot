// Runs a playback through `play` of the store (docs/PLAN.md 6). The snapshot hook starts it in the same tick in which the new
// view arrives, so that nothing of the new view (least of all the result screen) shows before the steps.
import { RULES } from '../../content/cards';
import { applyEntry, type Shown } from '../../engine/replay';
import { drawn, playbackOf, STILL_MS, turnsWaiting, type Step } from '../../game/playback';
import { debugHooks } from '../../game/debugApi';
import { snapshotHooks } from '../../game/sessionHost';
import { reducedMotion } from '../../platform';
import type { Snapshot } from '../../shared/session';
import type { GameView, Seat } from '../../shared/types';
import { useApp, type PlayStep } from '../../state/store';

let run: { queue: Step[]; table: Shown; drawnTable: Shown; target: GameView; you: Seat; actor: Seat; speed: number } | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let steps = 0;
/** When the running playback began: a second tap right after a confirm must not skip it. */
export let startedAt = 0;

export function stopPlayback(): void {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  run = null;
  if (useApp.getState().play) useApp.getState().setPlay(null);
}

function advance(): void {
  timer = null;
  const r = run;
  if (!r) return;
  const s = r.queue.shift();
  if (!s) { stopPlayback(); return; }
  const e = s.entry;
  const prev = r.drawnTable;
  r.table = applyEntry(r.table, e);
  if (e.k === 'call' || e.k === 'lure' || e.k === 'pass' || e.k === 'task' || e.k === 'back' || (e.k === 'arrive' && e.look)) r.actor = e.seat;
  if (s.ms === 0) { advance(); return; }
  r.drawnTable = drawn(r.table, e, r.queue.map((x) => x.entry));
  const ms = reducedMotion() ? STILL_MS : Math.round(s.ms / r.speed);
  const step: PlayStep = { table: r.drawnTable, prev, entry: e, you: r.you, actor: r.actor, n: ++steps, speed: r.speed, ms };
  useApp.getState().setPlay(step);
  timer = setTimeout(advance, ms);
}

function onSnapshot(prev: Snapshot, next: Snapshot): void {
  const ui = useApp.getState();
  if (ui.sent) ui.setSent(false);
  const v = next.view;
  if (!v) { stopPlayback(); return; }
  if (prev.view && prev.view.game !== v.game) {
    stopPlayback();
    useApp.setState({ sel: null, sheet: null, seenSeq: {}, said: null });
    return;
  }
  if (next.lastError && ui.sel) ui.setSel(null);
  if (!ui.motion) { stopPlayback(); return; }
  if (run) {
    if (v.seq === run.target.seq) return;
    const more = playbackOf(RULES, run.target, v);
    if (!more) { stopPlayback(); return; }
    run.target = v;
    run.queue.push(...more);
    run.speed = 2;
    if (turnsWaiting(run.queue) > 2) stopPlayback();
    return;
  }
  const list = playbackOf(RULES, prev.view, v);
  if (!list || !prev.view) return;
  run = { queue: list, table: prev.view, drawnTable: prev.view, target: v, you: prev.view.you, actor: prev.view.turn, speed: 1 };
  startedAt = Date.now();
  advance();
}

snapshotHooks.push(onSnapshot);
debugHooks.playSkip = stopPlayback;
