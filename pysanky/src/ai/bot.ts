// The two bots of «Яйце-райце» (docs/PLAN.md 8). Both decide from a GameView, so they know exactly what a player
// at that seat knows: no deck order, no blind reserves of the other seat. Deterministic: the same view gives the same intent.
import {
  COLORS, TOKENS,
  type BotLevel, type CardDef, type CardId, type Color, type ColorCount, type GameView, type Intent, type PlayerView, type Tier, type Token, type TokenCount,
} from '../shared/types.ts';
import { priceOf, tokenCount } from '../engine/cost.ts';
import { cardDef, type Content } from '../engine/engine.ts';

/** Weights of the strong bot. The defaults are the shipped ones; the sim overrides them for experiments. */
export interface BotParams {
  point: number;        // value of one point of renown
  discount: number;     // value of one useful discount at the start of the game
  patron: number;       // weight of the progress towards a patron
  second: number;       // how much the second-best plan counts when choosing tokens
  denyAt: number;       // reserve a card the opponent can buy next turn if it has at least this many points
  waxValue: number;     // value of a wax token in hand
  reach: number;        // a patron counts only when at most this many pysanky are missing
  steep: number;        // how fast a patron's pull grows as it gets closer
}
export const BOT_PARAMS: BotParams = { point: 8, discount: 11, patron: 2.5, second: 0.7, denyAt: 3, waxValue: 2, reach: 99, steep: 1 };

interface Ctx { c: Content; v: GameView; me: PlayerView; opp: PlayerView; cards: CardDef[]; mine: CardDef[] }

function ctxOf(c: Content, v: GameView): Ctx {
  const me = v.players[v.you];
  const opp = v.players[v.you === 0 ? 1 : 0];
  const cards: CardDef[] = [];
  for (const row of v.rows) for (const id of row) if (id) cards.push(cardDef(c, id));
  const mine = me.reserved.filter((r) => r.card !== null).map((r) => cardDef(c, r.card as CardId));
  return { c, v, me, opp, cards, mine };
}

function canReserve(x: Ctx): boolean { return x.me.reserved.length < x.c.rules.reserveLimit; }
function firstDeck(v: GameView): Tier | null {
  for (const t of [1, 2, 3] as Tier[]) if (v.deckLeft[t - 1] > 0) return t;
  return null;
}

/** Turns of token taking needed to cover `missing`, given the bank: three different a turn, or a pair. */
function turnsFor(missing: ColorCount, bank: TokenCount, pairMin: number): number {
  let total = 0;
  let worst = 0;
  for (const col of COLORS) {
    const m = missing[col];
    if (m === 0) continue;
    total += m;
    const perTurn = bank[col] >= pairMin ? 1.5 : 1;                // a pair now and then
    const reach = m > bank[col] ? m + (m - bank[col]) * 2 : m;     // not enough in the bank: wait for it to come back
    worst = Math.max(worst, reach / perTurn);
  }
  return Math.max(Math.ceil(total / 3), Math.ceil(worst));
}

// ---------- discards (both bots) ----------

/**
 * Gives back `n` tokens: those that the cards in `keep` need least. With `unblock`, colours the bank has run out of go first:
 * two players who each hold what the other needs would otherwise take and return the same jars for ever.
 */
function discardFor(x: Ctx, n: number, keep: CardDef[], unblock = false): Intent {
  const have = { ...x.me.tokens };
  const want: Record<Token, number> = { yellow: 0, red: 0, green: 0, blue: 0, black: 0, wax: 99 };
  keep.forEach((card, i) => { for (const col of COLORS) want[col] += Math.max(0, card.cost[col] - x.me.discounts[col]) / (i + 1); });
  const out: Token[] = [];
  for (let k = 0; k < n; k++) {
    let best: Token | null = null;
    let bestScore = -Infinity;
    for (const t of TOKENS) {
      if (have[t] <= 0) continue;
      const score = have[t] - want[t] * 2 + (t === 'wax' ? -50 : 0) + (unblock && x.v.bank[t] === 0 ? 3 : 0);   // most surplus first, wax last
      if (score > bestScore) { bestScore = score; best = t; }
    }
    if (!best) break;
    have[best] -= 1;
    out.push(best);
  }
  return { t: 'discard', tokens: out };
}

