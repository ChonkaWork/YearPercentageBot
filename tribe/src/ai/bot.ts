// The two bots of «Два вогнища» (docs/PLAN.md 11). They decide from the VIEW, so they know exactly what a player knows:
// everything on the table and how many people of each craft are still in the deck, but not the order of the deck or of the jobs.
// Deterministic: the same view gives the same intent.
//   greedy: takes the points it can take now, otherwise the call that brings the most people. Never looks at the opponent.
//   strong: values both fires by how close they are to the open jobs, tries every turn, lets every possible card arrive,
//           lets the opponent answer as well as they can, and looks at the deck when that is worth more on average.
import { roleOf, TASKS } from '../content/cards.ts';
import { legalIntents } from '../engine/engine.ts';
import { ROLES, type BotLevel, type GameView, type Intent, type Rules, type Seat, type TurnIntent } from '../shared/types.ts';

export interface BotParams {
  near: number;            // how much of a job's points counts for each missing person (0..1, applied once per missing person)
  ready: number;           // how much of its points a job counts for while its whole crew sits there and it is not done yet
  second: number;          // weight of the second and third best job in sight
  person: number;          // worth of a person at the fire that no open job needs
  reach: number;           // bonus for missing people who stand on the path (0..1: part of the way to «already here»)
  deny: number;            // weight of the opponent's fire (1 = as much as mine)
  reply: boolean;          // let the opponent answer before the position is valued
  look: boolean;           // may use the extra look at the deck
  lookCost: number;        // an extra look has to be worth this much more
}
export const BOT_PARAMS: BotParams = { near: 0.6, ready: 0.75, second: 0.35, person: 0.5, reach: 0.2, deny: 1, reply: true, look: true, lookCost: 0 };

// ---- a compact position: crafts are 0..4, a cake is 5 ----
const CAKE = 5;
interface Pos {
  row: number[];
  home: [number[], number[]];
  tasks: number[];                 // indexes into TASKS, -1 = none
  score: [number, number];
  deck: number[];                  // how many of each kind (0..5) are still to come
  left: number;                    // sum of deck
  last: boolean;
  turn: Seat; opener: Seat;
}
interface Move { kind: 0 | 1 | 2; role: number; task: number; next: Pos }     // kind 0 = call, 1 = lure, 2 = pass; task = slot or -1

const CREW: number[][] = TASKS.map((t) => ROLES.map((r) => t.crew[r]));
const POINTS: number[] = TASKS.map((t) => t.points);

function toPos(view: GameView): Pos {
  const code = (c: string): number => { const r = roleOf(c); return r === null ? CAKE : ROLES.indexOf(r); };
  return {
    row: view.row.map(code), home: [view.camps[0].home.map(code), view.camps[1].home.map(code)],
    tasks: view.tasks.map((t) => (t === null ? -1 : TASKS.findIndex((x) => x.id === t))),
    score: [view.camps[0].score, view.camps[1].score],
    deck: [...ROLES.map((r) => view.deck.people[r]), view.deck.cakes], left: view.deckLeft,
    last: view.lastRound, turn: view.turn, opener: view.opener,
  };
}

function counts(home: readonly number[]): number[] {
  const n = [0, 0, 0, 0, 0];
  for (const r of home) n[r] += 1;
  return n;
}
function covers(n: readonly number[], crew: readonly number[]): boolean {
  for (let r = 0; r < 5; r++) if (n[r] < crew[r]) return false;
  return true;
}

/** One finished turn on the compact position; the same order of events as `previewTurn`. The next card has not arrived yet. */
function finishTurn(rules: Rules, p: Pos, row: number[], mine: number[], theirs: number[], slot: number): Pos {
  const me = p.turn;
  const score: [number, number] = [p.score[0], p.score[1]];
  let tasks = p.tasks;
  let home = mine;
  if (slot >= 0) {
    const need = CREW[tasks[slot]].slice();
    const crew: number[] = []; const rest: number[] = [];
    for (const r of mine) if (need[r] > 0) { need[r] -= 1; crew.push(r); } else rest.push(r);
    home = rest;
    row = row.concat(crew);
    score[me] += POINTS[tasks[slot]];
    tasks = tasks.slice(); tasks[slot] = -1;
  }
  if (home.length > rules.homeMax) { const k = home.length - rules.homeMax; row = row.concat(home.slice(0, k)); home = home.slice(k); }
  if (row.length > rules.rowMax) row = row.slice(row.length - rules.rowMax);
  return { row, home: me === 0 ? [home, theirs] : [theirs, home], tasks, score, deck: p.deck, left: p.left, last: p.last, turn: me === 0 ? 1 : 0, opener: p.opener };
}

