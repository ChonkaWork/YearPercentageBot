// The rules as pure functions over what lies on the table (docs/PLAN.md 2). They accept a GameState (through `tableOf`)
// and a GameView alike. The engine carries out exactly what `previewTurn` returns, so the UI can show it before the confirm.
import { isCake, roleOf, taskOf } from '../content/cards.ts';
import { ROLES, type Camp, type CardId, type GameState, type Intent, type IntentError, type Role, type RoleCount, type Rules,
  type Seat, type Task, type TaskId, type Threat, type TurnIntent, type TurnPreview } from '../shared/types.ts';

/** Everything a turn depends on. All of it is public; a GameView is a Table as it is. */
export interface Table {
  row: CardId[];
  tasks: (TaskId | null)[];
  camps: [Camp, Camp];
  deckLeft: number;
  lastRound: boolean;
  opener: Seat;
}
export function tableOf(s: GameState): Table {
  return { row: s.row, tasks: s.tasks, camps: s.camps, deckLeft: s.deck.length, lastRound: s.lastRound, opener: s.opener };
}

export function other(seat: Seat): Seat { return seat === 0 ? 1 : 0; }
export function zeroRoles(): RoleCount { return { r1: 0, r2: 0, r3: 0, r4: 0, r5: 0 }; }
export function countRoles(cards: readonly CardId[]): RoleCount {
  const n = zeroRoles();
  for (const c of cards) { const r = roleOf(c); if (r) n[r] += 1; }
  return n;
}

/** How many people of a craft a call may bring now: 2 + those of the craft already at the fire. */
export function callMax(rules: Rules, home: readonly CardId[], role: Role): number { return rules.callBase + countRoles(home)[role]; }
/** Who comes when I call a craft: the oldest of it on the path, up to `callMax`. All who can come do come. */
export function whoComes(rules: Rules, row: readonly CardId[], home: readonly CardId[], role: Role): CardId[] {
  return row.filter((c) => roleOf(c) === role).slice(0, callMax(rules, home, role));
}
/** Who comes over for a cake: the newest person of a craft at the opponent's fire. */
export function whoIsLured(theirs: readonly CardId[], role: Role): CardId | null {
  for (let i = theirs.length - 1; i >= 0; i--) if (roleOf(theirs[i]) === role) return theirs[i];
  return null;
}
/** The cake that would be used: the oldest one on the path. */
export function cakeOnRow(row: readonly CardId[]): CardId | null { return row.find(isCake) ?? null; }

/** The people who would do a job: the longest-seated of each craft it needs, in fire order. Null when somebody is missing. */
export function crewFor(home: readonly CardId[], task: Task): CardId[] | null {
  const need = { ...task.crew };
  const crew: CardId[] = [];
  for (const c of home) { const r = roleOf(c); if (r && need[r] > 0) { need[r] -= 1; crew.push(c); } }
  return crew.length === task.size ? crew : null;
}
/** How much of a job's crew a fire already holds, by craft (solid pips); the rest is `task.crew[r] - covered[r]` (hollow pips). */
export function covered(home: readonly CardId[], task: Task): RoleCount {
  const n = countRoles(home);
  for (const r of ROLES) n[r] = Math.min(n[r], task.crew[r]);
  return n;
}
/** The open jobs a fire can do, best first (more points; equal: the slot further left). */
export function doable(tasks: readonly (TaskId | null)[], home: readonly CardId[]): TaskId[] {
  return tasks.filter((t): t is TaskId => t !== null && crewFor(home, taskOf(t)) !== null)
    .sort((a, b) => taskOf(b).points - taskOf(a).points);
}

/** A turn may be passed only when there is nobody on the path to call and no cake with somebody to lure. */
export function onlyPass(t: Pick<Table, 'row' | 'camps'>, seat: Seat): boolean {
  if (t.row.some((c) => !isCake(c))) return false;
  return t.row.length === 0 || t.camps[other(seat)].home.length === 0;
}

