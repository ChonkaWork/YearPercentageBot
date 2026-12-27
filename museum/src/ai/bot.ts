// The partner bot (docs/PLAN.md 8.2). It decides from the view of its own seat, so it knows exactly what a person in its place
// knows, and it only ever acts for its own seat. Deterministic, a few hundred microseconds a decision.
//   chooseIntent(view)  its next intent when it is on turn
//   chooseToss(view)    a card it wants to toss to the caretaker on turn, or null
//   wantsHelp(view)     on its own turn: a card in the partner's hand that would make a real difference now, or null
// Everything is measured in one currency: 1 = one strength well spent.
import { cardOf, needsChoice, RULES } from '../content/cards.ts';
import { eventDeck, eventOf } from '../content/events.ts';
import { exhibitOf, poolOf } from '../content/exhibits.ts';
import { costNow, exhibitAt, rulesFor, waysToPlay, type Way } from '../engine/rules.ts';
import { HALLS, other, SPOTS } from '../shared/types.ts';
import type { Act, Card, CardId, Effect, GameView, Hall, Intent, NightRules, PlayerView, Seat, Spot } from '../shared/types.ts';

export interface BotParams {
  fear: number;                 // how much disorder hurts
  ahead: number;                // how many danger phases it looks ahead when it judges a hall
  stay: number;                 // for how many turns an exhibit that is not dealt with is expected to go on
  focus: number;                // > 1: it prefers to finish one exhibit to starting two
  next: number;                 // the harm expected from the one who sleeps behind it
  coin: number;                 // a coin early in the night
  tidy: number;                 // a tidied disorder when a card is bought
  draw: number;                 // a card drawn, in average cards
  gift: number;                 // discount on what the partner gets later
  pep: number;                  // one pep
  tossMin: number;              // how much better a toss has to be than keeping the card
}
/** The partner, and the «sensible player» of docs/BALANCE.md: finishes what it has begun and looks a turn or two ahead. */
export const BOT: BotParams = { fear: 3.6, ahead: 1.4, stay: 3, focus: 1.2, next: 0.55, coin: 0.8, tidy: 1.7, draw: 1.1, gift: 0.9, pep: 0.7, tossMin: -0.2 };
/** The strongest weights found (docs/BALANCE.md 5): looks further ahead and buys less. Used for the hints of night 1, and to see
 *  how much room there is above the partner. */
export const SHARP: BotParams = { fear: 2.1, ahead: 2.8, stay: 2.2, focus: 0.9, next: 0.7, coin: 0.5, tidy: 3, draw: 1.1, gift: 0.6, pep: 1.07, tossMin: 0.3 };

type Mess = Record<Hall, number>;
type Halls = Record<Hall, number>;
const zero = (): Halls => ({ nature: 0, antiq: 0, home: 0 });

/** Everything about the table that the decisions share, worked out once per decision. */
interface Sit { v: GameView; p: BotParams; r: NightRules; flow: Halls; turnsLeft: number; coin: number; tidy: number; me: Seat }

/** Disorder an act brings to each hall on average, and what else it costs. */
function actFlow(a: Act, here: Hall | null, into: Halls, w: number): void {
  if (a.k !== 'mess') return;
  if (a.where === 'here') { if (here) into[here] += a.n * w; }
  else if (a.where === 'all') for (const h of HALLS) into[h] += a.n * w;
  else if (a.where === 'tidiest' || a.where === 'awake') for (const h of HALLS) into[h] += a.n * w * (a.where === 'awake' ? 0.8 : 1 / 3);
  else into[a.where] += a.n * w;
}
/** What an act other than disorder costs the two each turn. */
function nuisance(a: Act, s: { v: GameView; p: BotParams; coin: number }): number {
  switch (a.k) {
    case 'mess': return 0;
    case 'coin': return -a.n * s.coin;
    case 'str': return -a.n;
    case 'drop': return a.n * 1.2;
    case 'rest': return a.where === 'here' ? 0.8 : 0.7 * SPOTS.filter((x) => (exhibitAt(s.v, x)?.put ?? 0) > 0).length + 0.4;
    case 'pep': return -a.n * s.p.pep * (a.who === 'both' ? 2 : 1);
  }
}

