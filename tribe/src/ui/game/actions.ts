// What a tap on the table does (docs/PLAN.md 5), wired to the store and the session. The debug API calls the same ones.
import { RULES } from '../../content/cards';
import { previewText, UK } from '../../content/theme/uk';
import { debugHooks, type UiSheet } from '../../game/debugApi';
import { idleSel, intentOf, previewOf, stillLegal, tapCard, tapGuest, tapRole, tapTask, type Tap } from '../../game/pick';
import { latestSnapshot, send } from '../../game/sessionHost';
import { cakeOnRow } from '../../engine/rules';
import type { CardId, GameView, Role, TaskId } from '../../shared/types';
import { useApp, type Selection } from '../../state/store';

const st = (): ReturnType<typeof useApp.getState> => useApp.getState();

/** The view a tap may act on: none while a turn is being shown, a move is on its way or the hub is unreachable. */
function live(): GameView | null {
  const snap = latestSnapshot();
  const v = snap.view;
  if (!v || v.phase !== 'play' || st().play || st().sent) return null;
  return snap.link === 'online' || snap.link === 'local' ? v : null;
}

/** The pick on the screen: the player's own, or the pass that stands by itself. */
export function current(v: GameView): Selection | null { return st().sel ?? idleSel(RULES, v); }

/** The first tap after the opponent's turn puts the ribbons and the sentence away. */
export function markRead(): void {
  const v = latestSnapshot().view;
  if (v?.yourTurn && st().seenSeq[v.you] !== v.seq) st().setSeenSeq(v.you, v.seq);
}

function act(tap: (v: GameView, sel: Selection | null) => Tap): void {
  const v = live();
  if (!v) return;
  markRead();
  const r = tap(v, current(v));
  if ('why' in r) st().pushToast(r.why);
  else if ('open' in r) st().setSheet('job', r.open);
  else st().setSel(r.sel);
}

export const pickCard = (id: CardId): void => act((v, s) => tapCard(RULES, v, s, id));
export const pickRole = (role: Role): void => act((v, s) => tapRole(RULES, v, s, role));
export const pickGuest = (role: Role): void => act((v, s) => (s ? tapGuest(RULES, v, s, role) : { sel: s }));

/** A job card: chosen or dropped while a move can do it, else its sheet (which can be opened at any time). */
export function pickTask(task: TaskId): void {
  if (!live()) { st().setSheet('job', task); return; }
  act((v, s) => tapTask(RULES, v, s, task));
}

export function undoPick(): void {
  markRead();
  const s = st().sel;
  st().setSel(s?.kind === 'lure' && s.role !== null ? { kind: 'lure', role: null, task: null } : null);
}

export function confirmPick(): void {
  const v = live();
  if (!v) return;
  const sel = current(v);
  if (!sel || !stillLegal(RULES, v, sel)) return;
  const intent = intentOf(sel);
  const preview = previewOf(RULES, v, sel);
  if (!intent || !preview) return;
  markRead();
  st().setSaid(intent.t === 'pass' ? (preview.task ? UK.passTextTask : UK.passText) : previewText(intent, preview).main);
  st().setSel(null);
  st().setSent(true);
  send(intent);
}

export function look(): void {
  const v = live();
  if (!v || !v.yourTurn || v.flipsLeft <= 0 || v.deckLeft <= 0) return;
  markRead();
  st().setSel(null);
  st().setSent(true);
  send({ t: 'flip' });
}

/** `__tribe.ui.*` (imported by GameScreen, so it runs with the app). */
Object.assign(debugHooks.ui, {
  call: (role: Role) => pickRole(role),
  lure: (role: Role) => {
    const v = live();
    if (!v) return;
    const cake = cakeOnRow(v.row);
    if (current(v)?.kind !== 'lure' && cake) pickCard(cake);
    pickGuest(role);
  },
  task: (id: TaskId | null) => {
    const v = live();
    const s = v ? current(v) : null;
    if (id === null) { if (s) st().setSel({ ...s, task: null }); }
    else if (s?.task !== id) pickTask(id);
  },
  confirm: confirmPick,
  undo: undoPick,
  open: (what: UiSheet) => {
    if (what === 'howto') return;
    const task = latestSnapshot().view?.tasks.find((t) => t !== null) ?? undefined;
    st().setSheet(what, what === 'job' ? task : what === 'craft' ? 'r1' : undefined);
  },
  state: () => {
    const s = st();
    return { sel: s.sel, sheet: s.sheet, sheetArg: s.sheetArg, sent: s.sent, tip: s.tip, play: s.play ? { k: s.play.entry.k, n: s.play.n, actor: s.play.actor } : null };
  },
});
