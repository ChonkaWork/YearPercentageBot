// The two bots (docs/PLAN.md 9). A bot sees only its own GameView, exactly like a phone, and answers with ONE intent
// at a time: call botStep again on the next view until it returns { t: 'ready', on: true }.
// «Стажер» (intern) is greedy. «Помічник менеджера» (assistant) is the manager with its finer habits switched off.
// «Регіональний менеджер» (manager) plans floors, values synergies, thins the deck,
// freezes, sells and orders the board. The weights below were tuned with scripts/balance.ts; do not retune by hand.
import { card, emp } from '../content/cards';
import { RULES } from '../shared/constants';
import type { BUnitSnap, GameView, Intent, Keyword, MyView, Unit } from '../shared/types';
import { runBattle } from '../engine/battle';

export type BotLevel = 'intern' | 'assistant' | 'manager';

const READY: Intent = { t: 'ready', on: true };
const KW_VALUE: Record<Keyword, number> = { taunt: 1, shield: 3, toxic: 4, overtime: 3, reborn: 3, cleave: 4 };

/** How much the manager likes an employee beyond its printed stats (ability value). */
export const ABILITY_VALUE: Record<string, number> = {
  pam_rec: 1.5, toby: 0, ryan_temp: 1, meredith: 0, phyllis: 1, roy: 1, oscar: 1.5, stanley: 1,
  jim: 2, kevin: 2, erin: 5, creed: 0, lonny: 2, gabe: 3, kelly: 2, andy: 1.5, jan: 3,
  dwight: 3, angela: 3, darryl: 1.5, holly: 6, ryan_corp: 2, bob_vance: 3, packer: 4, charles: 1, mose: 0,
  michael: 8, pam_art: 6, david: 3, hide: 5, karen: 0, prison_mike: 5, kevin_bar: 2,
  robert: 0, jo: 6, scarn: 0, chad: 0, dwight_mgr: 5, forklift: 3,
};
/** How much the manager wants a deck card, by round bucket [rounds 1-3, 4-6, 7+]. Negative = never. */
export const CARD_VALUE: Record<string, [number, number, number]> = {
  bonus: [6, 4, -1], client: [6, 5, -1], report: [6, 5, 2], petty: [5, 4, 2], invoice: [4, 3, -1], confroom: [5, 5, -1], wuphf: [4, 3, 2],
  training: [2, 3, 4], dundie: [2, 4, 5], sicknote: [2, 3, 4], pretzel: [3, 6, 6],
  reminder: [2, 3, 3], party: [3, 5, 6], deadline: [2, 3, 3], complaint: [1, 3, 3], firedrill: [4, 4, 2],
};
/** The round from which the manager goes to floor 2, 3, 4, 5. */
export const FLOOR_PLAN = [2, 4, 6, 8];

/** Knobs for the sim's experiments (scripts/balance.ts). The game always uses the defaults. */
export interface Tuning { floorPlan: number[]; cards: boolean; econFirst: number; order: boolean; shred: boolean; sell: boolean; cardCap: number; only: string[] | null }
/** «Помічник менеджера»: values staff like the manager, but is late with floors, hoards cards, never shreds or reorders. */
export const ASSISTANT_TUNING: Tuning = { floorPlan: [3, 5, 7, 9], cards: true, econFirst: 0, order: false, shred: false, sell: true, cardCap: 22, only: null };
export const DEFAULT_TUNING: Tuning = { floorPlan: FLOOR_PLAN, cards: true, econFirst: 3, order: true, shred: true, sell: true, cardCap: 11, only: null };

function printed(id: string, gold: boolean): number {
  const d = emp(id);
  const m = gold ? 2 : 1;
  let v = (d.atk + d.hp) * m + (ABILITY_VALUE[id] ?? 0) * m;
  for (const k of d.kw) v += KW_VALUE[k] + (k === 'overtime' || k === 'cleave' ? d.atk * 0.5 * m : 0);
  return v;
}
function copies(me: MyView, id: string): number { return me.board.filter((u) => !u.gold && u.id === id).length; }
function deptCount(me: MyView, id: string): number { const d = emp(id).dept; return me.board.filter((u) => emp(u.id).dept === d).length; }