function strOf(c: CardId, awake: number): number {
  const sum = (l: readonly Effect[] | undefined): number => (l ?? []).reduce((n, e) => n + (e.k === 'str' ? e.n : e.k === 'strPer' ? awake : 0), 0);
  const d = cardOf(c); return Math.max(sum(d.effects), sum(d.or));
}
function coinOf(c: CardId): number {
  const sum = (l: readonly Effect[] | undefined): number => (l ?? []).reduce((n, e) => n + (e.k === 'coin' ? e.n : 0), 0);
  const d = cardOf(c); return Math.max(sum(d.effects), sum(d.or));
}
const owned = (p: PlayerView): CardId[] => [...p.deck, ...p.hand.map((c) => c.c), ...p.played.map((c) => c.c), ...p.discard.map((c) => c.c)];
const mean = (a: readonly number[]): number => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);

function situation(v: GameView, p: BotParams): Sit {
  const r = rulesFor(v); const flow = zero();
  for (const h of HALLS) { const e = v.halls[h].awake; if (e) for (const a of exhibitOf(e.id).acts) actFlow(a, h, flow, 1); }
  if (v.roam) for (const h of HALLS) for (const a of exhibitOf(v.roam.id).acts) actFlow(a, h, flow, HALLS.indexOf(h) === (HALLS.indexOf(v.roam.hall) + 1) % 3 ? 0.6 : 0.3);
  const events = v.events.left.length > 0 ? v.events.left : eventDeck(r, true);
  for (const id of events) for (const a of eventOf(id).acts) actFlow(a, null, flow, 1 / events.length);
  if (v.turnNo >= RULES.dawn - 2) for (const h of HALLS) flow[h] += 1;
  // how long the night will still take: the strength that is missing against the strength the two decks give
  let work = v.roam ? v.roam.need - v.roam.put : 0;
  for (const h of HALLS) {
    const x = v.halls[h]; if (x.awake) work += x.awake.need - x.awake.put;
    const asleep = poolOf(h, v.setup.night).filter((e) => e.id !== x.awake?.id && !x.back.includes(e.id));
    work += x.asleep * (mean(asleep.map((e) => e.need)) + r.need);
  }
  const perTurn = mean(v.players.map((q) => mean(owned(q).map((c) => strOf(c, 2.3))) * RULES.hand + q.aides.reduce((n, c) => n + strOf(c.c, 2.3), 0) + (r.knack && q.who === 'hnat' ? 1 : 0)));
  const turnsLeft = work / Math.max(1.5, perTurn * 1.15);
  const mine = turnsLeft / 2;
  const messy = mean(HALLS.map((h) => v.halls[h].mess)) / v.limit;
  return { v, p, r, flow, turnsLeft, me: v.turn, coin: p.coin * Math.min(1, Math.max(0, (mine - 1.5) / 5)), tidy: p.tidy * (0.7 + messy) };
}

// ---------- disorder ----------

function pain(s: Sit, m: Mess): number {
  let sum = 0;
  for (const h of HALLS) { const x = Math.max(0, m[h] + s.p.ahead * s.flow[h]) / s.v.limit; sum += x * x * x; }
  return sum * s.p.fear * 10;
}
const messOf = (v: GameView): Mess => ({ nature: v.halls.nature.mess, antiq: v.halls.antiq.mess, home: v.halls.home.mess });

// ---------- where the strength goes ----------

interface Plan { value: number; order: Spot[]; mess: Mess; backs: number; wins: boolean }
/** Every order of the exhibits that are awake, by which of the four spots are taken. */
const ORDERS: Spot[][][] = Array.from({ length: 16 }, (_, mask) => {
  const out: Spot[][] = [];
  const walk = (done: Spot[], rest: readonly Spot[]): void => { if (rest.length === 0) out.push(done); for (const x of rest) walk([...done, x], rest.filter((y) => y !== x)); };
  walk([], SPOTS.filter((_, i) => mask & (1 << i))); return out;
});

