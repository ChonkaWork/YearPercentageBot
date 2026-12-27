// Plays log entries back onto the table a phone was showing (docs/PLAN.md 6): the pictures between the last view and the new
// one, so that the danger phase and the partner's moves are shown entry by entry. Pure; the log carries everything needed.
import { eventDeck } from '../content/events.ts';
import { cardOf, RULES } from '../content/cards.ts';
import type { Card, GameView, Hall, HallView, Keeper, LogEntry, PlayerView, Seat, Spot } from '../shared/types.ts';
import { other } from '../shared/types.ts';
import { rulesFor } from './rules.ts';

/** The part of a view that changes during a night. A GameView is a Shown as it is. */
export type Shown = Pick<GameView, 'setup' | 'turn' | 'turnNo' | 'halls' | 'roam' | 'players' | 'pool' | 'tossed' | 'knack' | 'store' | 'events' | 'order'>;

/** The caretakers whose ability is there once in every turn of theirs. */
const ONCE: readonly Keeper[] = ['stefa', 'maryana'];
const without = (list: readonly Card[], u: number): Card[] => list.filter((c) => c.u !== u);

/** The table after one log entry. The input is not changed. */
export function applyEntry(t: Shown, e: LogEntry): Shown {
  const hall = (h: Hall, f: (x: HallView) => Partial<HallView>): Shown => ({ ...t, halls: { ...t.halls, [h]: { ...t.halls[h], ...f(t.halls[h]) } } });
  const player = (s: Seat, f: (p: PlayerView) => Partial<PlayerView>): Shown => {
    const next = { ...t.players[s], ...f(t.players[s]) };
    return { ...t, players: s === 0 ? [next, t.players[1]] : [t.players[0], next] };
  };
  const exhibit = (at: Spot, f: { put?: number; now?: number; fresh?: boolean }): Shown => {
    if (at === 'roam') return t.roam ? { ...t, roam: { ...t.roam, ...f } } : t;
    return hall(at, (x) => ({ awake: x.awake ? { ...x.awake, ...f } : null }));
  };
  switch (e.k) {
    case 'night': case 'dawn': case 'aide': case 'won': case 'lost': return t;
    case 'knack': return e.who === 'stefa' || e.who === 'maryana' ? { ...t, knack: false } : t;
    case 'doze': return player(e.who, () => ({ pep: e.now }));
    case 'turn': {
      const n = player(e.seat, () => ({ gift: { coin: 0, str: 0, draw: 0 } }));
      return { ...n, turn: e.seat, turnNo: e.turn, pool: { coins: e.coins, str: e.str }, tossed: false, knack: rulesFor(t).knack && ONCE.includes(n.players[e.seat].who) };
    }
    case 'late': return { ...t, events: { left: eventDeck(rulesFor(t), true).sort(), now: null, late: true } };
    case 'event': { const left = t.events.left.slice(); left.splice(left.indexOf(e.id), 1); return { ...t, events: { ...t.events, left, now: e.id } }; }
    case 'act': return exhibit(e.at, { fresh: false });
    case 'walk': return t.roam ? { ...t, roam: { ...t.roam, hall: e.hall, fresh: false } } : t;
    case 'mess': return hall(e.hall, () => ({ mess: e.now }));
    case 'pool': return { ...t, pool: { coins: t.pool.coins + e.coins, str: t.pool.str + e.str } };
    case 'pep': return player(e.who, () => ({ pep: e.now }));
    case 'drop': return player(e.who, (p) => ({ hand: without(p.hand, e.card.u), discard: [...p.discard, e.card] }));
    case 'rest': return exhibit(e.at, { put: e.now });
    case 'wake': return hall(e.at, (h) => ({ awake: { id: e.id, need: e.need, put: 0, now: 0, fresh: true }, asleep: h.asleep - 1 }));
    case 'play': return player(e.seat, (p) => (cardOf(e.card.c).aide ? { hand: without(p.hand, e.card.u), aides: [...p.aides, e.card] } : { hand: without(p.hand, e.card.u), played: [...p.played, e.card] }));
    case 'toss': return { ...player(other(e.seat), (p) => ({ hand: without(p.hand, e.card.u), discard: [...p.discard, e.card] })), tossed: true };
    case 'draw': return player(e.who, (p) => {
      const deck = [...p.deck, ...(e.shuffled ? p.discard.map((c) => c.c) : [])].sort();
      for (const c of e.cards) deck.splice(deck.indexOf(c.c), 1);
      return { hand: [...p.hand, ...e.cards], deck, discard: e.shuffled ? [] : p.discard };
    });
    case 'gift': return player(e.to, (p) => ({ gift: { ...p.gift, [e.what]: p.gift[e.what] + e.n } }));
    case 'buy': {
      const n = player(e.seat, (p) => ({ discard: [...p.discard, e.card] }));
      return { ...n, pool: { coins: t.pool.coins - e.cost, str: t.pool.str }, store: { open: t.store.open.map((c, i) => (i === e.slot ? e.next : c)), left: t.store.left - (e.next ? 1 : 0) } };
    }
    case 'calm': {
      const cur = e.at === 'roam' ? t.roam : t.halls[e.at].awake;
      return { ...exhibit(e.at, { put: e.now, now: (cur?.now ?? 0) + e.n }), pool: { coins: t.pool.coins, str: t.pool.str - e.n } };
    }
    case 'back': return { ...(e.at === 'roam' ? { ...t, roam: null } : hall(e.at, (h) => ({ awake: null, back: [...h.back, e.id] }))), order: [...t.order, e.id] };
    case 'end': {
      const n = player(e.seat, (p) => ({ discard: [...p.discard, ...p.played, ...p.hand], played: [], hand: [] }));
      const still = <T extends { now: number }>(x: T | null): T | null => (x ? { ...x, now: 0 } : null);
      return { ...n, pool: { coins: 0, str: 0 }, roam: still(t.roam),
        halls: { nature: { ...t.halls.nature, awake: still(t.halls.nature.awake) }, antiq: { ...t.halls.antiq, awake: still(t.halls.antiq.awake) }, home: { ...t.halls.home, awake: still(t.halls.home.awake) } } };
    }
  }
}

