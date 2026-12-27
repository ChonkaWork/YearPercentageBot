// Is this object a game the engine could have produced? Used before a saved game is trusted: by the hub's store and by the
// local session (docs/PLAN.md 8, 9.1). Never throws.
import { cardOf, isCard, RULES, startingDeck, storeroom } from '../content/cards.ts';
import { eventDeck, isEvent } from '../content/events.ts';
import { exhibitOf, isExhibit } from '../content/exhibits.ts';
import { isCampaign, isOpen, nightOf } from '../content/nights.ts';
import { HALLS, KEEPERS, LEVELS, NIGHTS } from '../shared/types.ts';
import type { Awake, Card, GameState, LogEntry } from '../shared/types.ts';
import { rulesFor } from './rules.ts';
import { viewFor } from './view.ts';

const LOG_KINDS: readonly LogEntry['k'][] = ['night', 'turn', 'late', 'event', 'act', 'walk', 'mess', 'pool', 'pep', 'doze', 'drop', 'rest', 'wake', 'aide', 'knack', 'play', 'toss', 'draw', 'gift', 'buy', 'calm', 'back', 'end', 'lost', 'won'];
const int = (x: unknown, min: number, max: number): boolean => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;
const seat = (x: unknown): boolean => x === 0 || x === 1;
const pair = (x: unknown): x is [unknown, unknown] => Array.isArray(x) && x.length === 2;
const sameBag = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.slice().sort().join() === b.slice().sort().join();
const card = (c: unknown): c is Card => typeof c === 'object' && c !== null && Number.isInteger((c as Card).u) && isCard((c as Card).c);

/** All cards of the night, wherever they are. */
export function allCards(s: GameState): Card[] {
  return [...s.players.flatMap((p) => [...p.deck, ...p.hand, ...p.played, ...p.discard, ...p.aides]), ...s.store.deck, ...s.store.open.filter((c): c is Card => c !== null)];
}

export function plausibleGame(g: unknown): g is GameState {
  try {
    const s = g as GameState;
    if (typeof s !== 'object' || s === null || s.v !== 1) return false;
    if (!['setup', 'intro', 'play', 'won', 'lost'].includes(s.phase)) return false;
    for (const n of [s.seed, s.rs, s.startedAt]) if (typeof n !== 'number' || !Number.isFinite(n)) return false;
    if (!int(s.game, 0, 1e6) || !int(s.seq, 0, 1e9) || !int(s.turnNo, 0, 1e6) || !seat(s.turn) || !seat(s.opener)) return false;
    if (!isCampaign(s.campaign)) return false;
    const u = s.setup;
    if (!NIGHTS.includes(u.night) || !LEVELS.includes(u.level) || !pair(u.who) || !pair(u.ready) || u.who[0] === u.who[1]) return false;
    if (!u.who.every((w) => KEEPERS.includes(w)) || !u.ready.every((r) => typeof r === 'boolean') || !isOpen(s.campaign, u.night)) return false;
    if (!pair(s.players) || !pair(s.stats) || !Array.isArray(s.log) || !Array.isArray(s.order)) return false;
    if (s.phase === 'setup') { viewFor(s, 0); return s.last === null || typeof s.last === 'object'; }
    if (s.game < 1) return false;

    // every card of the night exactly once
    if (!allCards(s).every(card) || s.store.open.length !== RULES.open) return false;
    const cards = allCards(s);
    if (new Set(cards.map((c) => c.u)).size !== cards.length) return false;
    if (!sameBag(cards.map((c) => c.c), [...startingDeck(u.who[0]), ...startingDeck(u.who[1]), ...storeroom(u.night)])) return false;
    if (s.store.open.includes(null) && s.store.deck.length > 0) return false;

    // every exhibit exactly once, in its hall
    const r = rulesFor(s); const def = nightOf(u.night);
    const awake = (a: Awake): boolean => isExhibit(a.id) && int(a.put, 0, a.need - 1) && int(a.now, 0, a.put) && typeof a.fresh === 'boolean' && a.need === Math.max(2, exhibitOf(a.id).need + r.need);
    const seen: string[] = [];
    for (const h of HALLS) {
      const x = s.halls[h];
      if (!int(x.mess, 0, r.limit) || (x.mess >= r.limit && s.phase !== 'lost')) return false;
      const ids = [...x.queue, ...(x.awake ? [x.awake.id] : []), ...x.back];
      if (ids.length !== def.exhibits[h] || !ids.every((id) => isExhibit(id) && exhibitOf(id).hall === h && exhibitOf(id).from <= u.night)) return false;
      if (x.awake && !awake(x.awake)) return false;
      seen.push(...ids);
    }
    if (def.roam) { if (s.roam ? s.roam.id !== def.roam || !HALLS.includes(s.roam.hall) || !awake(s.roam) : !s.order.includes(def.roam)) return false; seen.push(def.roam); }
    else if (s.roam) return false;
    if (new Set(seen).size !== seen.length) return false;
    if (!sameBag(s.order, [...HALLS.flatMap((h) => s.halls[h].back), ...(def.roam && !s.roam ? [def.roam] : [])])) return false;

    // the event deck
    const ev = [...s.events.deck, ...s.events.gone, ...(s.events.now ? [s.events.now] : [])];
    if (!ev.every(isEvent) || !sameBag(ev, eventDeck(u.night, s.events.late ? 0 : r.calm, s.events.late))) return false;

    for (const p of s.players) {
      if (!int(p.pep, 1, RULES.pepMax) || !int(p.gift.coin, 0, 99) || !int(p.gift.str, 0, 99) || !int(p.gift.draw, 0, 99)) return false;
      if (p.aides.some((c) => !cardOf(c.c).aide)) return false;
    }
    if (s.players[0].who !== u.who[0] || s.players[1].who !== u.who[1]) return false;
    if (!int(s.pool.coins, -99, 999) || !int(s.pool.str, -99, 999) || typeof s.tossed !== 'boolean' || typeof s.knack !== 'boolean') return false;
    if (!s.log.every((e) => typeof e === 'object' && e !== null && LOG_KINDS.includes(e.k) && seat(e.seat) && Number.isInteger(e.seq))) return false;
    if ((s.phase === 'won' || s.phase === 'lost') !== (s.last !== null)) return false;
    if (s.phase === 'won' && (s.roam || HALLS.some((h) => s.halls[h].awake || s.halls[h].queue.length > 0))) return false;
    if (s.phase === 'lost' && !HALLS.some((h) => s.halls[h].mess >= r.limit)) return false;
    viewFor(s, 0); viewFor(s, 1);
    return true;
  } catch {
    return false;
  }
}