/** The best way to spend `str`, over every order of the exhibits. */
function planStrength(s: Sit, str: number, from: Mess): Plan {
  const { v } = s; const spots = SPOTS.filter((x) => exhibitAt(v, x) !== null);
  let best: Plan = { value: 0, order: [], mess: from, backs: 0, wins: false };
  if (str < 1 || spots.length === 0) return best;
  const total = spots.length + HALLS.reduce((n, h) => n + v.halls[h].asleep, 0);
  const base = pain(s, from);
  const harms = { nature: 0, antiq: 0, home: 0, roam: 0 }; for (const x of spots) harms[x] = harm(s, x);
  for (const order of ORDERS[SPOTS.reduce((m, x, i) => (spots.includes(x) ? m | (1 << i) : m), 0)]) {
    let left = str; let value = 0; const m = { ...from }; let backs = 0; const used: Spot[] = [];
    for (const x of order) {
      if (left < 1) break;
      const e = exhibitAt(v, x)!; const n = Math.min(left, e.need - e.put); left -= n; used.push(x);
      const hall = x === 'roam' ? v.roam!.hall : x;
      // all strength counts the same in the end; what matters is who goes first: much harm for little strength
      const asleep = x === 'roam' ? 0 : v.halls[x].asleep;
      const part = n / (e.need - e.put); const rid = Math.max(-0.1, harms[x] - (asleep > 0 ? s.p.next : 0)) * s.p.stay;   // never so little that it would let the night drag on
      value += n + rid * (rid > 0 ? Math.pow(part, s.p.focus) : part);
      if (part === 1) { backs += 1; m[hall] = Math.max(0, m[hall] - RULES.tidyBack); }
    }
    value += base - pain(s, m);
    if (backs === total) value += 100;
    if (value > best.value + 1e-9) best = { value, order: used, mess: m, backs, wins: backs === total };
  }
  return best;
}
/** What an exhibit costs each turn while it is awake. */
function harm(s: Sit, at: Spot): number {
  const e = exhibitAt(s.v, at)!; const hall = at === 'roam' ? s.v.roam!.hall : at; const into = zero(); let sum = 0;
  for (const a of exhibitOf(e.id).acts) { actFlow(a, hall, into, 1); sum += nuisance(a, s); }
  const m = messOf(s.v); const now = pain(s, m);
  for (const h of HALLS) if (into[h] > 0) sum += pain(s, { ...m, [h]: m[h] + into[h] }) - now;
  return sum;
}

// ---------- what a card is worth ----------

function worthOf(s: Sit, seat: Seat, list: readonly Effect[], avg: number): number {
  const who = s.v.players[seat].who; let sum = 0;
  for (const e of list) {
    switch (e.k) {
      case 'str': sum += e.n; break;
      case 'strPer': sum += 2.3; break;
      case 'coin': sum += e.n * s.coin; break;
      case 'tidy': sum += (e.n + (s.r.knack && who === 'stefa' ? 0.6 : 0)) * s.tidy; break;
      case 'draw': sum += e.n * avg * s.p.draw; break;
      case 'pep': sum += e.n * (e.who === 'both' ? 2 : 1) * s.p.pep; break;
      case 'gift': sum += e.n * s.p.gift * (e.what === 'str' ? 1 : e.what === 'coin' ? s.coin : avg); break;
    }
  }
  return sum;
}
const flat = (s: Sit, seat: Seat, c: CardId, avg: number): number => { const d = cardOf(c); return Math.max(worthOf(s, seat, d.effects, avg), d.or ? worthOf(s, seat, d.or, avg) + 0.3 : 0); };
function average(s: Sit, seat: Seat): number { const cards = owned(s.v.players[seat]); const rough = mean(cards.map((c) => flat(s, seat, c, 1.1))); return mean(cards.map((c) => flat(s, seat, c, rough))); }