/** What a market employee is worth to me now. */
function wantScore(me: MyView, id: string): number {
  const c = copies(me, id);
  let v = printed(id, false) + (c === 2 ? 12 : c === 1 ? 2.5 : 0);
  const d = emp(id);
  if (d.ab?.dept) v += me.board.filter((u) => emp(u.id).dept === d.ab!.dept).length * 1.2;
  if (d.ab?.fx === 'buffAllOthers') v += me.board.length;
  if (d.ab?.fx === 'buffOnePerDept') v += new Set(me.board.map((u) => emp(u.id).dept)).size;
  if (d.ab?.fx === 'doubleFired') v += me.board.filter((u) => emp(u.id).ab?.on === 'fired').length * 3;
  if (d.ab?.on === 'friendFired') v += 1;
  if (deptCount(me, id) === 0) v += 0.5;      // a new department switches on «Свої»
  return v;
}
/** What an employee on my board is worth (for selling the weakest). */
function keepScore(me: MyView, u: Unit): number {
  const d = emp(u.id);
  const m = u.gold ? 2 : 1;
  let v = u.atk + u.hp + (ABILITY_VALUE[u.id] ?? 0) * m;
  for (const k of u.kw) v += KW_VALUE[k] + (k === 'overtime' || k === 'cleave' ? u.atk * 0.5 : 0);
  if (d.ab?.on === 'hire') v -= (ABILITY_VALUE[u.id] ?? 0) * m;      // the hire effect is already spent
  if (!u.gold && copies(me, u.id) === 2) v += 6;
  return v;
}

function bestTarget(me: MyView, cardId: string): Unit | null {
  if (!me.board.length) return null;
  const c = card(cardId);
  const score = (u: Unit): number => {
    if (c.fx[0]?.fx === 'tempKwTarget') return u.kw.includes('shield') || u.temp.includes('shield') ? -1 : u.atk * 2 + u.hp;
    if (c.id === 'training') return u.hp * 2 + (u.kw.includes('overtime') || u.kw.includes('cleave') ? 8 : 0) + (u.kw.includes('shield') ? 4 : 0) - u.atk * 0.3;
    return u.atk + u.hp + (u.kw.includes('overtime') || u.kw.includes('cleave') ? 4 : 0) + (u.gold ? 2 : 0);
  };
  return [...me.board].sort((a, b) => score(b) - score(a))[0];
}

// ---------- «Стажер» ----------

function intern(v: GameView): Intent {
  const me = v.me;
  if (me.bonus) return { t: 'pick', option: 0 };
  if (me.hand.length && me.board.length) return { t: 'play', hand: 0, target: [...me.board].sort((a, b) => b.atk - a.atk)[0].uid };
  if (me.coins >= me.staffCost) {
    let best = -1;
    me.staff.forEach((id, i) => {
      if (!id) return;
      if (me.board.length >= RULES.boardMax && copies(me, id) < 2) return;
      if (best < 0 || emp(id).floor > emp(me.staff[best]!).floor) best = i;
    });
    if (best >= 0) return { t: 'buy', slot: best };
  }
  if (me.upCost !== null && me.coins >= me.upCost) return { t: 'up' };
  // a full board: swap the lowest-floor employee for a clearly higher one
  if (me.board.length >= RULES.boardMax && me.coins + RULES.sellValue >= me.staffCost) {
    const low = [...me.board].sort((a, b) => emp(a.id).floor - emp(b.id).floor || a.atk + a.hp - b.atk - b.hp)[0];
    if (!low.gold && me.staff.some((id) => id && emp(id).floor >= emp(low.id).floor + 2)) return { t: 'sell', uid: low.uid };
  }
  let pricey = -1;
  me.cards.forEach((id, i) => {
    if (!id || card(id).cost > me.coins) return;
    if (pricey < 0 || card(id).cost > card(me.cards[pricey]!).cost) pricey = i;
  });
  if (pricey >= 0) return { t: 'buyCard', slot: pricey };
  if (me.freeRefresh > 0 || me.coins >= RULES.refreshCost + me.staffCost) return { t: 'refresh' };
  return READY;
}

