// What a phone receives (docs/PLAN.md 7.1): everything except the seed, the generator, who still sleeps, and the order of any
// deck. What is IN a deck is sent, sorted, because anybody could count it. Both seats get the same picture; only `you` and
// `yourTurn` differ.
import { RULES } from '../content/cards.ts';
import { HALLS } from '../shared/types.ts';
import type { Awake, Card, GameState, GameView, Hall, HallState, HallView, LogEntry, Player, PlayerView, Seat } from '../shared/types.ts';
import { rulesFor } from './rules.ts';

const cards = (a: readonly Card[]): Card[] => a.map((c) => ({ ...c }));
const awake = <T extends Awake>(a: T | null): T | null => (a ? { ...a } : null);
const hall = (h: HallState): HallView => ({ mess: h.mess, awake: awake(h.awake), asleep: h.queue.length, back: h.back.slice() });
const player = (p: Player): PlayerView => ({ who: p.who, hand: cards(p.hand), played: cards(p.played), discard: cards(p.discard), aides: cards(p.aides),
  pep: p.pep, deck: p.deck.map((c) => c.c).sort(), gift: { ...p.gift } });

export function viewFor(s: GameState, seat: Seat): GameView {
  const halls = Object.fromEntries(HALLS.map((h) => [h, hall(s.halls[h])])) as Record<Hall, HallView>;
  return {
    v: 1, you: seat, yourTurn: s.phase === 'play' && s.turn === seat,
    game: s.game, phase: s.phase, campaign: s.campaign, setup: { night: s.setup.night, level: s.setup.level, who: [...s.setup.who], ready: [...s.setup.ready] },
    opener: s.opener, turn: s.turn, turnNo: s.turnNo, limit: rulesFor(s).limit,
    halls, roam: awake(s.roam), players: [player(s.players[0]), player(s.players[1])], pool: { ...s.pool }, tossed: s.tossed, knack: s.knack,
    store: { open: s.store.open.map((c) => (c ? { ...c } : null)), left: s.store.deck.length },
    events: { left: s.events.deck.slice().sort(), now: s.events.now, late: s.events.late },
    order: s.order.slice(), stats: [{ ...s.stats[0] }, { ...s.stats[1] }],
    log: s.log.slice(-RULES.logKeep).map((e): LogEntry => ({ ...e })), seq: s.seq, last: s.last,
  };
}