/** The entries that lead from one view to the next, or null when they cannot be played back: another night, or the log no
 *  longer reaches back to the old view. Then the new view is simply shown. */
export function entriesBetween(prev: GameView | null, next: GameView): LogEntry[] | null {
  if (!prev || prev.game !== next.game || prev.seq > next.seq) return null;
  const fresh = next.log.filter((e) => e.seq > prev.seq);
  return fresh.length === next.seq - prev.seq && fresh.length <= RULES.logKeep ? fresh : null;
}

/** Splits a run of entries into the steps of the playback: one step = one thing that happens and everything that follows from
 *  it. Step heads: `turn`, `dawn`, `late`, `event`, `act`, `walk`, `wake`, `aide`, `knack` (a ability at the start of a turn), `play`,
 *  `toss`, `buy`, `calm`, `end`, `won`, `lost`. */
export interface Step { head: LogEntry; then: LogEntry[] }
const HEADS: readonly LogEntry['k'][] = ['night', 'turn', 'dawn', 'late', 'event', 'act', 'walk', 'wake', 'aide', 'play', 'toss', 'buy', 'calm', 'end', 'won', 'lost'];
export function stepsOf(entries: readonly LogEntry[]): Step[] {
  const steps: Step[] = [];
  for (const e of entries) {
    const own = HEADS.includes(e.k) || steps.length === 0 || (e.k === 'knack' && e.who === 'hnat');
    if (own) steps.push({ head: e, then: [] }); else steps[steps.length - 1].then.push(e);
  }
  return steps;
}
/** Is this step part of the danger phase? (Shown big and slow; everything else is quick.) */
export function isDanger(s: Step): boolean { return s.head.k === 'dawn' || s.head.k === 'late' || s.head.k === 'event' || s.head.k === 'act' || s.head.k === 'walk' || s.head.k === 'wake'; }