// ---------- greedy: buys what it can, otherwise saves for the nearest card ----------

function greedy(x: Ctx): Intent {
  const { c, v, me } = x;
  const all = x.cards.concat(x.mine);
  const priced = all.map((card) => ({ card, price: priceOf(card, me.discounts, me.tokens) }));
  if (v.pending > 0) {
    const near = priced.slice().sort((a, b) => a.price.short - b.price.short).slice(0, 2).map((p) => p.card);
    return discardFor(x, v.pending, near, true);
  }
  const can = priced.filter((p) => p.price.affordable);
  if (can.length > 0) {
    can.sort((a, b) => b.card.points - a.card.points || b.card.tier - a.card.tier || tokenCount(a.price.pay) - tokenCount(b.price.pay) || (a.card.id < b.card.id ? -1 : 1));
    return { t: 'buy', card: can[0].card.id };
  }
  // a full hand and still nothing to buy: put the nearest card aside, the wax will help
  const stuck = tokenCount(me.tokens) >= c.rules.handLimit - 1;
  // the nearest card: fewest missing tokens, then more points
  priced.sort((a, b) => a.price.short - b.price.short || b.card.points - a.card.points || (a.card.id < b.card.id ? -1 : 1));
  const avail = COLORS.filter((col) => v.bank[col] > 0);
  if (stuck && canReserve(x) && v.bank.wax > 0) {
    const onTable = priced.find((p) => x.cards.includes(p.card));
    if (onTable) return { t: 'reserve', card: onTable.card.id };
  }
  if (avail.length > 0 && priced.length > 0) {
    const target = priced[0];
    const miss = COLORS.filter((col) => target.price.missing[col] > 0 && v.bank[col] > 0);
    if (miss.length === 1 && target.price.missing[miss[0]] >= 2 && v.bank[miss[0]] >= c.rules.pairMin) return { t: 'take', colors: [miss[0], miss[0]] };
    const max = c.rules.takeDifferent;
    const pick: Color[] = miss.slice(0, max);
    for (const p of priced.slice(1)) for (const col of COLORS) if (pick.length < max && p.price.missing[col] > 0 && v.bank[col] > 0 && !pick.includes(col)) pick.push(col);
    for (const col of avail) if (pick.length < max && !pick.includes(col)) pick.push(col);
    return { t: 'take', colors: pick };
  }
  if (avail.length > 0) return { t: 'take', colors: avail.slice(0, c.rules.takeDifferent) };
  if (canReserve(x)) {
    if (priced.length > 0 && x.cards.length > 0) {
      const onTable = priced.filter((p) => x.cards.includes(p.card));
      return { t: 'reserve', card: onTable[0].card.id };
    }
    const deck = firstDeck(v);
    if (deck) return { t: 'draw', tier: deck };
  }
  return { t: 'pass' };
}

// ---------- strong: plans purchases towards patrons and points ----------

interface Plan { card: CardDef; reserved: boolean; value: number; turns: number; score: number; missing: ColorCount; short: number; affordable: boolean }