/** What buying a card brings until the end of the night, for the caretaker on turn. */
function gainOf(s: Sit, c: CardId, avg: number): number {
  const p = s.v.players[s.me]; const size = owned(p).length + 1; const mine = s.turnsLeft / 2; const d = cardOf(c);
  const worth = flat(s, s.me, c, avg);
  if (d.aide) return Math.max(0, mine - 0.7 * size / RULES.hand) * worth - 0.5;
  return Math.max(0, mine * RULES.hand / size - 0.6) * (worth - avg);
}
interface Buy { value: number; slots: number[] }
/** The best set of open cards for `coins`. */
function planBuy(s: Sit, coins: number, avg: number): Buy {
  const open = s.v.store.open.flatMap((c, slot) => (c ? [{ slot, cost: cardOf(c.c).cost, gain: gainOf(s, c.c, avg) }] : [])).filter((x) => x.gain > 0.3);
  const cheaper = s.v.players[s.me].who === 'maryana' && s.r.knack && s.v.knack ? RULES.discount : 0;
  let best: Buy = { value: 0, slots: [] };
  for (let mask = 1; mask < 1 << open.length; mask++) {
    const set = open.filter((_, i) => mask & (1 << i));
    if (set.reduce((n, x) => n + x.cost, 0) - cheaper > coins) continue;
    const value = set.reduce((n, x) => n + x.gain, 0);
    if (value > best.value) best = { value, slots: set.sort((a, b) => b.gain - a.gain).map((x) => x.slot) };
  }
  return best;
}

// ---------- a turn ----------

/** Strength and coins that a hand still brings without a choice (an «або» card counts apart). */
function hand(cards: readonly Card[], awake: number): { str: number; coin: number } {
  let str = 0; let coin = 0;
  for (const c of cards) { const d = cardOf(c.c); if (d.or) continue; str += strOf(c.c, awake); coin += coinOf(c.c); }
  return { str, coin };
}

export function chooseIntent(v: GameView, params: Partial<BotParams> = {}): Intent {
  if (v.phase !== 'play') return v.phase === 'intro' ? { t: 'start' } : v.phase === 'setup' ? { t: 'ready', on: true } : { t: 'again' };
  if (!v.yourTurn) throw new Error('not my turn');
  const s = situation(v, { ...BOT, ...params }); const me = v.players[v.turn]; const avg = average(s, v.turn);
  const awake = SPOTS.filter((x) => exhibitAt(v, x) !== null).length;
  // 1. cards that need no choice: the ones that draw first
  const plain = me.hand.filter((c) => !needsChoice(c));
  if (plain.length > 0) {
    const draws = plain.find((c) => cardOf(c.c).effects.some((e) => e.k === 'draw'));
    return { t: 'play', card: (draws ?? plain[0]).u, pick: 0, hall: null };
  }
  // 2. «або»: what helps more now
  const rest = hand(me.hand, awake); const str = v.pool.str + rest.str; const coins = v.pool.coins + rest.coin;
  const either = me.hand.find((c) => cardOf(c.c).or);
  if (either) {
    const ways = waysToPlay(either).map((w) => {
      const d = cardOf(either.c); const l = w.pick === 1 ? d.or! : d.effects;
      const ds = l.reduce((n, e) => n + (e.k === 'str' ? e.n : 0), 0); const dc = l.reduce((n, e) => n + (e.k === 'coin' ? e.n : 0), 0);
      return { w, value: planStrength(s, str + ds, messOf(v)).value + planBuy(s, coins + dc, avg).value };
    });
    const best = ways.reduce((a, b) => (b.value > a.value + 1e-9 ? b : a));
    return { t: 'play', ...best.w };
  }
  // 3. tidying: where it hurts most once the exhibits of this turn are back behind the glass
  const plan = planStrength(s, str, messOf(v));
  const tidy = me.hand[0];
  if (tidy) return { t: 'play', ...bestHall(s, tidy, plan.mess) };
  // 4. strength
  if (v.pool.str > 0 && plan.order.length > 0) return { t: 'calm', at: plan.order[0] };
  // 5. the storeroom
  const buy = planBuy(s, v.pool.coins, avg);
  if (buy.slots.length > 0) {
    const slot = buy.slots.find((x) => costNow(v, v.store.open[x]!.c) <= v.pool.coins);
    if (slot !== undefined) return { t: 'buy', slot };
  }
  return { t: 'end' };
}

