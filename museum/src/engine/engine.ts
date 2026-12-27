// The rules of «Руками не чіпати» as a pure reducer (docs/PLAN.md 2). The hub runs it for two phones, the browser for a game
// with the partner bot and for one phone. `applyIntent` never changes its input.
import { cardOf, needsChoice, RULES, startingDeck, storeroom } from '../content/cards.ts';
import { eventDeck, eventOf } from '../content/events.ts';
import { exhibitOf, poolOf } from '../content/exhibits.ts';
import { isOpen, newCampaign, nextNight, nightOf, STARS, withResult } from '../content/nights.ts';
import { shuffleWith, step } from '../shared/rng.ts';
import { HALLS, NIGHTS, other, SPOTS } from '../shared/types.ts';
import type {
  Act, Awake, By, Campaign, Card, Effect, ExhibitId, GameState, Hall, HallState, Intent, IntentOutcome, Keeper, Level, LogEntry, NightNo, NightResult, Player, Seat, SeatStats, Setup, Spot,
} from '../shared/types.ts';
import { awakeCount, costNow, exhibitAt, messiest, rulesFor, tidiest, whyNot } from './rules.ts';

const noStats = (): SeatStats => ({ back: 0, tidied: 0, bought: 0, tossed: 0, dozed: 0 });
const emptyHall = (): HallState => ({ mess: 0, awake: null, queue: [], back: [] });
const emptyPlayer = (who: Keeper): Player => ({ who, deck: [], hand: [], played: [], discard: [], aides: [], pep: RULES.pepMax, gift: { coin: 0, str: 0, draw: 0 } });

/** A room before its first night: the setup screen. */
export function newGame(seed: number, opts: { campaign?: Campaign; night?: NightNo; level?: Level; who?: [Keeper, Keeper] } = {}): GameState {
  const campaign = opts.campaign ?? newCampaign();
  const who: [Keeper, Keeper] = opts.who ?? ['stefa', 'hnat'];
  const setup: Setup = { night: opts.night ?? nextNight(campaign), level: opts.level ?? 'normal', who, ready: [false, false] };
  return { v: 1, seed: seed >>> 0, rs: seed >>> 0, game: 0, phase: 'setup', campaign, setup, opener: 0, turn: 0, turnNo: 0,
    halls: { nature: emptyHall(), antiq: emptyHall(), home: emptyHall() }, roam: null, players: [emptyPlayer(who[0]), emptyPlayer(who[1])],
    pool: { coins: 0, str: 0 }, tossed: false, knack: false, store: { deck: [], open: [] }, events: { deck: [], gone: [], now: null, late: false },
    order: [], stats: [noStats(), noStats()], log: [], seq: 0, startedAt: 0, finishedAt: null, last: null };
}

// ---------- a working copy: only what a move can change is copied ----------

const copyAwake = <T extends Awake>(a: T | null): T | null => (a ? { ...a } : null);
const copyHall = (h: HallState): HallState => ({ mess: h.mess, awake: copyAwake(h.awake), queue: h.queue.slice(), back: h.back.slice() });
const copyPlayer = (p: Player): Player => ({ who: p.who, deck: p.deck.slice(), hand: p.hand.slice(), played: p.played.slice(), discard: p.discard.slice(), aides: p.aides.slice(), pep: p.pep, gift: { ...p.gift } });
export function copyState(s: GameState): GameState {
  return { ...s, setup: { ...s.setup, who: [s.setup.who[0], s.setup.who[1]], ready: [s.setup.ready[0], s.setup.ready[1]] },
    halls: { nature: copyHall(s.halls.nature), antiq: copyHall(s.halls.antiq), home: copyHall(s.halls.home) }, roam: copyAwake(s.roam),
    players: [copyPlayer(s.players[0]), copyPlayer(s.players[1])], pool: { ...s.pool }, store: { deck: s.store.deck.slice(), open: s.store.open.slice() },
    events: { deck: s.events.deck.slice(), gone: s.events.gone.slice(), now: s.events.now, late: s.events.late }, order: s.order.slice(),
    stats: [{ ...s.stats[0] }, { ...s.stats[1] }], log: s.log.slice() };
}

type Body = LogEntry extends infer E ? (E extends LogEntry ? Omit<E, 'seq' | 'seat' | 'turn'> : never) : never;
function say(d: GameState, e: Body): void { d.log.push({ seq: ++d.seq, seat: d.turn, turn: d.turnNo, ...e } as LogEntry); }
function rand(d: GameState, n: number): number { const r = step(d.rs); d.rs = r.a; return Math.floor(r.x * n); }
function shuffled<T>(d: GameState, items: readonly T[]): T[] { const r = shuffleWith(items, d.rs); d.rs = r.a; return r.items; }