function movesOf(rules: Rules, p: Pos): Move[] {
  const out: Move[] = [];
  const me = p.turn; const foe = me === 0 ? 1 : 0;
  const mine = p.home[me]; const theirs = p.home[foe];
  const have = counts(mine);
  const add = (kind: 0 | 1 | 2, role: number, row: number[], home: number[], rival: number[]): void => {
    out.push({ kind, role, task: -1, next: finishTurn(rules, p, row, home, rival, -1) });
    const n = counts(home);
    for (let i = 0; i < p.tasks.length; i++) {
      if (p.tasks[i] >= 0 && covers(n, CREW[p.tasks[i]])) out.push({ kind, role, task: i, next: finishTurn(rules, p, row, home, rival, i) });
    }
  };
  for (let r = 0; r < 5; r++) {
    let room = rules.callBase + have[r]; let k = 0;
    const row: number[] = [];
    for (const c of p.row) if (c === r && room > 0) { room -= 1; k += 1; } else row.push(c);
    if (k > 0) add(0, r, row, mine.concat(new Array<number>(k).fill(r)), theirs);
  }
  const cake = p.row.indexOf(CAKE);
  if (cake >= 0) {
    const row = p.row.slice(); row.splice(cake, 1);
    for (let r = 0; r < 5; r++) {
      const i = theirs.lastIndexOf(r);
      if (i < 0) continue;
      const rival = theirs.slice(); rival.splice(i, 1);
      add(1, r, row, mine.concat(r), rival);
    }
  }
  if (out.length === 0) add(2, -1, p.row, mine, theirs);
  return out;
}

/** The next card arrives: `kind` 0..5. */
function withCard(rules: Rules, p: Pos, kind: number): Pos {
  const row = p.row.length >= rules.rowMax ? p.row.slice(1) : p.row.slice();
  row.push(kind);
  const deck = p.deck.slice(); deck[kind] -= 1;
  return { ...p, row, deck, left: p.left - 1, last: p.last || p.left === 1 };
}
/** Is the game over? Ask only right after a turn, before the next card arrives (`turn` is the next player then). */
function isOver(p: Pos): boolean { return p.last && p.turn === p.opener; }

// ---- the value of a position ----
/** What a fire is worth: the open jobs it is close to, and a little for everybody else. `rush` 1 = plenty of time, 0 = the game is over. */
function campValue(b: BotParams, p: Pos, seat: Seat, onPath: readonly number[], rush: number): number {
  const n = counts(p.home[seat]);
  let best = 0; let sum = 0;
  for (const t of p.tasks) {
    if (t < 0) continue;
    const crew = CREW[t];
    let f = 1;
    for (let r = 0; r < 5; r++) {
      const miss = crew[r] - n[r];
      if (miss <= 0) continue;
      const here = Math.min(miss, onPath[r]);
      f *= Math.pow(b.near + (1 - b.near) * b.reach, here) * Math.pow(b.near, miss - here);
    }
    const v = POINTS[t] * (f === 1 ? b.ready : f);
    sum += v;
    if (v > best) best = v;
  }
  return (best + b.second * (sum - best) + b.person * p.home[seat].length) * rush;
}
function evaluate(b: BotParams, p: Pos, me: Seat): number {
  const foe: Seat = me === 0 ? 1 : 0;
  const diff = p.score[me] - p.score[foe];
  if (isOver(p)) {
    // the result is known: a win is worth much more than its margin
    const people = p.home[me].length - p.home[foe].length;
    const lead = diff !== 0 ? diff : people !== 0 ? people * 0.1 : (me === p.opener ? -0.05 : 0.05);
    return lead + (lead > 0 ? 25 : -25);
  }
  const onPath = [0, 0, 0, 0, 0, 0];
  for (const c of p.row) onPath[c] += 1;
  const rush = p.last ? 0.45 : Math.min(1, 0.55 + p.left / 40);
  return diff + campValue(b, p, me, onPath, rush) - b.deny * campValue(b, p, foe, onPath, rush);
}

