// Questions about the table that the engine, the bot and the UI ask alike. Everything here works on a GameState and on a
// GameView, so the UI never has to repeat a rule (docs/PLAN.md 7.1).
import { cardOf, needsChoice, needsHall, RULES } from '../content/cards.ts';
import { isOpen, rulesOf } from '../content/nights.ts';
import { HALLS, KEEPERS, LEVELS, NIGHTS, other, SPOTS } from '../shared/types.ts';
import type { Awake, Campaign, Card, CardId, Hall, Intent, IntentError, Keeper, NightRules, Phase, Roam, Seat, Setup, Spot } from '../shared/types.ts';

/** What a GameState and a GameView have in common. */
export interface Table {
  phase: Phase; campaign: Campaign; setup: Setup; turn: Seat;
  halls: Record<Hall, { mess: number; awake: Awake | null }>;
  roam: Roam | null;
  players: [{ who: Keeper; hand: Card[] }, { who: Keeper; hand: Card[] }];
  pool: { coins: number; str: number };
  tossed: boolean; knack: boolean;
  store: { open: (Card | null)[] };
}

export function rulesFor(t: { setup: Setup }): NightRules { return rulesOf(t.setup.night, t.setup.level); }

export function exhibitAt(t: Pick<Table, 'halls' | 'roam'>, at: Spot): Awake | Roam | null { return at === 'roam' ? t.roam : t.halls[at].awake; }
export function awakeCount(t: Pick<Table, 'halls' | 'roam'>): number { return SPOTS.filter((x) => exhibitAt(t, x) !== null).length; }
/** The hall with the least disorder / with the most; the left one when equal. */
export function tidiest(t: Pick<Table, 'halls'>): Hall { return HALLS.reduce((a, b) => (t.halls[b].mess < t.halls[a].mess ? b : a)); }
export function messiest(t: Pick<Table, 'halls'>): Hall { return HALLS.reduce((a, b) => (t.halls[b].mess > t.halls[a].mess ? b : a)); }

/** What a card of the storeroom costs the caretaker on turn now (Мар'яна buys her first card cheaper). */
export function costNow(t: Table, c: CardId): number {
  const cost = cardOf(c).cost;
  return t.players[t.turn].who === 'maryana' && t.knack && rulesFor(t).knack ? Math.max(1, cost - RULES.discount) : cost;
}

/** Why an intent is refused, or null when it is legal. The engine checks with this and nothing else. */
export function whyNot(t: Table, seat: Seat, i: Intent): IntentError | null {
  const me = t.players[seat];
  switch (i.t) {
    case 'night': return t.phase !== 'setup' ? 'bad_phase' : isOpen(t.campaign, i.night) ? null : 'locked';
    case 'level': return t.phase !== 'setup' ? 'bad_phase' : null;
    case 'keeper': return t.phase !== 'setup' ? 'bad_phase' : t.setup.who[other(seat)] === i.who ? 'taken' : null;
    case 'ready': return t.phase !== 'setup' ? 'bad_phase' : null;
    case 'start': return t.phase !== 'intro' ? 'bad_phase' : null;
    case 'stop': return t.phase !== 'intro' && t.phase !== 'play' ? 'bad_phase' : null;
    case 'again': return t.phase !== 'won' && t.phase !== 'lost' ? 'bad_phase' : null;
    default: break;
  }
  if (t.phase !== 'play') return 'bad_phase';
  if (i.t === 'toss') {
    if (!rulesFor(t).toss) return 'no_toss';
    if (t.turn === seat) return 'your_turn';
    if (t.tossed) return 'tossed';
    return cardError(me.hand, i);
  }
  if (t.turn !== seat) return 'not_your_turn';
  switch (i.t) {
    case 'play': return cardError(me.hand, i);
    case 'playAll': return me.hand.some((c) => !needsChoice(c)) ? null : 'no_plain';
    case 'calm': return exhibitAt(t, i.at) === null ? 'no_exhibit' : t.pool.str < 1 ? 'no_strength' : null;
    case 'take': { const e = exhibitAt(t, i.at); return e === null ? 'no_exhibit' : e.now < 1 ? 'nothing_to_take' : null; }
    case 'buy': { const c = t.store.open[i.slot]; return !c ? 'no_slot' : costNow(t, c.c) > t.pool.coins ? 'no_coins' : null; }
    case 'end': return null;
  }
}
function cardError(hand: readonly Card[], i: { card: number; pick: 0 | 1; hall: Hall | null }): IntentError | null {
  const c = hand.find((x) => x.u === i.card);
  if (!c) return 'no_card';
  if (i.pick === 1 && !cardOf(c.c).or) return 'no_or';
  return needsHall(c.c, i.pick) && i.hall === null ? 'need_hall' : null;
}

/** Every way to play one card. */
export interface Way { card: number; pick: 0 | 1; hall: Hall | null }
export function waysToPlay(c: Card): Way[] {
  const picks: (0 | 1)[] = cardOf(c.c).or ? [0, 1] : [0];
  return picks.flatMap((pick): Way[] => (needsHall(c.c, pick) ? HALLS.map((hall) => ({ card: c.u, pick, hall })) : [{ card: c.u, pick, hall: null }]));
}

export function legalIntents(t: Table, seat: Seat): Intent[] {
  const all: Intent[] = [];
  switch (t.phase) {
    case 'setup':
      all.push(...NIGHTS.map((night): Intent => ({ t: 'night', night })), ...LEVELS.map((level): Intent => ({ t: 'level', level })),
        ...KEEPERS.map((who): Intent => ({ t: 'keeper', who })), { t: 'ready', on: !t.setup.ready[seat] });
      break;
    case 'intro': all.push({ t: 'start' }, { t: 'stop' }); break;
    case 'won': case 'lost': all.push({ t: 'again' }); break;
    case 'play':
      if (t.turn === seat) {
        all.push({ t: 'playAll' }, ...t.players[seat].hand.flatMap((c) => waysToPlay(c).map((w): Intent => ({ t: 'play', ...w }))),
          ...SPOTS.flatMap((at): Intent[] => [{ t: 'calm', at }, { t: 'take', at }]), ...t.store.open.map((_, slot): Intent => ({ t: 'buy', slot })), { t: 'end' });
      } else all.push(...t.players[seat].hand.flatMap((c) => waysToPlay(c).map((w): Intent => ({ t: 'toss', ...w }))));
      all.push({ t: 'stop' });
  }
  return all.filter((i) => whyNot(t, seat, i) === null);
}
/** The same without `stop`: what moves a night forward. */
export function movesOf(t: Table, seat: Seat): Intent[] { return legalIntents(t, seat).filter((i) => i.t !== 'stop'); }