// ---------- «Регіональний менеджер» ----------

/** The board order the manager wants: hitters first, shield-givers next to the best bodies, summoners last. */
export function arrange(board: Unit[]): Unit[] {
  const fx = (u: Unit): string => emp(u.id).ab?.fx ?? '';
  const support = board.filter((u) => ['shieldNeighbors', 'shieldRight', 'buffRight'].includes(fx(u)) || (fx(u) === 'buffNeighbors' && emp(u.id).ab?.on === 'battleStart'));
  const summoners = board.filter((u) => fx(u) === 'summon' && emp(u.id).ab?.on === 'battleStart');
  const rest = board.filter((u) => !support.includes(u) && !summoners.includes(u));
  const lead = (u: Unit): number => u.atk + (u.kw.includes('cleave') ? 6 : 0) + (u.kw.includes('overtime') ? 4 : 0) + (u.kw.includes('shield') ? 2 : 0) + (emp(u.id).ab?.on === 'fired' ? 1 : 0);
  rest.sort((a, b) => lead(b) - lead(a));
  const out = [...rest];
  let at = 1;
  for (const s of support.sort((a, b) => (ABILITY_VALUE[b.id] ?? 0) - (ABILITY_VALUE[a.id] ?? 0))) {
    if (fx(s) === 'shieldRight' || fx(s) === 'buffRight') { out.splice(Math.max(0, Math.min(at - 1, out.length)), 0, s); at += 2; }
    else { out.splice(Math.min(at, out.length), 0, s); at += 2; }
  }
  return [...out, ...summoners];
}

function asUnits(b: BUnitSnap[]): Unit[] { return b.map((u) => ({ ...u, kw: [...u.kw], temp: [] })); }

/** Picks the better of a few candidate orders by playing short series against the board the partner fielded last. */
function chooseOrder(v: GameView): Unit[] {
  const me = v.me;
  const seedBase = v.round * 1000003 + me.board.reduce((a, u) => a + u.uid * 31 + u.atk * 7 + u.hp, 0);   // same board, same answer: no move loops
  const cands: Unit[][] = [arrange(me.board), [...me.board], [...me.board].sort((a, b) => b.atk - a.atk), [...me.board].sort((a, b) => b.hp - a.hp)];
  if (!v.opp.board.length || me.board.length < 2) return cands[0];
  const foe = asUnits(v.opp.board);
  let best = cands[0], bestScore = -Infinity;
  cands.forEach((c, ci) => {
    let score = 0;
    for (let i = 0; i < 12; i++) {
      const r = runBattle({ round: v.round, seed: seedBase + i * 7919, boards: [c, foe], floors: [me.floor, v.opp.floor], health: [30, 30], events: [[], []], uidFrom: 100000 }).record;
      score += r.winner === 0 ? r.damage : r.winner === 1 ? -r.damage : 0;
    }
    score -= ci * 0.01;                       // prefer the earlier candidate on a tie
    if (score > bestScore) { bestScore = score; best = c; }
  });
  return best;
}

