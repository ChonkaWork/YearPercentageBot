// The two bots of «Кубик масла» (docs/PLAN.md 7). Pure and deterministic: the same table gives the same intent.
// greedy «Кухарчук Стьопа»: counts only his own coins, buys whatever pays back soon, builds as soon as he can.
// smart  «Шеф Соломія»: weighs every throw as "mine minus yours", and buys by a race estimate:
//        how many rounds until each of us can pay for all five upgrades.
import type { BotLevel, CardDef, Content, GameState, Intent, LandmarkId, Seat } from '../shared/types.ts';
import { buildProblem, buyProblem, hasMark, markPrice, type Table } from '../engine/engine.ts';
import { deltasBySum, THROWS } from '../engine/odds.ts';

/** What a bot looks at. GameState and GameView both fit. */
export type BotTable = Table & Pick<GameState, 'phase' | 'turn' | 'step' | 'dice' | 'rethrown' | 'extra' | 'supply'>;

export interface SmartParams {
  oppW: number;        // a throw is worth my coins minus oppW x the opponent's coins
  slot: number;        // what the buy of an extra turn is worth, in coins
  raceW: number;       // buying: minimise myRounds - raceW x theirRounds
  cardCostW: number;   // a card's price counts this many times in the race estimate (above 1 = buys fewer cards)
  minRate: number;     // floor for the income per round in the race estimate
  purse: number;       // incomes are estimated as if each purse held this share of what it holds now (lures and fines)
}
export const SMART: SmartParams = { oppW: 0.7, slot: 1.5, raceW: 0.4, cardCostW: 1.5, minRate: 0.6, purse: 0.5 };

export interface GreedyParams { payback: number }      // buys a card when it pays for itself within this many rounds
export const GREEDY: GreedyParams = { payback: 9 };

const other = (s: Seat): Seat => (s === 0 ? 1 : 0);

interface ThrowModel {
  mode: 1 | 2;                    // the dice count to throw
  fresh: number;                  // what a new throw is worth (best count, no second throw after it)
  value: (dice: number[]) => number;   // what a throw on the table is worth
  ev: [number, number];           // expected coin change of both seats for one whole turn's throwing
  turns: number;                  // turns per round this seat gets (extra turns from doubles)
}

/** How `roller` should throw on table `t`, and what it brings. `w` = weight of the opponent's coins. */
function throwModel(c: Content, t: Table, roller: Seat, w: number, slot: number, canExtra: boolean, canRethrow: boolean): ThrowModel {
  const opp = other(roller);
  const by = deltasBySum(c, t, roller);
  const worth = (sum: number): number => by[sum][roller] - w * by[sum][opp];
  const modes: (1 | 2)[] = hasMark(t, roller, 'stove') ? [1, 2] : [1];
  const plain: Record<number, number> = {};
  const mean: Record<number, [number, number]> = {};
  for (const m of modes) {
    let v = 0; const e: [number, number] = [0, 0];
    for (const th of THROWS[m]) { v += th.p * worth(th.sum); e[0] += th.p * by[th.sum][0]; e[1] += th.p * by[th.sum][1]; }
    plain[m] = v; mean[m] = e;
  }
  const extraOn = canExtra && hasMark(t, roller, 'table');
  const turnBonus = extraOn ? Math.max(...modes.map((m) => plain[m])) + slot : 0;
  const withBonus = (m: 1 | 2): number => plain[m] + (m === 2 ? turnBonus / 6 : 0);
  let freshMode: 1 | 2 = modes[0];
  for (const m of modes) if (withBonus(m) > withBonus(freshMode)) freshMode = m;
  const fresh = withBonus(freshMode);
  const value = (dice: number[]): number =>
    worth(dice.reduce((a, b) => a + b, 0)) + (dice.length === 2 && dice[0] === dice[1] ? turnBonus : 0);

  if (!canRethrow) return { mode: freshMode, fresh, value, ev: mean[freshMode], turns: 1 + (extraOn && freshMode === 2 ? 1 / 6 : 0) };
  // One more throw is allowed: keep a throw only when it beats a fresh one.
  let best: 1 | 2 = modes[0], bestV = -Infinity;
  const evOf: Record<number, [number, number]> = {};
  for (const m of modes) {
    let v = 0; const e: [number, number] = [0, 0];
    for (const th of THROWS[m]) {
      const keep = value(th.dice) >= fresh;
      v += th.p * (keep ? value(th.dice) : fresh);
      const d = keep ? by[th.sum] : mean[freshMode];
      e[0] += th.p * d[0]; e[1] += th.p * d[1];
    }
    evOf[m] = e;
    if (v > bestV) { bestV = v; best = m; }
  }
  return { mode: best, fresh, value, ev: evOf[best], turns: 1 + (extraOn && best === 2 ? 1 / 6 : 0) };
}

