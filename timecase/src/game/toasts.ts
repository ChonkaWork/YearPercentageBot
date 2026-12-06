// Toasts and tab dots, derived from two consecutive snapshots of one seat (docs/PLAN.md 3.5), plus the `note` frames.
// `deriveEffects` is pure (tested in toasts.test.ts); `installToastHooks` plugs it into `snapshotHooks` once.
import { fmt, timeText, UK } from '../content/uk';
import type { Snapshot } from '../shared/session';
import type { GameView } from '../shared/types';
import { useApp } from '../state/store';
import { snapshotHooks } from './sessionHost';

export type DotTab = 'clock' | 'papers' | 'notebook';
export interface Effects { toasts: string[]; dots: DotTab[] }

const NONE: Effects = { toasts: [], dots: [] };

function partnerOf(snap: Snapshot, v: GameView): string {
  return snap.names[v.seat === 0 ? 1 : 0] ?? '';
}

/** What changed between two views of the same seat in phase `play`. The LAST toast is the one that stays on screen (latest wins), so the order is the order of importance: history changing and the first sync come last. */
function diffViews(prev: Snapshot, next: Snapshot, a: GameView, b: GameView): Effects {
  const toasts: string[] = [];
  const dots = new Set<DotTab>();
  const partner = partnerOf(next, b);

  // a node that became available, unless it is the by-product of my own `open` (then an opened node appears in the same diff)
  const wasOpened = new Set(a.opened.map((n) => n.id));
  const wasAvail = new Set(a.available.map((n) => n.id));
  const justOpened = b.opened.some((n) => !wasOpened.has(n.id));
  if (!justOpened) {
    for (const n of b.available) if (!wasAvail.has(n.id)) toasts.push(fmt(UK.toastNewNode, { title: n.title }));
  }

  if (b.hints.length > a.hints.length) { toasts.push(UK.toastHint); dots.add('notebook'); }

  const oldPartnerPins = a.pins.filter((p) => !p.mine).length;
  if (b.pins.filter((p) => !p.mine).length > oldPartnerPins) { toasts.push(fmt(UK.toastPartnerPinned, { name: partner })); dots.add('notebook'); }

  const partnerSeat = b.seat === 0 ? 1 : 0;
  if (b.finalVote[partnerSeat] && !a.finalVote[partnerSeat]) { toasts.push(fmt(UK.toastPartnerFinal, { name: partner })); dots.add('notebook'); }

  if (b.side === 'present') {
    const x = a.clock.drawerItem?.id ?? null;
    const y = b.clock.drawerItem?.id ?? null;
    if (x === null && y !== null) { toasts.push(UK.toastItemAppeared); dots.add('clock'); }
    else if (x !== null && y === null) { toasts.push(UK.toastItemGone); dots.add('clock'); }
    else if (x !== y) { toasts.push(UK.toastItemAppeared); dots.add('clock'); }
    if (a.clock.bFlap === 'shut' && b.clock.bFlap === 'open') { toasts.push(UK.toastBOpen); dots.add('clock'); }
  }

  const h0 = a.clock.hands;
  const h1 = b.clock.hands;
  if (h0.h !== h1.h || h0.m !== h1.m) {
    toasts.push(fmt(b.side === 'present' ? UK.toastHandsMoved : UK.toastHandsSet, { time: timeText(h1.h, h1.m) }));
    dots.add('clock');
  }
  // a document I have already opened changed (history moved)
  const oldRev = new Map(a.opened.map((n) => [n.id, n.rev]));
  for (const n of b.opened) {
    const was = oldRev.get(n.id);
    if (was !== undefined && was !== n.rev) { toasts.push(fmt(UK.toastDocChanged, { title: n.title })); dots.add('papers'); }
  }
  if (!a.synced && b.synced) toasts.push(UK.syncDone);

  void prev;
  return { toasts, dots: [...dots] };
}

/** The toasts for a note (told to the acting seat only), once per `n`. */
function noteToast(prev: Snapshot, next: Snapshot): string[] {
  const n = next.lastNote;
  if (!n || n.n === (prev.lastNote?.n ?? 0)) return [];
  const k = n.note.k;
  if (k === 'seq_wrong') return [UK.rosetteWrong];
  if (k === 'drawer') return [UK.drawerOpened];
  if (k === 'click') return [UK.bClick];
  if (k === 'lab_done') return [UK.labDone];
  if (k === 'code_wrong') return [n.note.text];
  return [];
}

export function deriveEffects(prev: Snapshot, next: Snapshot): Effects {
  if (next.status !== 'game') return NONE;
  const out: Effects = { toasts: [], dots: [] };
  const a = prev.view;
  const b = next.view;
  if (a && b && a.phase === 'play' && b.phase === 'play' && a.caseId === b.caseId && prev.seat === next.seat && a.side === b.side) {
    const d = diffViews(prev, next, a, b);
    out.toasts.push(...d.toasts);
    out.dots.push(...d.dots);
  }
  // the partner's seat coming back (never at the first snapshot of a game, and not in solo)
  if (a && b && b.phase === 'play' && next.mode === 'online' && prev.status === 'game') {
    const p = b.seat === 0 ? 1 : 0;
    if (!prev.connected[p] && next.connected[p] && prev.connected[b.seat] && next.connected[b.seat]) out.toasts.push(fmt(UK.partnerBack, { name: partnerOf(next, b) }));
  }
  if (b && b.phase === 'play') out.toasts.push(...noteToast(prev, next));
  return out;
}

let installed = false;
/** Plugs the toasts and the dots into the session host (once). */
export function installToastHooks(): void {
  if (installed) return;
  installed = true;
  snapshotHooks.push((prev, next) => {
    const e = deriveEffects(prev, next);
    const ui = useApp.getState();
    for (const t of e.toasts) ui.pushToast(t);
    for (const d of e.dots) if (ui.tab !== d) ui.setDot(d, true);
  });
}