// ---------- a night begins ----------

function startNight(d: GameState): void {
  const { night } = d.setup; const def = nightOf(night); const r = rulesFor(d);
  d.game += 1; d.opener = ((d.game - 1) % 2) as Seat; d.turn = d.opener; d.turnNo = 0;
  let u = 0;
  const cards = (ids: string[]): Card[] => ids.map((c) => ({ u: ++u, c }));
  for (const h of HALLS) {
    // the exhibits that are new in this night are always there; the rest is drawn; the light ones wake up first
    const pool = poolOf(h, night); const fresh = pool.filter((e) => e.from === night);
    const rest = shuffled(d, pool.filter((e) => e.from !== night));
    const chosen = [...fresh, ...rest].slice(0, def.exhibits[h]).sort((a, b) => b.need - a.need).map((e) => e.id);
    d.halls[h] = { mess: r.mess, awake: null, queue: chosen, back: [] };
    if (def.awake.includes(h)) { const id = d.halls[h].queue.pop(); if (id) d.halls[h].awake = arise(d, id); }
  }
  d.roam = def.roam ? { ...arise(d, def.roam), hall: 'home' } : null;       // its first step takes it to the first hall
  d.players = [0, 1].map((s) => ({ ...emptyPlayer(d.setup.who[s]), deck: shuffled(d, cards(startingDeck(d.setup.who[s]))) })) as [Player, Player];
  // the storeroom: something cheap and something new always lie open at the start
  const deck = shuffled(d, cards(storeroom(night)));
  const cheap = (c: Card): boolean => cardOf(c.c).cost <= 3; const fresh = (c: Card): boolean => night > 1 && cardOf(c.c).from === night;
  for (const ok of [cheap, fresh]) {
    const top = deck.slice(-RULES.open); const i = deck.findIndex(ok);
    if (i < 0 || top.some(ok)) continue;
    // it takes the place of a card that is not the only cheap one
    const k = top.findIndex((_, x) => cheap(deck[i]) || ok === cheap || top.some((c, y) => y !== x && cheap(c))); const j = deck.length - RULES.open + k;
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  d.store = { deck, open: Array.from({ length: RULES.open }, () => deck.pop() ?? null) };
  d.events = { deck: shuffled(d, eventDeck(r, false)), gone: [], now: null, late: false };
  d.pool = { coins: 0, str: 0 }; d.tossed = false; d.knack = false; d.order = []; d.stats = [noStats(), noStats()];
  d.log = []; d.seq = 0; d.startedAt = 0; d.finishedAt = null; d.last = null;
  for (const s of [0, 1] as Seat[]) d.players[s].hand = d.players[s].deck.splice(-RULES.hand).reverse();
  say(d, { k: 'night', night, level: d.setup.level });
  d.phase = 'intro'; d.setup.ready = [false, false];
}
function arise(d: GameState, id: ExhibitId): Awake { return { id, need: Math.max(2, exhibitOf(id).need + rulesFor(d).need), put: 0, now: 0, fresh: true }; }

// ---------- small changes, each with its line in the log ----------

const playing = (d: GameState): boolean => d.phase === 'play';

function mess(d: GameState, hall: Hall, n: number, by: By): number {
  if (!playing(d)) return 0;
  const h = d.halls[hall]; const { limit } = rulesFor(d);
  const now = Math.min(limit, Math.max(0, h.mess + n)); const real = now - h.mess;
  if (real === 0) return 0;
  h.mess = now;
  say(d, { k: 'mess', hall, n: real, now, by });
  if (now >= limit) finish(d, hall);
  return real;
}
function pep(d: GameState, who: Seat, n: number, by: By): void {
  if (!playing(d)) return;
  const p = d.players[who]; const now = Math.min(RULES.pepMax, Math.max(0, p.pep + n));
  if (now === p.pep) return;
  const real = now - p.pep; p.pep = now;
  say(d, { k: 'pep', who, n: real, now, by });
  if (now > 0) return;
  p.pep = RULES.pepMax; d.stats[who].dozed += 1;
  say(d, { k: 'doze', who, now: p.pep });
  for (const h of HALLS) mess(d, h, RULES.dozeMess, { k: 'doze', seat: who });
}
function pool(d: GameState, coins: number, str: number, by: By): void {
  if (!playing(d) || (coins === 0 && str === 0)) return;
  d.pool.coins += coins; d.pool.str += str;
  say(d, { k: 'pool', coins, str, by });
}
function draw(d: GameState, who: Seat, n: number): void {
  if (!playing(d)) return;
  const p = d.players[who]; const cards: Card[] = []; let mixed = false;
  while (cards.length < n) {
    if (p.deck.length === 0) {
      if (p.discard.length === 0) break;
      p.deck = shuffled(d, p.discard); p.discard = []; mixed = true;
    }
    cards.push(p.deck.pop() as Card);
  }
  if (cards.length === 0) return;
  p.hand.push(...cards);
  say(d, { k: 'draw', who, cards, shuffled: mixed });
}

// ---------- the danger phase ----------

function runActs(d: GameState, acts: readonly Act[], here: Hall | null, at: Spot | null, by: By): void {
  for (const a of acts) {
    if (!playing(d)) return;
    switch (a.k) {
      case 'mess': {
        const halls = a.where === 'here' ? [here as Hall] : a.where === 'all' ? HALLS : a.where === 'tidiest' ? [tidiest(d)]
          : a.where === 'awake' ? HALLS.filter((h) => d.halls[h].awake !== null) : [a.where];
        for (const h of halls) mess(d, h, a.n, by);
        break;
      }
      case 'coin': pool(d, a.n, 0, by); break;
      case 'str': pool(d, 0, a.n, by); break;
      case 'drop': {
        const p = d.players[d.turn];
        for (let i = 0; i < a.n && p.hand.length > 0; i++) {
          const [card] = p.hand.splice(rand(d, p.hand.length), 1);
          p.discard.push(card);
          say(d, { k: 'drop', who: d.turn, card, by });
        }
        break;
      }
      case 'rest':
        for (const x of a.where === 'here' ? [at as Spot] : SPOTS) {
          const e = exhibitAt(d, x); if (!e || e.put === 0) continue;
          const n = Math.min(e.put, a.n); e.put -= n;
          say(d, { k: 'rest', at: x, id: e.id, n, now: e.put, by });
        }
        break;
      case 'pep': for (const s of a.who === 'both' ? [d.turn, other(d.turn)] : [d.turn]) pep(d, s, a.n, by); break;
    }
  }
}

function danger(d: GameState): void {
  if (d.turnNo >= RULES.dawn) { say(d, { k: 'dawn' }); for (const h of HALLS) mess(d, h, 1, { k: 'dawn' }); if (!playing(d)) return; }
  if (d.events.deck.length === 0) {
    d.events = { deck: shuffled(d, eventDeck(rulesFor(d), true)), gone: [], now: null, late: true };
    say(d, { k: 'late' });
  }
  const id = d.events.deck.pop() as string;
  if (d.events.now) d.events.gone.push(d.events.now);
  d.events.now = id;
  say(d, { k: 'event', id });
  runActs(d, eventOf(id).acts, null, null, { k: 'event', id });
  for (const h of HALLS) {
    const e = d.halls[h].awake;
    if (!playing(d)) return;
    if (!e) continue;
    e.fresh = false;
    say(d, { k: 'act', at: h, id: e.id });
    runActs(d, exhibitOf(e.id).acts, h, h, { k: 'exhibit', id: e.id });
  }
  if (!playing(d)) return;
  if (d.roam) {
    d.roam.hall = HALLS[(HALLS.indexOf(d.roam.hall) + 1) % HALLS.length]; d.roam.fresh = false;
    say(d, { k: 'walk', id: d.roam.id, hall: d.roam.hall });
    runActs(d, exhibitOf(d.roam.id).acts, d.roam.hall, 'roam', { k: 'exhibit', id: d.roam.id });
  }
  if (!playing(d)) return;
  for (const h of HALLS) {
    const next = d.halls[h].awake ? undefined : d.halls[h].queue.pop();
    if (next) { const e = arise(d, next); d.halls[h].awake = e; say(d, { k: 'wake', at: h, id: next, need: e.need }); }
  }
}

/** The next turn: the museum first, then what works by itself, then the caretaker. */
export function beginTurn(d: GameState, seat: Seat): void {
  const p = d.players[seat]; const r = rulesFor(d);
  d.turn = seat; d.turnNo += 1; d.tossed = false;
  d.pool = { coins: p.gift.coin, str: p.gift.str }; const extra = p.gift.draw; p.gift = { coin: 0, str: 0, draw: 0 };
  d.knack = r.knack && (p.who === 'stefa' || p.who === 'maryana');
  say(d, { k: 'turn', coins: d.pool.coins, str: d.pool.str });
  danger(d);
  if (!playing(d)) return;
  if (r.knack && p.who === 'hnat') { say(d, { k: 'knack', who: 'hnat' }); pool(d, 0, 1, { k: 'knack', who: 'hnat' }); }
  for (const c of p.aides) { say(d, { k: 'aide', card: c }); effects(d, cardOf(c.c).effects, null, c.c); }
  if (extra > 0) draw(d, seat, extra);
}

// ---------- cards ----------

function effects(d: GameState, list: readonly Effect[], hall: Hall | null, c: string): void {
  const by: By = { k: 'card', c }; const me = d.turn;
  for (const e of list) {
    switch (e.k) {
      case 'str': pool(d, 0, e.n, by); break;
      case 'coin': pool(d, e.n, 0, by); break;
      case 'strPer': pool(d, 0, awakeCount(d), by); break;
      case 'tidy': {
        const h = e.where === 'worst' ? messiest(d) : (hall as Hall);
        d.stats[me].tidied -= mess(d, h, -e.n, by);
        if (d.knack && d.players[me].who === 'stefa' && d.halls[h].mess > 0) {
          d.knack = false; say(d, { k: 'knack', who: 'stefa' });
          d.stats[me].tidied -= mess(d, h, -1, { k: 'knack', who: 'stefa' });
        }
        break;
      }
      case 'draw': draw(d, me, e.n); break;
      case 'pep': for (const s of e.who === 'both' ? [me, other(me)] : [me]) pep(d, s, e.n, by); break;
      case 'gift': d.players[other(me)].gift[e.what] += e.n; say(d, { k: 'gift', to: other(me), what: e.what, n: e.n }); break;
    }
  }
}
function playCard(d: GameState, u: number, pick: 0 | 1, hall: Hall | null): void {
  const p = d.players[d.turn]; const i = p.hand.findIndex((c) => c.u === u); const [card] = p.hand.splice(i, 1); const def = cardOf(card.c);
  (def.aide ? p.aides : p.played).push(card);
  say(d, { k: 'play', card, pick });
  effects(d, pick === 1 ? def.or ?? [] : def.effects, hall, card.c);
}

// ---------- the end of a night ----------

function finish(d: GameState, lostHall: Hall | null): void {
  const { night, level } = d.setup; const won = lostHall === null;
  const sum = HALLS.reduce((n, h) => n + d.halls[h].mess, 0);
  const stars = won ? (sum <= STARS.three ? 3 : sum <= STARS.two ? 2 : 1) : 0;
  const best = d.campaign.stars[night - 1][level];
  const campaign = won ? withResult(d.campaign, night, level, stars) : d.campaign;
  const next = (night + 1) as NightNo;
  const unlocked = won && night < NIGHTS.length && !isOpen(d.campaign, next) ? next : null;
  if (won) say(d, { k: 'won', stars }); else say(d, { k: 'lost', hall: lostHall });
  d.phase = won ? 'won' : 'lost'; d.campaign = campaign;
  // the lines that tell how it ended: the whole last turn, from its night event on
  const tail = d.log.filter((e) => e.turn === d.turnNo);
  const last: NightResult = { game: d.game, won, night, level, who: [d.setup.who[0], d.setup.who[1]], stars, best, unlocked,
    mess: { nature: d.halls.nature.mess, antiq: d.halls.antiq.mess, home: d.halls.home.mess }, limit: rulesFor(d).limit, lostHall, back: d.order.slice(),
    left: HALLS.reduce((n, h) => n + d.halls[h].queue.length + (d.halls[h].awake ? 1 : 0), 0) + (d.roam ? 1 : 0),
    turns: d.turnNo, minutes: 0, stats: [{ ...d.stats[0] }, { ...d.stats[1] }], tail };
  d.last = last;
}

// ---------- the reducer ----------

export function applyIntent(s: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome {
  if (seat !== 0 && seat !== 1) return { ok: false, error: 'unknown' };
  const error = whyNot(s, seat, intent);
  if (error) return { ok: false, error };
  const d = copyState(s);
  switch (intent.t) {
    case 'night': if (d.setup.night !== intent.night) { d.setup.night = intent.night; d.setup.ready = [false, false]; } break;
    case 'level': if (d.setup.level !== intent.level) { d.setup.level = intent.level; d.setup.ready = [false, false]; } break;
    case 'keeper': d.setup.who[seat] = intent.who; d.players[seat].who = intent.who; d.setup.ready[seat] = false; break;
    case 'ready': d.setup.ready[seat] = intent.on; if (d.setup.ready[0] && d.setup.ready[1]) startNight(d); break;
    case 'start':
      d.setup.ready[seat] = true;
      if (d.setup.ready[0] && d.setup.ready[1]) { d.phase = 'play'; d.startedAt = now; beginTurn(d, d.opener); }
      break;
    case 'stop': toSetup(d, d.setup.night); break;
    case 'again': toSetup(d, d.phase === 'won' && d.setup.night < NIGHTS.length ? ((d.setup.night + 1) as NightNo) : d.setup.night); break;
    case 'play': playCard(d, intent.card, intent.pick, intent.hall); break;
    case 'playAll': for (const c of d.players[seat].hand.filter((x) => !needsChoice(x))) if (playing(d)) playCard(d, c.u, 0, null); break;
    case 'calm': calm(d, intent.at); break;
    case 'take': {
      const e = exhibitAt(d, intent.at) as Awake; const n = e.now;
      e.put -= n; e.now = 0; d.pool.str += n;
      say(d, { k: 'calm', at: intent.at, id: e.id, n: -n, now: e.put });
      break;
    }
    case 'buy': buy(d, intent.slot); break;
    case 'toss': toss(d, seat, intent.card, intent.pick, intent.hall); break;
    case 'end': endTurn(d); break;
  }
  if (d.last && d.last.game === d.game && d.finishedAt === null && (d.phase === 'won' || d.phase === 'lost')) {
    d.finishedAt = now; d.last.minutes = Math.max(0, Math.round((now - d.startedAt) / 60000));
  }
  if (d.log.length > RULES.logKeep) d.log = d.log.slice(-RULES.logKeep);
  return { ok: true, state: d };
}

function toSetup(d: GameState, night: NightNo): void { d.phase = 'setup'; d.setup.night = night; d.setup.ready = [false, false]; }

function calm(d: GameState, at: Spot): void {
  const e = exhibitAt(d, at) as Awake; const n = Math.min(d.pool.str, e.need - e.put);
  d.pool.str -= n; e.put += n; e.now += n;
  say(d, { k: 'calm', at, id: e.id, n, now: e.put });
  if (e.put < e.need) return;
  const hall: Hall = at === 'roam' ? (d.roam as { hall: Hall }).hall : at;
  if (at === 'roam') d.roam = null; else { d.halls[at].awake = null; d.halls[at].back.push(e.id); }
  d.order.push(e.id); d.stats[d.turn].back += 1;
  say(d, { k: 'back', at, id: e.id, hall });
  mess(d, hall, -RULES.tidyBack, { k: 'back', id: e.id });
  if (!d.roam && HALLS.every((h) => !d.halls[h].awake && d.halls[h].queue.length === 0)) finish(d, null);
}

function buy(d: GameState, slot: number): void {
  const card = d.store.open[slot] as Card; const cost = costNow(d, card.c); const p = d.players[d.turn];
  if (cost < cardOf(card.c).cost) { d.knack = false; say(d, { k: 'knack', who: 'maryana' }); }
  d.pool.coins -= cost; p.discard.push(card); d.stats[d.turn].bought += 1;
  const next = d.store.deck.pop() ?? null; d.store.open[slot] = next;
  say(d, { k: 'buy', slot, card, cost, next });
}

function toss(d: GameState, from: Seat, u: number, pick: 0 | 1, hall: Hall | null): void {
  const p = d.players[from]; const [card] = p.hand.splice(p.hand.findIndex((c) => c.u === u), 1); const def = cardOf(card.c);
  d.tossed = true; d.stats[from].tossed += 1;
  p.discard.push(card);
  say(d, { k: 'toss', card, pick });
  effects(d, pick === 1 ? def.or ?? [] : def.effects, hall, card.c);
  if (rulesFor(d).knack && p.who === 'tymko') { say(d, { k: 'knack', who: 'tymko' }); draw(d, from, 1); }
}

function endTurn(d: GameState): void {
  const p = d.players[d.turn];
  p.discard.push(...p.played, ...p.hand); p.played = []; p.hand = [];
  for (const x of SPOTS) { const e = exhibitAt(d, x); if (e) e.now = 0; }
  d.pool = { coins: 0, str: 0 };
  say(d, { k: 'end' });
  draw(d, d.turn, RULES.hand);
  beginTurn(d, other(d.turn));
}
