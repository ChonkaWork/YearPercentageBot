// The staged reveal at the end of the game (docs/PLAN.md 12) as a pure timeline: `revealScript` lists the timed steps,
// `frameAt` says what is on the screen at time t. `Reveal.tsx` only draws a frame.
import { cardOf, patronOf } from '../content/cards';
import type { CardId, Color, GameView, PatronId, Seat, Tier } from '../shared/types';

export type RevealStepId = 'close' | 'cards' | 'patrons' | 'total' | 'table';

/** One pysanka landing in its colour column. */
export interface Drop { at: number; seat: Seat; card: CardId; color: Color; tier: Tier; points: number }
/** One visitor walking to its master. */
export interface Walk { at: number; seat: Seat; patron: PatronId; points: number }

export interface RevealScript {
  steps: { id: RevealStepId; at: number }[];
  drops: Drop[];
  walks: Walk[];
  /** the pause on the visitors step when nobody came to anybody (the «revealNoPatrons» line) */
  noPatrons: boolean;
  cardInterval: number;
  walkMs: number;
  totalMs: number;                  // when the table of 3.4 takes over
}

export const T = { cards: 1400, cardCap: 140, cardSpan: 2800, patronsGap: 500, walkMs: 600, walkLead: 300, noPatronsMs: 900, toTotal: 1000, toTable: 800 };

/** Every painted pysanka drops in turn, tier 1 first, the two masters alternating; then each visitor walks over; then the totals. */
export function revealScript(view: GameView): RevealScript {
  const queues: Drop[][] = ([0, 1] as Seat[]).map((seat) => view.players[seat].cards
    .map((card, i) => ({ card, i, def: cardOf(card) }))
    .sort((x, y) => x.def.tier - y.def.tier || x.i - y.i)
    .map(({ card, def }) => ({ at: 0, seat, card, color: def.color, tier: def.tier, points: def.points })));
  const total = queues[0].length + queues[1].length;
  const cardInterval = total === 0 ? 0 : Math.min(T.cardCap, T.cardSpan / total);
  const drops: Drop[] = [];
  const idx = [0, 0];
  let seat: Seat = 0;
  for (let i = 0; i < total; i++) {
    if (idx[seat] >= queues[seat].length) seat = seat === 0 ? 1 : 0;
    drops.push({ ...queues[seat][idx[seat]++], at: Math.round(T.cards + i * cardInterval) });
    seat = seat === 0 ? 1 : 0;
  }
  const cardsEnd = Math.round(T.cards + total * cardInterval);

  const patronsAt = cardsEnd + T.patronsGap;
  const pq: Walk[][] = ([0, 1] as Seat[]).map((s) => view.players[s].patrons.map((patron) => ({ at: 0, seat: s, patron, points: patronOf(patron).points })));
  const walks: Walk[] = [];
  const pi = [0, 0];
  let ps: Seat = 0;
  for (let i = 0; i < pq[0].length + pq[1].length; i++) {
    if (pi[ps] >= pq[ps].length) ps = ps === 0 ? 1 : 0;
    walks.push({ ...pq[ps][pi[ps]++], at: patronsAt + T.walkLead + i * T.walkMs });
    ps = ps === 0 ? 1 : 0;
  }
  const noPatrons = walks.length === 0;
  const patronsEnd = patronsAt + (noPatrons ? T.noPatronsMs : T.walkLead + walks.length * T.walkMs);
  const totalAt = patronsEnd + T.toTotal;
  return {
    steps: [{ id: 'close', at: 0 }, { id: 'cards', at: T.cards }, { id: 'patrons', at: patronsAt }, { id: 'total', at: totalAt }, { id: 'table', at: totalAt + T.toTable }],
    drops, walks, noPatrons, cardInterval, walkMs: T.walkMs, totalMs: totalAt + T.toTable,
  };
}

export interface RevealFrame {
  step: RevealStepId;
  dropped: [Drop[], Drop[]];        // the pysanky that have landed, per seat, in landing order
  arrived: [Walk[], Walk[]];        // the visitors that have reached their master
  walking: { walk: Walk; k: number } | null;
  renown: [number, number];         // the running counters
  totals: boolean;                  // the final totals are on show
}

export function frameAt(script: RevealScript, t: number): RevealFrame {
  let step: RevealStepId = 'close';
  for (const s of script.steps) if (t >= s.at) step = s.id;
  const dropped: [Drop[], Drop[]] = [[], []];
  const arrived: [Walk[], Walk[]] = [[], []];
  const renown: [number, number] = [0, 0];
  for (const d of script.drops) if (t >= d.at) { dropped[d.seat].push(d); renown[d.seat] += d.points; }
  let walking: RevealFrame['walking'] = null;
  for (const w of script.walks) {
    if (t >= w.at + script.walkMs) { arrived[w.seat].push(w); renown[w.seat] += w.points; }
    else if (t >= w.at) walking = { walk: w, k: (t - w.at) / script.walkMs };
  }
  return { step, dropped, arrived, walking, renown, totals: step === 'total' || step === 'table' };
}
