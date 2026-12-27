// Hand-made tables for tests: say what matters, the rest is a quiet night. Also used by the e2e specs through the debug API.
import type { CardId, Card, EventId, ExhibitId, GameState, Hall, Intent, Keeper, Level, NightNo, Seat } from '../shared/types.ts';
import { HALLS } from '../shared/types.ts';
import { RULES } from '../content/cards.ts';
import { exhibitOf } from '../content/exhibits.ts';
import { ALL_OPEN } from '../content/nights.ts';
import { applyIntent, newGame } from './engine.ts';
import { rulesFor } from './rules.ts';

export interface Scene {
  night?: NightNo; level?: Level; who?: [Keeper, Keeper];
  turn?: Seat; turnNo?: number;
  mess?: [number, number, number];
  awake?: Partial<Record<Hall, [ExhibitId, number] | null>>;     // id and the strength already on it; a hall not named is quiet
  asleep?: Partial<Record<Hall, ExhibitId[]>>;                   // the next one LAST
  roam?: [Hall, number] | null;                                  // night 6: where the mammoth stands and the strength on it
  hands?: [CardId[], CardId[]];
  decks?: [CardId[], CardId[]];                                  // the next card FIRST
  discards?: [CardId[], CardId[]];
  aides?: [CardId[], CardId[]];
  pool?: { coins?: number; str?: number };
  open?: (CardId | null)[]; shop?: CardId[];                     // the storeroom, and what comes after (next FIRST)
  events?: EventId[];                                            // next FIRST
  pep?: [number, number];
  knack?: boolean; tossed?: boolean;
}

export function scene(o: Scene = {}): GameState {
  const s = begin(newGame(1, { campaign: ALL_OPEN, night: o.night ?? 1, level: o.level ?? 'normal', who: o.who ?? ['stefa', 'hnat'] }));
  let u = 1000; const cards = (ids: readonly CardId[] = []): Card[] => ids.map((c) => ({ u: ++u, c }));
  const need = (id: ExhibitId): number => exhibitOf(id).need + rulesFor(s).need;
  const mess = o.mess ?? [0, 0, 0];
  HALLS.forEach((h, i) => {
    const a = o.awake?.[h];
    s.halls[h] = { mess: mess[i], awake: a ? { id: a[0], need: need(a[0]), put: a[1], now: 0, fresh: false } : null, queue: o.asleep?.[h]?.slice() ?? [], back: [] };
  });
  s.roam = o.roam ? { id: 'mammoth', need: need('mammoth'), put: o.roam[1], now: 0, fresh: false, hall: o.roam[0] } : null;
  for (const q of [0, 1] as Seat[]) {
    const p = s.players[q];
    p.hand = cards(o.hands?.[q]); p.deck = cards(o.decks?.[q] ?? Array<CardId>(10).fill('change')).reverse(); p.discard = cards(o.discards?.[q]);
    p.aides = cards(o.aides?.[q]); p.played = []; p.pep = o.pep?.[q] ?? RULES.pepMax;
  }
  s.pool = { coins: o.pool?.coins ?? 0, str: o.pool?.str ?? 0 };
  s.store = { open: (o.open ?? [null, null, null, null]).map((c) => (c ? cards([c])[0] : null)), deck: cards(o.shop).reverse() };
  s.events = { deck: (o.events ?? Array<EventId>(10).fill('hush')).slice().reverse(), gone: [], now: null, late: false };
  s.turn = o.turn ?? 0; s.turnNo = o.turnNo ?? 5; s.tossed = o.tossed ?? false; s.knack = o.knack ?? false;
  s.order = []; s.log = []; s.seq = 0;
  return s;
}
/** A room taken through setup and intro into its first turn. */
export function begin(s: GameState): GameState {
  let x = s;
  for (const t of [{ t: 'ready', on: true }, { t: 'start' }] as Intent[]) for (const q of [0, 1] as Seat[]) x = must(x, q, t);
  return structuredClone(x);
}
/** Applies an intent that must be legal. */
export function must(s: GameState, seat: Seat, intent: Intent, now = 0): GameState {
  const r = applyIntent(s, seat, intent, now);
  if (!r.ok) throw new Error(`${JSON.stringify(intent)}: ${r.error}`);
  return r.state;
}
/** Why it is refused; '' when it is legal. */
export function refusal(s: GameState, seat: Seat, intent: Intent): string { const r = applyIntent(s, seat, intent, 0); return r.ok ? '' : r.error; }
/** The card of a hand by its kind, as an intent to play it. */
export function playing(s: GameState, seat: Seat, c: CardId, hall: Hall | null = null, pick: 0 | 1 = 0): Intent {
  const card = s.players[seat].hand.find((x) => x.c === c);
  if (!card) throw new Error(`no ${c} in the hand`);
  return { t: 'play', card: card.u, pick, hall };
}
