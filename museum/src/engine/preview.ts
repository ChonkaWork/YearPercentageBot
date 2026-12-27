// What an intent would do, before it is done, and what the museum could do next (docs/PLAN.md 7.4). Both run the real engine on
// a stand-in for the hidden decks, so a preview can never disagree with the rules; what nobody can know is left out.
import { eventDeck } from '../content/events.ts';
import { HALLS, other } from '../shared/types.ts';
import type { Card, Forecast, GameState, GameView, Hall, Intent, IntentError, LogEntry, PlayerView, Player, Preview, Seat } from '../shared/types.ts';
import { applyIntent, beginTurn, copyState } from './engine.ts';
import { rulesFor } from './rules.ts';

const HIDDEN: Card = { u: -1, c: 'change' };       // stands for a card that nobody knows
/** A state that looks like the view. Hidden decks hold stand-ins; nobody else sleeps than an unknown somebody. */
export function stateFromView(v: GameView): GameState {
  const player = (p: PlayerView): Player => ({ who: p.who, deck: p.deck.map((c, i) => ({ u: -100 - i, c })), hand: p.hand.slice(), played: p.played.slice(), discard: p.discard.slice(),
    aides: p.aides.slice(), pep: p.pep, gift: { ...p.gift } });
  const hall = (h: Hall): GameState['halls'][Hall] => ({ mess: v.halls[h].mess, awake: v.halls[h].awake ? { ...v.halls[h].awake } : null, queue: Array<string>(v.halls[h].asleep).fill('boar'), back: v.halls[h].back.slice() });
  return { v: 1, seed: 0, rs: 1, game: v.game, phase: v.phase, campaign: v.campaign, setup: { ...v.setup, who: [...v.setup.who], ready: [...v.setup.ready] }, opener: v.opener, turn: v.turn, turnNo: v.turnNo,
    halls: { nature: hall('nature'), antiq: hall('antiq'), home: hall('home') }, roam: v.roam ? { ...v.roam } : null, players: [player(v.players[0]), player(v.players[1])],
    pool: { ...v.pool }, tossed: v.tossed, knack: v.knack, store: { deck: Array<Card>(v.store.left).fill(HIDDEN), open: v.store.open.slice() },
    events: { deck: v.events.left.slice(), gone: [], now: v.events.now, late: v.events.late }, order: v.order.slice(), stats: [{ ...v.stats[0] }, { ...v.stats[1] }],
    log: [], seq: v.seq, startedAt: 0, finishedAt: null, last: v.last };
}

/** `end` is previewed only up to the end of the turn: what comes after it belongs to the museum (see `forecast`). */
export function previewIntent(v: GameView, seat: Seat, intent: Intent): { ok: true; preview: Preview } | { ok: false; error: IntentError } {
  const r = applyIntent(stateFromView(v), seat, intent, 0);
  if (!r.ok) return r;
  const s = r.state; const entries: LogEntry[] = []; let draws = 0; let back: string | null = null;
  for (const e of s.log) {
    if (e.k === 'draw') { draws += e.cards.length; entries.push({ ...e, cards: [] }); }
    else if (e.k === 'buy') entries.push({ ...e, next: null });
    else entries.push(e);
    if (e.k === 'back') back = e.id;
    if (e.k === 'end') break;
  }
  return { ok: true, preview: { entries, draws, pool: { ...s.pool }, back, wins: s.phase === 'won' } };
}

/** The next danger phase as it would be if the turn ended now: every event that can still come is tried once. */
export function forecast(v: GameView): Forecast {
  const halls = Object.fromEntries(HALLS.map((h) => [h, { min: 99, max: -99 }])) as Forecast['halls'];
  if (v.phase !== 'play') return { halls: { nature: { min: 0, max: 0 }, antiq: { min: 0, max: 0 }, home: { min: 0, max: 0 } }, risk: 0, hall: null };
  const base = stateFromView(v);
  const left = v.events.left.length > 0 ? v.events.left : eventDeck(rulesFor(v), true);
  const lost: Record<Hall, number> = { nature: 0, antiq: 0, home: 0 }; let bad = 0;
  const seen = new Map<string, Hall | null>();
  for (const id of left) {
    let hall = seen.get(id);
    if (hall === undefined) {
      const d = copyState(base); d.events.deck = [id]; d.events.now = null;
      beginTurn(d, other(v.turn));
      for (const h of HALLS) { const n = d.halls[h].mess - v.halls[h].mess; halls[h].min = Math.min(halls[h].min, n); halls[h].max = Math.max(halls[h].max, n); }
      hall = d.phase === 'lost' && d.last ? d.last.lostHall : null;
      seen.set(id, hall);
    }
    if (hall) { lost[hall] += 1; bad += 1; }
  }
  return { halls, risk: bad / left.length, hall: bad === 0 ? null : HALLS.reduce((a, b) => (lost[b] > lost[a] ? b : a)) };
}