/** What `seat` could finish in the coming turn, given the path as it is known to be then. */
function threatsOf(rules: Rules, row: readonly CardId[], home: readonly CardId[], rival: readonly CardId[], tasks: readonly TaskId[]): Threat[] {
  const out: Threat[] = [];
  for (const id of tasks) {
    const task = taskOf(id);
    const can = (extra: CardId[]): boolean => crewFor([...home, ...extra], task) !== null;
    const add = (via: Threat['via'], role: Role | null): void => { out.push({ task: id, points: task.points, via, role }); };
    if (can([])) { add('ready', null); continue; }
    const call = ROLES.find((r) => { const c = whoComes(rules, row, home, r); return c.length > 0 && can(c); });
    if (call) { add('call', call); continue; }
    if (cakeOnRow(row) === null) continue;
    const lure = ROLES.find((r) => { const c = whoIsLured(rival, r); return c !== null && can([c]); });
    if (lure) add('lure', lure);
  }
  return out.sort((a, b) => b.points - a.points);
}

export type PreviewOutcome = { ok: true; preview: TurnPreview } | { ok: false; error: IntentError };

/**
 * Exactly what a turn does, in this order: somebody comes (or nobody, on a pass); one job, whose crew walks back to the end
 * of the path; the fire sends its longest-seated back while more than `homeMax` sit there; the oldest of the path leave the
 * game while more than `rowMax` stand there. Whose turn it is and the phase are the engine's business.
 */
export function previewTurn(rules: Rules, t: Table, seat: Seat, intent: TurnIntent): PreviewOutcome {
  const fail = (error: IntentError): PreviewOutcome => ({ ok: false, error });
  const foe = other(seat);
  let row = t.row.slice();
  let mine = t.camps[seat].home.slice();
  let theirs = t.camps[foe].home.slice();
  let come: CardId[] = [];
  let cake: CardId | null = null;
  if (intent.t === 'call') {
    if (!ROLES.includes(intent.role)) return fail('no_people');
    come = whoComes(rules, row, mine, intent.role);
    if (come.length === 0) return fail('no_people');
    row = row.filter((c) => !come.includes(c));
  } else if (intent.t === 'lure') {
    cake = cakeOnRow(row);
    if (cake === null) return fail('no_cake');
    const guest = ROLES.includes(intent.role) ? whoIsLured(theirs, intent.role) : null;
    if (guest === null) return fail('no_target');
    come = [guest];
    theirs = theirs.filter((c) => c !== guest);
    row = row.filter((c) => c !== cake);
  } else if (!onlyPass(t, seat)) return fail('must_act');
  mine = [...mine, ...come];
  const possible = doable(t.tasks, mine);
  let slot: number | null = null; let points = 0; let crew: CardId[] = [];
  if (intent.task !== null) {
    slot = t.tasks.indexOf(intent.task);
    if (slot < 0) return fail('no_task');
    const c = crewFor(mine, taskOf(intent.task));
    if (!c) return fail('no_crew');
    crew = c; points = taskOf(intent.task).points;
    mine = mine.filter((x) => !crew.includes(x));
  }
  const back = mine.slice(0, Math.max(0, mine.length - rules.homeMax));
  mine = mine.slice(back.length);
  row = [...row, ...crew, ...back];
  const leave = row.slice(0, Math.max(0, row.length - rules.rowMax));
  row = row.slice(leave.length);
  // the opponent's next turn: a full path loses its oldest the moment the next card arrives, so that is known already
  const over = t.lastRound && seat !== t.opener;
  const nextRow = t.deckLeft > 0 && row.length === rules.rowMax ? row.slice(1) : row;
  const open = t.tasks.filter((x): x is TaskId => x !== null && x !== intent.task);
  return { ok: true, preview: { come, cake, possible, task: intent.task, slot, points, crew, back, leave, row, mine, theirs,
    threats: over ? [] : threatsOf(rules, nextRow, theirs, mine, open) } };
}

/** Every legal intent of `seat` when it is their turn (without `again`): the extra look first, then the turns, each with and without its jobs. */
export function legalTurns(rules: Rules, t: Table & { flipsLeft: number }, seat: Seat): Intent[] {
  const out: Intent[] = [];
  if (t.flipsLeft > 0 && t.deckLeft > 0) out.push({ t: 'flip' });
  const add = (i: TurnIntent): void => {
    const p = previewTurn(rules, t, seat, i);
    if (!p.ok) return;
    out.push(i);
    for (const task of p.preview.possible) out.push({ ...i, task });
  };
  for (const role of ROLES) add({ t: 'call', role, task: null });
  for (const role of ROLES) add({ t: 'lure', role, task: null });
  add({ t: 'pass', task: null });
  return out;
}