/** How much a new discount of `col` is worth to `p`: what the visible cards and the patrons still ask of it. */
function discountWorth(x: Ctx, p: PlayerView, col: Color, P: BotParams): number {
  const { c, v } = x;
  const progress = Math.min(1, Math.max(p.points, 0) / c.rules.target);
  let demand = 0;
  for (const card of x.cards.concat(p === x.me ? x.mine : [])) {
    const left = card.cost[col] - p.discounts[col];
    if (left > 0) demand += (card.points + 1) * Math.min(left, 2) / (card.tier + 2);
  }
  let worth = P.discount * (1 - 0.75 * progress) * (0.45 + Math.min(1, demand / 6) * 0.55);
  for (const id of v.patrons) {
    const pat = c.patrons.find((q) => q.id === id);
    if (!pat || pat.need[col] <= p.discounts[col]) continue;
    let left = 0;
    for (const k of COLORS) left += Math.max(0, pat.need[k] - p.discounts[k]);
    if (left > P.reach) continue;                                    // too far away to plan for
    worth += P.patron * P.point * pat.points / Math.pow(left + 0.5, P.steep);
  }
  return worth;
}

function plansOf(x: Ctx, P: BotParams): Plan[] {
  const { c, v, me } = x;
  const worth = {} as Record<Color, number>;
  for (const col of COLORS) worth[col] = discountWorth(x, me, col, P);
  const plans: Plan[] = [];
  const add = (card: CardDef, reserved: boolean): void => {
    const price = priceOf(card, me.discounts, me.tokens);
    let value = card.points * P.point + worth[card.color];
    if (me.points + card.points >= c.rules.target) value += 1000;                 // this card wins or starts the last round
    // a patron that this card brings at once
    for (const id of v.patrons) {
      const pat = c.patrons.find((q) => q.id === id);
      if (!pat) continue;
      let left = 0;
      for (const k of COLORS) left += Math.max(0, pat.need[k] - me.discounts[k] - (k === card.color ? 1 : 0));
      if (left === 0 && pat.need[card.color] > me.discounts[card.color]) {
        value += pat.points * P.point * 0.5;
        if (me.points + card.points + pat.points >= c.rules.target) value += 1000;
      }
    }
    const turns = price.affordable ? 0 : turnsFor(price.missing, v.bank, c.rules.pairMin);
    const paid = tokenCount(price.pay) + price.short;
    const score = value / (turns + 1) - paid * 0.35 - price.pay.wax * P.waxValue + (reserved ? 1.5 : 0);
    plans.push({ card, reserved, value, turns, score, missing: price.missing, short: price.short, affordable: price.affordable });
  };
  for (const card of x.cards) add(card, false);
  for (const card of x.mine) add(card, true);
  plans.sort((a, b) => b.score - a.score || (a.card.id < b.card.id ? -1 : 1));
  return plans;
}

/** The card the opponent would most like to buy next turn, with its points, if it can afford it now. */
function threat(x: Ctx): { card: CardDef; wins: boolean } | null {
  const { c, v, opp } = x;
  let best: { card: CardDef; wins: boolean } | null = null;
  for (const card of x.cards) {
    if (!priceOf(card, opp.discounts, opp.tokens).affordable) continue;
    let gain = card.points;
    for (const id of v.patrons) {
      const pat = c.patrons.find((q) => q.id === id);
      if (pat && COLORS.every((k) => opp.discounts[k] + (k === card.color ? 1 : 0) >= pat.need[k])) { gain += pat.points; break; }
    }
    const wins = opp.points + gain >= c.rules.target;
    if (!best || (wins && !best.wins) || (wins === best.wins && card.points > best.card.points)) best = { card, wins };
  }
  return best;
}

