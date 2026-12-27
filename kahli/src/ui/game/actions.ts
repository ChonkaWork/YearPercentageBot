// The picking actions of the game screen (docs/PLAN.md 5.2), wired to the store and the session. The debug API calls the same ones.
import { RULES } from '../../content/rules';
import { UK } from '../../content/uk';
import { latestSnapshot, send } from '../../game/sessionHost';
import { previewOf, stillLegal, tapGroup, tapTarget, type Sel } from '../../game/pick';
import { debugHooks } from '../../game/debugApi';
import type { Color, Source, Target } from '../../shared/types';
import { useApp } from '../../state/store';

const st = (): ReturnType<typeof useApp.getState> => useApp.getState();

/** The first tap clears the «what changed» sentence. */
function seen(): void { if (st().changed) st().setChanged(null); }

export function selectGroup(from: Source, color: Color): void {
  const v = latestSnapshot().view;
  if (!v || v.phase !== 'draft') return;
  seen();
  if (!v.yourTurn) { st().pushToast(UK.whyNotYourTurn); return; }
  st().setSel(tapGroup(v, st().sel, from, color));
}

export function selectTarget(to: Target): void {
  const v = latestSnapshot().view;
  if (!v || v.phase !== 'draft') return;
  seen();
  const sel = st().sel;
  if (!sel) { st().pushToast(UK.whyPickFirst); return; }
  if (!v.yourTurn) { st().pushToast(UK.whyNotYourTurn); return; }
  const r = tapTarget(RULES, v, sel, to);
  if ('why' in r) st().pushToast(UK[r.why]);
  else st().setSel(r.sel);
}

export function undoPick(): void { seen(); st().setSel(null); }

export function confirmPick(): void {
  const v = latestSnapshot().view;
  const sel = st().sel;
  if (!v || !sel || sel.to === null || !stillLegal(RULES, v, sel)) return;
  st().setSeenSeq(v.you, v.seq);
  st().setSel(null);
  send({ t: 'pick', from: sel.from, color: sel.color, to: sel.to });
}

export function previewSel(sel: Sel | null): ReturnType<typeof previewOf> {
  const v = latestSnapshot().view;
  return v && sel ? previewOf(RULES, v, sel) : null;
}

/** Fills the `ui` hooks of the debug API (imported by GameScreen, so it runs with the app). */
Object.assign(debugHooks.ui, {
  select: selectGroup,
  target: selectTarget,
  confirm: confirmPick,
  undo: undoPick,
  open: (what: 'opp' | 'log' | 'bag' | 'howto' | null) => {
    if (what === 'howto') { st().openShellSheet('howto'); return; }
    st().openShellSheet(null);
    st().setSheet(what);
  },
  state: () => { const s = st(); return { sel: s.sel, sheet: s.sheet, changed: s.changed }; },
});