/** Expected coins per round (one turn each) for both seats. */
export function incomeRates(c: Content, t: Table, p: SmartParams = SMART): [number, number] {
  const full: Table = { coins: [Math.floor(p.purse * t.coins[0]), Math.floor(p.purse * t.coins[1])], cards: t.cards, marks: t.marks };
  const m0 = throwModel(c, full, 0, p.oppW, p.slot, true, hasMark(t, 0, 'recipe'));
  const m1 = throwModel(c, full, 1, p.oppW, p.slot, true, hasMark(t, 1, 'recipe'));
  return [m0.turns * m0.ev[0] + m1.turns * m1.ev[0], m0.turns * m0.ev[1] + m1.turns * m1.ev[1]];
}

/** Rounds until `seat` can have paid for every upgrade it still lacks. */
function roundsToWin(c: Content, t: Table, seat: Seat, rate: number, p: SmartParams, debt = 0): number {
  let need = 0, unbuilt = 0;
  for (const m of c.landmarks) if (!t.marks[seat].includes(m.id)) { need += markPrice(c, t, seat, m.id); unbuilt += 1; }
  return Math.max(unbuilt, 0.5 + Math.max(0, need + debt - t.coins[seat]) / Math.max(rate, p.minRate));
}

function withCard(t: Table, seat: Seat, d: CardDef): Table {
  const cards: Table['cards'] = [{ ...t.cards[0] }, { ...t.cards[1] }];
  cards[seat][d.id] = (cards[seat][d.id] ?? 0) + 1;
  const coins: [number, number] = [t.coins[0], t.coins[1]];
  coins[seat] -= d.cost;
  return { coins, cards, marks: t.marks };
}
function withMark(c: Content, t: Table, seat: Seat, id: LandmarkId): Table {
  const marks: Table['marks'] = [t.marks[0].slice(), t.marks[1].slice()];
  marks[seat].push(id);
  const coins: [number, number] = [t.coins[0], t.coins[1]];
  coins[seat] -= markPrice(c, t, seat, id);
  return { coins, cards: t.cards, marks };
}

function smartBuy(c: Content, t: BotTable, seat: Seat, p: SmartParams): Intent {
  if (!buildProblem(c, t, seat, 'star')) return { t: 'build', mark: 'star' };
  const opp = other(seat);
  const score = (after: Table, debt: number): number => {
    const r = incomeRates(c, after, p);
    return roundsToWin(c, after, seat, r[seat], p, debt) - p.raceW * roundsToWin(c, after, opp, r[opp], p);
  };
  let best: Intent = { t: 'pass' };
  let bestScore = score(t, 0);
  for (const m of c.landmarks) {
    if (buildProblem(c, t, seat, m.id)) continue;
    const s = score(withMark(c, t, seat, m.id), 0) - 1e-6;          // on a tie an upgrade beats a card and a pass
    if (s < bestScore) { bestScore = s; best = { t: 'build', mark: m.id }; }
  }
  for (const d of c.cards) {
    if (buyProblem(c, t, seat, d.id)) continue;
    const s = score(withCard(t, seat, d), d.cost * (p.cardCostW - 1));
    if (s < bestScore) { bestScore = s; best = { t: 'buy', card: d.id }; }
  }
  return best;
}

function greedyBuy(c: Content, t: BotTable, seat: Seat, g: GreedyParams): Intent {
  let mark: LandmarkId | null = null, markCost = -1;
  for (const m of c.landmarks) if (!buildProblem(c, t, seat, m.id) && m.cost > markCost) { mark = m.id; markCost = m.cost; }
  if (mark) return { t: 'build', mark };
  const selfish: SmartParams = { ...SMART, oppW: 0, slot: 0 };
  const now = incomeRates(c, t, selfish)[seat];
  let best: Intent = { t: 'pass' }, bestRatio = 1 / g.payback;
  for (const d of c.cards) {
    if (buyProblem(c, t, seat, d.id)) continue;
    const ratio = (incomeRates(c, withCard(t, seat, d), selfish)[seat] - now) / d.cost;
    if (ratio > bestRatio + 1e-9) { bestRatio = ratio; best = { t: 'buy', card: d.id }; }
  }
  return best;
}

/** One legal intent for `seat`, which must be the seat to move in phase 'play'. */
export function chooseIntent(c: Content, t: BotTable, seat: Seat, level: BotLevel, params?: Partial<SmartParams & GreedyParams>): Intent {
  const smart = level === 'smart';
  const p: SmartParams = smart ? { ...SMART, ...params } : { ...SMART, oppW: 0, slot: 0 };
  if (t.step === 'buy') return smart ? smartBuy(c, t, seat, p) : greedyBuy(c, t, seat, { ...GREEDY, ...params });
  const canRethrow = hasMark(t, seat, 'recipe') && !t.rethrown;
  if (t.step === 'roll') {
    const m = throwModel(c, t, seat, p.oppW, p.slot, !t.extra, canRethrow);
    return { t: 'roll', dice: m.mode };
  }
  // step 'decide': a throw is on the table and may be replaced once
  const m = throwModel(c, t, seat, p.oppW, p.slot, !t.extra, false);
  return m.value(t.dice) >= m.fresh ? { t: 'keep' } : { t: 'roll', dice: m.mode };
}
