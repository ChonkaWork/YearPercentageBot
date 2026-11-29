// The rules of «Велика планірка» (docs/PLAN.md 2). Pure: applyIntent never mutates its input.
import { card, emp, HIREABLE, MARKET_CARDS } from '../content/cards';
import { BRANCHES, RULES } from '../shared/constants';
import { mix, rngStep } from '../shared/rng';
import type { BranchId, Dept, Effect, Floor, GameState, Intent, IntentError, IntentOutcome, PlayerState, Seat, Unit } from '../shared/types';
import { abilityOf, runBattle } from './battle';

const other = (s: Seat): Seat => (s === 0 ? 1 : 0);

// ---------- randomness: the generator state lives in the game state ----------

function rand(s: GameState): number {
  const [v, next] = rngStep(s.rs);
  s.rs = next;
  return v;
}
function shuffleIn(s: GameState, a: string[]): string[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand(s) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** Takes one id out of a count map, weighted by the copies left. */
function takeWeighted(s: GameState, counts: Record<string, number>, ids: string[]): string | null {
  let total = 0;
  for (const id of ids) total += counts[id] ?? 0;
  if (total <= 0) return null;
  let r = Math.floor(rand(s) * total);
  for (const id of ids) {
    const c = counts[id] ?? 0;
    if (r < c) { counts[id] = c - 1; return id; }
    r -= c;
  }
  return null;
}

// ---------- setup ----------

function newPlayer(branch: BranchId): PlayerState {
  const deck: string[] = [];
  for (const [id, n] of Object.entries(RULES.starter)) for (let i = 0; i < n; i++) deck.push(id);
  return {
    branch, health: RULES.health, floor: 1, upCost: RULES.upCost[0], coins: 0,
    deck, hand: [], played: [], discard: [], board: [], staff: [], cards: [],
    frozen: false, freeRefresh: 0, discount: 0, shredded: false, events: [], bonus: null, bonusQueue: 0,
    ready: false, seen: true, golds: 0,
  };
}

export function newGame(seed: number, branches: [BranchId, BranchId] = ['scranton', 'stamford']): GameState {
  const pool: Record<string, number> = {};
  for (const e of HIREABLE) pool[e.id] = RULES.copies[e.floor - 1];
  const supply: Record<string, number> = {};
  for (const c of MARKET_CARDS) supply[c.id] = RULES.cardCopies;
  return {
    v: 1, phase: 'setup', round: 0, seed: seed >>> 0, rs: mix(seed >>> 0, 0x0ff1ce), uid: 1, pool, supply,
    players: [newPlayer(branches[0]), newPlayer(branches[1])],
    start: [false, false], battle: null, history: [], winner: null, again: [false, false],
  };
}

// ---------- market ----------

function returnMarket(s: GameState, p: PlayerState): void {
  for (const id of p.staff) if (id) s.pool[id]++;
  for (const id of p.cards) if (id) s.supply[id]++;
  p.staff = [];
  p.cards = [];
}
/** Fills the empty market slots (all of them after returnMarket). */
function rollMarket(s: GameState, p: PlayerState): void {
  const slots = RULES.staffSlots[p.floor - 1];
  const ids = HIREABLE.filter((e) => e.floor <= p.floor).map((e) => e.id);
  while (p.staff.length < slots) p.staff.push(null);
  for (let i = 0; i < p.staff.length; i++) if (p.staff[i] === null) p.staff[i] = takeWeighted(s, s.pool, ids);
  const cids = MARKET_CARDS.map((c) => c.id);
  while (p.cards.length < RULES.cardSlots) p.cards.push(null);
  for (let i = 0; i < p.cards.length; i++) if (p.cards[i] === null) p.cards[i] = takeWeighted(s, s.supply, cids);
}

// ---------- recruit effects ----------

const hasDept = (p: PlayerState, d: Dept): boolean => p.board.some((u) => emp(u.id).dept === d);
function buff(u: Unit | undefined, a = 0, h = 0): void {
  if (!u) return;
  u.atk += a;
  u.hp += h;
}

/** A recruit-time effect. `self` is the acting employee (null for a deck card), `target` the chosen one. */
function effect(s: GameState, p: PlayerState, e: Effect, self: Unit | null, target: Unit | null): void {
  const a = e.a ?? 0, h = e.h ?? 0, n = e.n ?? 0;
  switch (e.fx) {
    case 'coins': p.coins += n; break;
    case 'draw': draw(s, p, n); break;
    case 'freeRefresh': p.freeRefresh += n; break;
    case 'discount': p.discount += n; break;
    case 'coinsPerDept': p.coins += Math.min(e.max ?? 99, new Set(p.board.map((u) => emp(u.id).dept)).size) * n; break;
    case 'buffSelf': buff(self ?? undefined, a, h); break;
    case 'buffLeft': if (self) buff(p.board[p.board.indexOf(self) - 1], a, h); break;
    case 'buffRight': if (self) buff(p.board[p.board.indexOf(self) + 1], a, h); break;
    case 'buffRandomOther': { const o = p.board.filter((u) => u !== self); if (o.length) buff(o[Math.floor(rand(s) * o.length)], a, h); break; }
    case 'buffAllOthers': for (const u of p.board) if (u !== self) buff(u, a, h); break;
    case 'buffAll': for (const u of p.board) buff(u, a, h); break;
    case 'buffOthersDept': for (const u of p.board) if (u !== self && emp(u.id).dept === e.dept) buff(u, a, h); break;
    case 'buffDept': for (const u of p.board) if (emp(u.id).dept === e.dept) buff(u, a, h); break;
    case 'buffOnePerDept': {
      const seen = new Set<Dept>();
      const byDept = new Map<Dept, Unit[]>();
      for (const u of p.board) { const d = emp(u.id).dept; if (!seen.has(d)) { seen.add(d); byDept.set(d, []); } byDept.get(d)!.push(u); }
      for (const list of byDept.values()) buff(list[Math.floor(rand(s) * list.length)], a, h);
      break;
    }
    case 'buffTarget': buff(target ?? undefined, a, h); break;
    case 'tempKwTarget': if (target && e.kw && !target.kw.includes(e.kw) && !target.temp.includes(e.kw)) target.temp.push(e.kw); break;
    default: break;                          // battle effects do nothing here
  }
}

function trigger(s: GameState, p: PlayerState, u: Unit, on: string): void {
  const ab = abilityOf(emp(u.id), u.gold);
  if (ab?.on === on) effect(s, p, ab, u, null);
}

// ---------- deck ----------

/** Resolves a card: its effects, the «Свої» bonus, then it lies in `played`. Event cards queue for the battle. */
function resolveCard(s: GameState, p: PlayerState, id: string, target: Unit | null): void {
  const c = card(id);
  const ally = c.dept !== null && hasDept(p, c.dept);
  p.played.push(id);
  if (c.kind === 'event') p.events.push({ card: id, ally });      // its battle effects wait; recruit effects (coins) run now
  for (const e of c.fx) effect(s, p, e, null, target);
  if (ally) for (const e of c.ally) effect(s, p, e, null, target);
}

/** Draws n cards. Cards without a target resolve at once, the rest wait in the hand. */
function draw(s: GameState, p: PlayerState, n: number): void {
  for (let i = 0; i < n; i++) {
    if (!p.deck.length) {
      if (!p.discard.length) return;
      p.deck = shuffleIn(s, p.discard);
      p.discard = [];
    }
    const id = p.deck.pop()!;
    if (card(id).target) p.hand.push(id);
    else resolveCard(s, p, id, null);
  }
}

// ---------- board ----------

function makeUnit(s: GameState, id: string, gold = false): Unit {
  const d = emp(id);
  const m = gold ? 2 : 1;
  return { uid: s.uid++, id, gold, atk: d.atk * m, hp: d.hp * m, kw: [...d.kw], temp: [] };
}

function offerBonus(s: GameState, p: PlayerState): void {
  while (!p.bonus && p.bonusQueue > 0) {
    p.bonusQueue--;
    const floor = Math.min(5, p.floor + 1);
    const ids = HIREABLE.filter((e) => e.floor === floor && (s.pool[e.id] ?? 0) > 0).map((e) => e.id);
    const options: string[] = [];
    while (options.length < 3 && ids.length) {
      const i = Math.floor(rand(s) * ids.length);
      options.push(ids.splice(i, 1)[0]);
    }
    for (const id of options) s.pool[id]--;
    if (options.length) p.bonus = options;
  }
}

/** Three plain copies become one «Працівник місяця»: double base stats plus every buff the three had. */
function mergeTriples(s: GameState, p: PlayerState): void {
  for (;;) {
    const ids = new Map<string, Unit[]>();
    for (const u of p.board) if (!u.gold) ids.set(u.id, [...(ids.get(u.id) ?? []), u]);
    const three = [...ids.values()].find((l) => l.length >= 3)?.slice(0, 3);
    if (!three) return;
    const d = emp(three[0].id);
    const g = makeUnit(s, d.id, true);
    for (const u of three) {
      g.atk += u.atk - d.atk;
      g.hp += u.hp - d.hp;
      for (const k of u.kw) if (!g.kw.includes(k)) g.kw.push(k);
      for (const k of u.temp) if (!g.kw.includes(k) && !g.temp.includes(k)) g.temp.push(k);
    }
    g.atk = Math.max(0, g.atk);
    g.hp = Math.max(1, g.hp);
    const at = p.board.indexOf(three[0]);
    p.board = p.board.filter((u) => !three.includes(u));
    p.board.splice(Math.min(at, p.board.length), 0, g);
    p.golds++;
    p.bonusQueue++;
  }
}

function hire(s: GameState, p: PlayerState, id: string): void {
  const u = makeUnit(s, id);
  p.board.push(u);
  trigger(s, p, u, 'hire');
  mergeTriples(s, p);
  offerBonus(s, p);
}

const canPlace = (p: PlayerState, id: string): boolean =>
  p.board.length < RULES.boardMax || p.board.filter((u) => !u.gold && u.id === id).length >= 2;

// ---------- rounds ----------

function startRound(s: GameState): void {
  s.round++;
  const order: Seat[] = s.round % 2 ? [0, 1] : [1, 0];
  for (const seat of order) {
    const p = s.players[seat];
    if (s.round === 1) shuffleIn(s, p.deck);
    p.ready = false;
    p.shredded = false;
    p.discount = 0;
    p.freeRefresh = 0;
    p.coins = RULES.stipend[Math.min(s.round, RULES.stipend.length) - 1];
    if (s.round > 1 && p.floor < 5) p.upCost = Math.max(0, p.upCost - RULES.upDrop);
    if (!p.frozen) returnMarket(s, p);
    p.frozen = false;
    rollMarket(s, p);
    for (const u of [...p.board]) trigger(s, p, u, 'turnStart');
    draw(s, p, RULES.handSize);
  }
}

function finish(s: GameState, winner: Seat | 'draw'): void {
  s.phase = 'done';
  s.winner = winner;
  for (const p of s.players) { p.ready = false; p.bonus = null; }
}

/** Both are ready: end-of-recruit abilities, the battle, the damage, then the next round or the end. */
function resolveRound(s: GameState): void {
  for (const p of s.players) {
    for (const u of [...p.board]) if (p.board.includes(u)) trigger(s, p, u, 'turnEnd');
    p.discard.push(...p.played, ...p.hand);
    p.played = [];
    p.hand = [];
  }
  const [a, b] = s.players;
  const out = runBattle({
    round: s.round, seed: mix(s.seed, s.round), boards: [a.board, b.board], floors: [a.floor, b.floor],
    health: [a.health, b.health], events: [a.events, b.events], uidFrom: s.uid,
  });
  s.uid = out.uidNext;
  s.battle = out.record;
  s.history.push({ round: s.round, winner: out.record.winner, damage: out.record.damage });
  for (const seat of [0, 1] as Seat[]) {
    const p = s.players[seat];
    p.health = out.record.health[seat];
    p.events = [];
    p.seen = false;
    for (const u of p.board) u.temp = [];
  }
  if (a.health <= 0 || b.health <= 0) { finish(s, a.health <= 0 ? 1 : 0); return; }
  if (s.round >= RULES.maxRounds) {
    if (a.health !== b.health) { finish(s, a.health > b.health ? 0 : 1); return; }
    const last = [...s.history].reverse().find((h) => h.winner !== null);
    finish(s, last ? last.winner! : 'draw');
    return;
  }
  startRound(s);
}

// ---------- intents ----------

function act(s: GameState, seat: Seat, it: Intent): IntentError | null {
  const p = s.players[seat];
  if (it.t === 'seen') { p.seen = true; return null; }

  if (s.phase === 'setup') {
    if (it.t === 'branch') {
      if (!BRANCHES.includes(it.id)) return 'unknown';
      if (s.players[other(seat)].branch === it.id) return 'branch_taken';
      p.branch = it.id;
      s.start = [false, false];
      return null;
    }
    if (it.t === 'start') {
      s.start[seat] = !!it.on;
      if (s.start[0] && s.start[1]) { s.phase = 'recruit'; startRound(s); }
      return null;
    }
    return 'bad_phase';
  }

  if (s.phase === 'done') {
    if (it.t !== 'again') return 'bad_phase';
    s.again[seat] = !!it.on;
    if (s.again[0] && s.again[1]) {
      const fresh = newGame(mix(s.seed, s.rs), [s.players[0].branch, s.players[1].branch]);
      fresh.phase = 'recruit';
      Object.assign(s, fresh);
      startRound(s);
    }
    return null;
  }

  // ---- recruit ----
  if (it.t === 'ready') {
    if (it.on && p.bonus) return 'pick_first';
    p.ready = !!it.on;
    if (s.players[0].ready && s.players[1].ready) resolveRound(s);
    return null;
  }
  if (it.t === 'branch' || it.t === 'start' || it.t === 'again') return 'bad_phase';
  if (p.ready) return 'is_ready';
  if (it.t === 'pick') {
    if (!p.bonus) return 'no_bonus';
    const id = p.bonus[it.option];
    if (id === undefined) return 'bad_slot';
    for (const o of p.bonus) if (o !== id) s.pool[o]++;
    p.bonus = null;
    hire(s, p, id);
    return null;
  }
  if (p.bonus) return 'pick_first';

  switch (it.t) {
    case 'buy': {
      const id = p.staff[it.slot];
      if (!id) return 'bad_slot';
      const cost = Math.max(0, RULES.staffCost - p.discount);
      if (p.coins < cost) return 'no_coins';
      if (!canPlace(p, id)) return 'board_full';
      p.coins -= cost;
      p.discount = 0;
      p.staff[it.slot] = null;
      hire(s, p, id);
      return null;
    }
    case 'buyCard': {
      const id = p.cards[it.slot];
      if (!id) return 'bad_slot';
      const cost = card(id).cost;
      if (p.coins < cost) return 'no_coins';
      p.coins -= cost;
      p.cards[it.slot] = null;
      p.deck.push(id);
      for (const u of [...p.board]) trigger(s, p, u, 'cardBought');
      return null;
    }
    case 'sell': {
      const u = p.board.find((x) => x.uid === it.uid);
      if (!u) return 'no_unit';
      p.board = p.board.filter((x) => x !== u);
      p.coins += RULES.sellValue;
      s.pool[u.id] += u.gold ? 3 : 1;
      for (const f of [...p.board]) trigger(s, p, f, 'friendSold');
      return null;
    }
    case 'move': {
      const from = p.board.findIndex((x) => x.uid === it.uid);
      if (from < 0) return 'no_unit';
      if (!Number.isInteger(it.to) || it.to < 0 || it.to >= p.board.length) return 'bad_slot';
      const [u] = p.board.splice(from, 1);
      p.board.splice(it.to, 0, u);
      return null;
    }
    case 'refresh': {
      if (p.freeRefresh > 0) p.freeRefresh--;
      else if (p.coins < RULES.refreshCost) return 'no_coins';
      else p.coins -= RULES.refreshCost;
      returnMarket(s, p);
      p.frozen = false;
      rollMarket(s, p);
      return null;
    }
    case 'freeze': p.frozen = !!it.on; return null;
    case 'up': {
      if (p.floor >= 5) return 'max_floor';
      if (p.coins < p.upCost) return 'no_coins';
      p.coins -= p.upCost;
      p.floor = (p.floor + 1) as Floor;
      p.upCost = p.floor < 5 ? RULES.upCost[p.floor - 1] : 0;
      return null;
    }
    case 'play': {
      const id = p.hand[it.hand];
      if (id === undefined) return 'bad_card';
      const u = p.board.find((x) => x.uid === it.target);
      if (!u) return 'bad_target';
      p.hand.splice(it.hand, 1);
      resolveCard(s, p, id, u);
      return null;
    }
    case 'shred': {
      if (p.shredded) return 'already_shredded';
      const zone = it.from === 'hand' ? p.hand : it.from === 'played' ? p.played : null;
      if (!zone || zone[it.index] === undefined) return 'bad_card';
      if (p.coins < RULES.shredCost) return 'no_coins';
      p.coins -= RULES.shredCost;
      zone.splice(it.index, 1);
      p.shredded = true;
      return null;
    }
    default: return 'unknown';
  }
}

/** The pure entry point. */
export function applyIntent(state: GameState, seat: Seat, intent: Intent): IntentOutcome {
  const s = structuredClone(state);
  const error = act(s, seat, intent);
  return error ? { ok: false, error } : { ok: true, state: s };
}

/** In-place variant for the sim and for bots that search (same rules, no clone). Returns the error or null. */
export function applyIntentMut(state: GameState, seat: Seat, intent: Intent): IntentError | null {
  return act(state, seat, intent);
}