function manager(v: GameView, T: Tuning): Intent {
  const me = v.me;
  const bucket = v.round <= 3 ? 0 : v.round <= 6 ? 1 : 2;
  if (me.bonus) {
    let bi = 0;
    me.bonus.forEach((id, i) => { if (wantScore(me, id) > wantScore(me, me.bonus![bi])) bi = i; });
    return { t: 'pick', option: bi };
  }
  if (me.hand.length && me.board.length) {
    const t = bestTarget(me, me.hand[0]);
    if (t) return { t: 'play', hand: 0, target: t.uid };
  }
  // floors on schedule, or when it is nearly free
  if (me.upCost !== null && me.coins >= me.upCost && (v.round >= T.floorPlan[me.floor - 1] || me.upCost <= 1) && (me.board.length >= 2 || me.coins - me.upCost >= me.staffCost)) return { t: 'up' };

  const owned = me.deck.length + me.discard.length + me.played.length + me.hand.length;
  const cards = !T.cards ? [] : me.cards.map((id, i) => ({ id, i })).filter((o): o is { id: string; i: number } => !!o.id && (!T.only || T.only.includes(o.id)))
    .map((o) => ({ ...o, w: (CARD_VALUE[o.id]?.[bucket] ?? 0) + (card(o.id).dept && me.board.some((u) => emp(u.id).dept === card(o.id).dept) ? 1 : 0) }))
    .filter((o) => o.w >= 4 && card(o.id).cost <= me.coins).sort((a, b) => b.w - a.w);
  // economy before staff in the first rounds (once a round), if the experiment asks for it
  if (v.round <= T.econFirst && cards.length && card(cards[0].id).kind === 'coin' && cards[0].w >= 4 && me.board.length >= 1 && me.deck.every((id) => card(id).cost === 0)) return { t: 'buyCard', slot: cards[0].i };

  // employees
  const offers = me.staff.map((id, i) => ({ id, i })).filter((o): o is { id: string; i: number } => !!o.id).map((o) => ({ ...o, w: wantScore(me, o.id) })).sort((a, b) => b.w - a.w);
  const full = me.board.length >= RULES.boardMax;
  const weakest = [...me.board].sort((a, b) => keepScore(me, a) - keepScore(me, b))[0];
  const top = offers[0];
  if (top && me.coins >= me.staffCost) {
    if (!full || copies(me, top.id) >= 2) return { t: 'buy', slot: top.i };
    if (T.sell && weakest && me.coins + RULES.sellValue >= me.staffCost && top.w > keepScore(me, weakest) + 3) return { t: 'sell', uid: weakest.uid };
  }
  if (T.sell && top && full && weakest && me.coins + RULES.sellValue >= me.staffCost && me.coins < me.staffCost && top.w > keepScore(me, weakest) + 3) return { t: 'sell', uid: weakest.uid };

  // deck cards
  if (cards.length && owned < T.cardCap) return { t: 'buyCard', slot: cards[0].i };

  // the shredder: spam first, then (from round 5) a plain coffee when better cards carry the deck
  if (T.shred && !me.shredded && me.coins >= RULES.shredCost) {
    const spam = me.played.indexOf('spam');
    if (spam >= 0) return { t: 'shred', from: 'played', index: spam };
  }

  // look for more
  const need = Math.max(RULES.refreshCost, RULES.refreshCost + me.staffCost - (full ? RULES.sellValue : 0));
  if (me.freeRefresh > 0 && me.coins >= me.staffCost) return { t: 'refresh' };
  if (me.coins >= need) return { t: 'refresh' };

  // keep a market that holds something I want and cannot pay for
  const wantFreeze = !!top && me.coins < me.staffCost && (copies(me, top.id) >= 2 || top.w >= 14 + v.round);
  if (wantFreeze !== me.frozen) return { t: 'freeze', on: wantFreeze };

  // order the board, one move at a time
  const order = T.order ? chooseOrder(v) : me.board;
  for (let i = 0; i < order.length; i++) if (me.board[i].uid !== order[i].uid) return { t: 'move', uid: order[i].uid, to: i };
  return READY;
}

/** The next intent of a bot in the recruit phase. Outside it: start, watch the battle, play again. */
export function botStep(v: GameView, level: BotLevel, tuning: Tuning = DEFAULT_TUNING): Intent {
  if (v.phase === 'setup') return { t: 'start', on: true };
  if (v.battle) return { t: 'seen' };
  if (v.phase === 'done') return { t: 'again', on: true };
  if (v.me.ready) return READY;
  return level === 'intern' ? intern(v) : manager(v, level === 'assistant' ? ASSISTANT_TUNING : tuning);
}