interface Ctx { rules: Rules; b: BotParams; me: Seat }

/** `evaluate`, but when exactly one turn of the game is left it is played out, so the end is counted exactly. */
function settle(c: Ctx, p: Pos): number {
  if (!p.last || isOver(p)) return evaluate(c.b, p, c.me);
  const max = p.turn === c.me;
  let best = max ? -Infinity : Infinity;
  for (const m of movesOf(c.rules, p)) { const v = evaluate(c.b, m.next, c.me); if (max ? v > best : v < best) best = v; }
  return best;
}

/** The value for `me` when the opponent is to move in `p` and answers with their best turn. */
function afterReply(c: Ctx, p: Pos): number {
  let worst = Infinity;
  for (const m of movesOf(c.rules, p)) { const v = settle(c, m.next); if (v < worst) worst = v; }
  return worst;
}
/** The value of a turn of mine: averaged over the card that arrives next, then the best answer. */
function valueOf(c: Ctx, m: Move): number {
  const p = m.next;
  if (!c.b.reply || isOver(p)) return evaluate(c.b, p, c.me);
  if (p.left === 0) return afterReply(c, p);
  let sum = 0;
  for (let k = 0; k < 6; k++) if (p.deck[k] > 0) sum += (p.deck[k] / p.left) * afterReply(c, withCard(c.rules, p, k));
  return sum;
}
function bestMove(c: Ctx, p: Pos): { m: Move; v: number } {
  let best: Move | null = null; let bestV = -Infinity;
  for (const m of movesOf(c.rules, p)) { const v = valueOf(c, m); if (v > bestV + 1e-9) { bestV = v; best = m; } }
  return { m: best as Move, v: bestV };
}

function toIntent(view: GameView, m: Move): TurnIntent {
  const task = m.task < 0 ? null : view.tasks[m.task];
  return m.kind === 2 ? { t: 'pass', task } : { t: m.kind === 0 ? 'call' : 'lure', role: ROLES[m.role], task };
}

export function chooseIntent(rules: Rules, view: GameView, level: BotLevel, params: Partial<BotParams> = {}): Intent {
  if (view.phase !== 'play' || view.turn !== view.you) throw new Error('bot: not my move');
  const me = view.you;
  const p = toPos(view);
  const canLook = view.flipsLeft > 0 && view.deckLeft > 0;
  if (level === 'greedy') {
    let best: Move | null = null; let bestV = -Infinity; let bestCome = 0;
    for (const m of movesOf(rules, p)) {
      const points = m.next.score[me] - p.score[me];
      const come = m.kind === 0 ? Math.min(p.row.filter((r) => r === m.role).length, rules.callBase + p.home[me].filter((r) => r === m.role).length) : m.kind === 1 ? 1 : 0;
      const v = points * 10 + come;
      if (v > bestV) { bestV = v; best = m; bestCome = come; }
    }
    if (canLook && bestV < 10 && bestCome <= 1) return { t: 'flip' };
    return toIntent(view, best as Move);
  }
  const c: Ctx = { rules, b: { ...BOT_PARAMS, ...params }, me };
  const now = bestMove(c, p);
  if (canLook && c.b.look) {
    let sum = 0;
    for (let k = 0; k < 6; k++) if (p.deck[k] > 0) sum += (p.deck[k] / p.left) * bestMove(c, withCard(rules, p, k)).v;
    if (sum > now.v + c.b.lookCost) return { t: 'flip' };
  }
  return toIntent(view, now.m);
}

/** A uniformly random legal intent (the sim and the tests). */
export function randomIntent(rules: Rules, view: GameView, rnd: () => number): Intent {
  const legal = legalIntents(rules, view, view.you);
  return legal[Math.floor(rnd() * legal.length)];
}
