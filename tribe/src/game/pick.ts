// Picking a turn: tap, read, confirm (docs/PLAN.md 5.1, 5.2). Pure; the UI keeps the `Selection` in the store. No rule is
// decided here: everything comes from `previewTurn`.
import { isCake, roleOf } from '../content/cards';
import { ROLE_UK } from '../content/theme/names';
import { fmt, UK } from '../content/theme/uk';
import { cakeOnRow, covered, onlyPass, other, previewTurn, whoIsLured } from '../engine/rules';
import { ROLES, type CardId, type GameView, type Role, type Rules, type Task, type TaskId, type TurnIntent, type TurnPreview } from '../shared/types';
import type { Selection } from '../state/store';

export type Tap = { sel: Selection | null } | { why: string } | { open: TaskId };

const myTurn = (v: GameView): boolean => v.phase === 'play' && v.yourTurn;
const theirHome = (v: GameView): CardId[] => v.camps[other(v.you)].home;

export function intentOf(sel: Selection): TurnIntent | null {
  if (sel.kind === 'pass') return { t: 'pass', task: sel.task };
  if (sel.role === null) return null;
  return { t: sel.kind, role: sel.role, task: sel.task };
}

export function previewOf(rules: Rules, view: GameView, sel: Selection): TurnPreview | null {
  const intent = intentOf(sel);
  if (!intent) return null;
  const r = previewTurn(rules, view, view.you, intent);
  return r.ok ? r.preview : null;
}

/** A move with the best job it allows already chosen. */
function withBestJob(rules: Rules, view: GameView, sel: Selection): Selection {
  const p = previewOf(rules, view, { ...sel, task: null });
  return { ...sel, task: p?.possible[0] ?? null };
}

export function tapRole(rules: Rules, view: GameView, sel: Selection | null, role: Role): Tap {
  if (!myTurn(view)) return { why: UK.whyNotYourTurn };
  if (!view.row.some((c) => roleOf(c) === role)) return { why: fmt(UK.whyNobody, { role: ROLE_UK[role].many }) };
  if (sel?.kind === 'call' && sel.role === role) return { sel: null };
  return { sel: withBestJob(rules, view, { kind: 'call', role, task: null }) };
}

export function tapCard(rules: Rules, view: GameView, sel: Selection | null, id: CardId): Tap {
  if (!myTurn(view)) return { why: UK.whyNotYourTurn };
  if (!view.row.includes(id)) return { sel };
  if (isCake(id)) {
    if (theirHome(view).length === 0) return { why: UK.whyNoGuest };
    return { sel: sel?.kind === 'lure' ? null : { kind: 'lure', role: null, task: null } };
  }
  return tapRole(rules, view, sel, roleOf(id)!);
}

/** Whom to lure, once the cake is taken. */
export function tapGuest(rules: Rules, view: GameView, sel: Selection, role: Role): Tap {
  if (!myTurn(view)) return { why: UK.whyNotYourTurn };
  if (sel.kind !== 'lure') return { sel };
  if (whoIsLured(theirHome(view), role) === null) return { why: UK.whyNotOver };
  if (sel.role === role) return { sel: { kind: 'lure', role: null, task: null } };
  return { sel: withBestJob(rules, view, { kind: 'lure', role, task: null }) };
}

export function tapTask(rules: Rules, view: GameView, sel: Selection | null, task: TaskId): Tap {
  const p = sel && myTurn(view) ? previewOf(rules, view, sel) : null;
  if (!sel || !p || !p.possible.includes(task)) return { open: task };
  return { sel: { ...sel, task: sel.task === task ? null : task } };
}

export function stillLegal(rules: Rules, view: GameView, sel: Selection): boolean {
  if (!myTurn(view)) return false;
  if (sel.kind === 'lure' && sel.role === null) return cakeOnRow(view.row) !== null && theirHome(view).length > 0;
  return previewOf(rules, view, sel) !== null;
}

/** The pick that stands by itself when nothing else can be done: a pass, with the best job. */
export function idleSel(rules: Rules, view: GameView): Selection | null {
  if (!myTurn(view) || !onlyPass(view, view.you)) return null;
  return withBestJob(rules, view, { kind: 'pass', role: null, task: null });
}

export function pipsOf(task: Task, home: CardId[]): { crew: Role[]; have: boolean[] } {
  const got = covered(home, task);
  const crew: Role[] = [];
  const have: boolean[] = [];
  for (const r of ROLES) for (let i = 0; i < task.crew[r]; i++) { crew.push(r); have.push(i < got[r]); }
  return { crew, have };
}