/** The hall where a tidying card does the most good. */
function bestHall(s: Sit, c: Card, m: Mess): Way {
  const n = cardOf(c.c).effects.reduce((k, e) => k + (e.k === 'tidy' ? e.n : 0), 0) + (s.r.knack && s.v.knack && s.v.players[s.me].who === 'stefa' ? 1 : 0);
  let best: Way = { card: c.u, pick: 0, hall: HALLS[0] }; let most = -1;
  for (const hall of HALLS) {
    const good = pain(s, m) - pain(s, { ...m, [hall]: Math.max(0, m[hall] - n) }) + 0.01 * Math.min(m[hall], n);
    if (good > most + 1e-9) { most = good; best = { card: c.u, pick: 0, hall }; }
  }
  return best;
}

// ---------- tossing ----------

export interface Toss extends Way { gain: number }

/** The best card `from` could toss to the caretaker on turn: how much more it does now than in their own next turn. */
function bestToss(v: GameView, from: Seat, p: BotParams): Toss | null {
  const s = situation(v, p);
  if (v.phase !== 'play' || !s.r.toss || v.tossed || from === v.turn || v.players[from].hand.length === 0) return null;
  const on = v.players[v.turn]; const awake = SPOTS.filter((x) => exhibitAt(v, x) !== null).length;
  const have = hand(on.hand, awake); const str = v.pool.str + have.str; const coins = v.pool.coins + have.coin;
  const avg = average(s, v.turn); const mineAvg = average(s, from);
  const now = planStrength(s, str, messOf(v)); const shop = planBuy(s, coins, avg);
  const mine = hand(v.players[from].hand, awake);
  // what the shop could give me next turn, judged by the cards that lie open now
  const next: Sit = { ...s, me: from };
  const myShop = planBuy(next, mine.coin, mineAvg).value;
  let best: Toss | null = null;
  for (const c of v.players[from].hand) for (const w of waysToPlay(c)) {
    const d = cardOf(c.c); const l = w.pick === 1 ? d.or! : d.effects; let gain = 0; let ds = 0; let dc = 0;
    for (const e of l) {
      if (e.k === 'str') ds += e.n;
      else if (e.k === 'strPer') ds += awake;
      else if (e.k === 'coin') dc += e.n;
      else if (e.k === 'tidy') {
        const h = e.where === 'worst' ? HALLS.reduce((a, b) => (now.mess[b] > now.mess[a] ? b : a)) : w.hall!;
        gain += pain(s, now.mess) - pain(s, { ...now.mess, [h]: Math.max(0, now.mess[h] - e.n) }) - 0.8 * e.n * s.tidy;
      } else if (e.k === 'draw') gain += e.n * (avg - mineAvg);
      else if (e.k === 'gift') gain += 0;
      else if (e.k === 'pep') gain += 0;
    }
    if (ds > 0) gain += planStrength(s, str + ds, messOf(v)).value - now.value - ds * 1.05;
    if (dc > 0) gain += planBuy(s, coins + dc, avg).value - shop.value - (myShop - planBuy(next, mine.coin - dc, mineAvg).value);
    if (d.aide) gain -= 5;                                              // tossed, a helper works only once
    if (s.r.knack && v.players[from].who === 'tymko') gain += mineAvg;  // he draws a new card for it
    if (!best || gain > best.gain + 1e-9) best = { ...w, gain };
  }
  return best;
}

export function chooseToss(v: GameView, params: Partial<BotParams> = {}): Intent | null {
  const p = { ...BOT, ...params }; const b = bestToss(v, v.you, p);
  return b && b.gain > p.tossMin ? { t: 'toss', card: b.card, pick: b.pick, hall: b.hall } : null;
}

/** On the bot's turn, once its cards are played: a card of the partner that is worth waiting for. */
export function wantsHelp(v: GameView, params: Partial<BotParams> = {}): Toss | null {
  if (!v.yourTurn) return null;
  const b = bestToss(v, other(v.you), { ...BOT, ...params });
  return b && b.gain > 1.5 ? b : null;
}