function strong(x: Ctx, P: BotParams): Intent {
  const { c, v, me } = x;
  const plans = plansOf(x, P);
  if (v.pending > 0) return discardFor(x, v.pending, plans.slice(0, 3).map((p) => p.card));

  const buyable = plans.filter((p) => p.affordable);
  const winning = buyable.find((p) => p.value >= 1000);
  if (winning) return { t: 'buy', card: winning.card.id };

  // deny: the opponent is about to win with a card I can take away
  const th = threat(x);
  if (th && th.wins && canReserve(x)) return { t: 'reserve', card: th.card.id };

  const best = plans[0];
  if (best && best.affordable) return { t: 'buy', card: best.card.id };

  const held = tokenCount(me.tokens);
  const room = c.rules.handLimit - held;
  const avail = COLORS.filter((col) => v.bank[col] > 0);

  if (best) {
    // reserve the plan when it is precious and the opponent can snatch it, or when only wax can finish it
    const oppPrice = priceOf(best.card, x.opp.discounts, x.opp.tokens);
    const blocked = COLORS.some((col) => best.missing[col] > v.bank[col]);
    const precious = best.card.points >= P.denyAt || best.value >= 1000;
    if (!best.reserved && canReserve(x) && ((precious && oppPrice.short <= 1) || (blocked && v.bank.wax > 0 && best.short <= 3) || (room <= 0 && v.bank.wax > 0))) {
      return { t: 'reserve', card: best.card.id };
    }
  }

  // tokens: the take that brings the best plans closest
  if (avail.length > 0) {
    const top = plans.filter((p) => !p.affordable).slice(0, 3);
    const weight = [1, P.second, P.second * P.second];
    let bestTake: Color[] | null = null;
    let bestScore = -Infinity;
    const consider = (cols: Color[]): void => {
      let score = 0;
      top.forEach((p, i) => {
        const left = { ...p.missing };
        let covered = 0;
        for (const col of cols) if (left[col] > 0) { left[col] -= 1; covered += 1; }
        const done = p.short - covered === 0 ? 0.6 : 0;
        score += weight[i] * p.score * (covered / Math.max(1, p.short) + done);
      });
      score += cols.length * 0.05;                                             // a spare token is still a token
      const over = Math.max(0, held + cols.length - c.rules.handLimit);
      score -= over * 0.5;
      if (score > bestScore) { bestScore = score; bestTake = cols; }
    };
    const n = avail.length;
    const most = Math.min(n, c.rules.takeDifferent);
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        for (let d = b + 1; d < n; d++) if (most >= 3) consider([avail[a], avail[b], avail[d]]);
        if (most === 2) consider([avail[a], avail[b]]);
      }
      if (most === 1) consider([avail[a]]);
      if (v.bank[avail[a]] >= c.rules.pairMin) consider([avail[a], avail[a]]);
    }
    // when the hand is full and nothing useful is left to take, buy something small instead of juggling tokens
    if (room <= 0 && buyable.length > 0) return { t: 'buy', card: buyable[0].card.id };
    if (bestTake) return { t: 'take', colors: bestTake };
  }
  if (buyable.length > 0) return { t: 'buy', card: buyable[0].card.id };
  if (canReserve(x)) {
    const onTable = plans.find((p) => !p.reserved);
    if (onTable) return { t: 'reserve', card: onTable.card.id };
    const deck = firstDeck(v);
    if (deck) return { t: 'draw', tier: deck };
  }
  return { t: 'pass' };
}

/** One legal intent for the seat `view.you`, which must be the seat to move. */
export function chooseIntent(c: Content, view: GameView, level: BotLevel, params: Partial<BotParams> = {}): Intent {
  const x = ctxOf(c, view);
  return level === 'greedy' ? greedy(x) : strong(x, { ...BOT_PARAMS, ...params });
}

/** A uniformly random legal intent; `legal` comes from engine.legalIntents. For the sim and for tests. */
export function randomIntent(view: GameView, legal: Intent[], rnd: () => number): Intent {
  if (view.pending > 0) {
    const have: Token[] = [];
    const me = view.players[view.you];
    for (const t of TOKENS) for (let i = 0; i < me.tokens[t]; i++) have.push(t);
    const out: Token[] = [];
    for (let k = 0; k < view.pending; k++) out.push(have.splice(Math.floor(rnd() * have.length), 1)[0]);
    return { t: 'discard', tokens: out };
  }
  if (legal.length === 0) return { t: 'pass' };
  return legal[Math.floor(rnd() * legal.length)];
}
