// What a tap means (docs/PLAN.md 5). Pure: every function looks at the newest view and says what to do; src/ui/table/actions.ts
// does it. No rule is repeated here: `whyNot`, `waysToPlay`, `previewIntent` and `guideFor` of the engine answer every question.
import { guideFor, type Guide } from '../ai/guide.ts';
import { cardOf, needsChoice, needsHall } from '../content/cards.ts';
import { UK, burnText, cardLine, cardName, cardText, fmt, hintText, previewText, type Names } from '../content/uk.ts';
import { previewIntent } from '../engine/preview.ts';
import { costNow, exhibitAt, rulesFor, whyNot } from '../engine/rules.ts';
import { HALLS, SPOTS, other, type Card, type GameView, type Hall, type Intent, type Seat, type Spot } from '../shared/types.ts';
import type { Chosen, TableSheet } from '../state/store.ts';

export type Deed =
  | { k: 'send'; intent: Intent; as?: Seat }
  | { k: 'choose'; chosen: Chosen }
  | { k: 'sheet'; sheet: TableSheet }
  | { k: 'say'; text: string }                    // the hint line says why nothing happens
  | { k: 'warn' };                                // the end of the turn asks once more

const say = (text: string): Deed => ({ k: 'say', text });
const send = (intent: Intent, as?: Seat): Deed => (as === undefined ? { k: 'send', intent } : { k: 'send', intent, as });

/** A chosen card and what it still needs. `by` = whose hand it is from (not `v.you` only on one phone). */
export type Choosing =
  | { k: 'card'; card: Card; by: Seat; toss: boolean; pick: 0 | 1 | null; needs: 'half' | 'hall' | null }
  | { k: 'store'; slot: number; card: Card; cost: number };

/** What is chosen, if it still means something: the card is still there and may still be played, tossed or paid. */
export function choosing(v: GameView, chosen: Chosen): Choosing | null {
  if (!chosen || v.phase !== 'play') return null;
  if (chosen.k === 'store') {
    const card = v.store.open[chosen.slot] ?? null;
    if (!card || whyNot(v, v.you, { t: 'buy', slot: chosen.slot }) !== null) return null;
    return { k: 'store', slot: chosen.slot, card, cost: costNow(v, card.c) };
  }
  const by: Seat = v.players[v.you].hand.some((c) => c.u === chosen.u) ? v.you : other(v.you);
  const card = v.players[by].hand.find((c) => c.u === chosen.u);
  if (!card) return null;
  const toss = by !== v.turn;
  if (toss && (!rulesFor(v).toss || v.tossed)) return null;
  const pick = cardOf(card.c).or ? chosen.pick : 0;
  return { k: 'card', card, by, toss, pick, needs: pick === null ? 'half' : needsHall(card.c, pick) ? 'hall' : null };
}

/** The intent a chosen card becomes in that hall (null for a card that needs none). */
export function intentOf(c: Choosing & { k: 'card' }, hall: Hall | null): Intent {
  return { t: c.toss ? 'toss' : 'play', card: c.card.u, pick: c.pick ?? 0, hall };
}
const deed = (v: GameView, c: Choosing & { k: 'card' }, hall: Hall | null): Deed => {
  const intent = intentOf(c, hall);
  const no = whyNot(v, c.by, intent);
  return no ? say(UK.errors[no]) : send(intent, c.by === v.you ? undefined : c.by);
};

// ---------- taps ----------

/** A card of my hand. */
export function tapCard(v: GameView, chosen: Chosen, u: number): Deed {
  const card = v.players[v.you].hand.find((c) => c.u === u);
  if (!card) return say(UK.errors.no_card);
  const same = chosen?.k === 'card' && chosen.u === u;
  if (v.turn === v.you) {
    if (same) return { k: 'choose', chosen: null };
    if (!needsChoice(card)) return send({ t: 'play', card: u, pick: 0, hall: null });
    return { k: 'choose', chosen: { k: 'card', u, pick: cardOf(card.c).or ? null : 0 } };
  }
  if (!rulesFor(v).toss) return say(UK.why.notTossing);
  if (v.tossed) return say(UK.why.alreadyTossed);
  return { k: 'choose', chosen: same ? null : { k: 'card', u, pick: cardOf(card.c).or ? null : 0 } };
}

/** A card of the partner's hand, on one phone: they toss it over the table. */
export function tapMateCard(v: GameView, chosen: Chosen, u: number): Deed {
  if (v.tossed) return say(UK.why.alreadyTossed);
  const card = v.players[other(v.you)].hand.find((c) => c.u === u);
  if (!card) return say(UK.errors.no_card);
  if (chosen?.k === 'card' && chosen.u === u) return { k: 'choose', chosen: null };
  return { k: 'choose', chosen: { k: 'card', u, pick: cardOf(card.c).or ? null : 0 } };
}

/** One of the two halves of an «або» card. */
export function tapHalf(v: GameView, chosen: Chosen, pick: 0 | 1): Deed {
  const c = choosing(v, chosen);
  if (!c || c.k !== 'card') return say(UK.now.either);
  if (needsHall(c.card.c, pick)) return { k: 'choose', chosen: { k: 'card', u: c.card.u, pick } };
  return deed(v, { ...c, pick, needs: null }, null);
}

/** Anywhere in the column of a hall while a card waits for a hall; else its sheet. */
export function tapHall(v: GameView, chosen: Chosen, hall: Hall): Deed {
  const c = choosing(v, chosen);
  if (c?.k === 'card') return c.needs === 'hall' ? deed(v, c, hall) : say(c.needs === 'half' ? UK.now.either : hintOf(v, c, ['', '']));
  return { k: 'sheet', sheet: { k: 'hall', hall } };
}

export function tapExhibit(v: GameView, chosen: Chosen, at: Spot): Deed {
  if (at !== 'roam' && choosing(v, chosen)?.k === 'card') return tapHall(v, chosen, at);
  if (exhibitAt(v, at) === null) return at === 'roam' ? say(UK.errors.no_exhibit) : { k: 'sheet', sheet: { k: 'hall', hall: at } };
  if (v.turn !== v.you) return { k: 'sheet', sheet: { k: 'exhibit', at } };
  if (whyNot(v, v.you, { t: 'calm', at }) === null) return send({ t: 'calm', at });
  return v.players[v.you].hand.some((c) => givesStrength(v, c)) ? say(UK.why.noStr) : { k: 'sheet', sheet: { k: 'exhibit', at } };
}
const givesStrength = (v: GameView, c: Card): boolean => {
  const d = cardOf(c.c);
  return [...d.effects, ...(d.or ?? [])].some((e) => e.k === 'str' || (e.k === 'strPer' && SPOTS.some((x) => exhibitAt(v, x))));
};

export function tapTake(v: GameView, at: Spot): Deed {
  const no = whyNot(v, v.you, { t: 'take', at });
  return no ? say(UK.errors[no]) : send({ t: 'take', at });
}

export function tapStore(v: GameView, chosen: Chosen, slot: number): Deed {
  const card = v.store.open[slot];
  if (!card) return say(UK.errors.no_slot);
  if (chosen?.k === 'store' && chosen.slot === slot) return { k: 'choose', chosen: null };
  const no = whyNot(v, v.you, { t: 'buy', slot });
  return no === null ? { k: 'choose', chosen: { k: 'store', slot } } : { k: 'sheet', sheet: { k: 'card', c: card.c } };
}
/** Why a card of the storeroom cannot be bought now; null when it can. Stands on its sheet. */
export function storeNote(v: GameView, c: string): string | null {
  const slot = v.store.open.findIndex((x) => x?.c === c);
  if (slot < 0 || v.phase !== 'play' || v.turn !== v.you) return null;
  const need = costNow(v, c);
  return need > v.pool.coins ? fmt(UK.why.noCoins, { need, have: Math.max(0, v.pool.coins) }) : null;
}

export function tapPlayAll(v: GameView, names: Names): Deed {
  if (v.turn !== v.you) return say(fmt(UK.why.notYours, { name: names[v.turn] }));
  const no = whyNot(v, v.you, { t: 'playAll' });
  if (no === null) return send({ t: 'playAll' });
  return say(v.players[v.you].hand.length === 0 ? UK.why.emptyHand : UK.errors.no_plain);
}

export function tapBuy(v: GameView, chosen: Chosen): Deed {
  const c = choosing(v, chosen);
  return c?.k === 'store' ? send({ t: 'buy', slot: c.slot }) : say(UK.errors.no_slot);
}

/** «Підкинути»: a card that still needs a hall or a half says so. */
export function tapToss(v: GameView, chosen: Chosen): Deed {
  const c = choosing(v, chosen);
  if (c?.k !== 'card') return say(v.tossed ? UK.why.alreadyTossed : UK.errors.your_turn);
  if (c.needs === 'half') return say(UK.now.either);
  return c.needs === 'hall' ? say(UK.errors.need_hall) : deed(v, c, null);
}

/** What would be lost by ending the turn now: exactly what the guide would still do, so that the two never contradict. */
export function endWarning(v: GameView): string | null {
  const g = guideFor(v);
  switch (g.k) {
    case 'plain': case 'choice': return UK.endWarn.cards;
    case 'calm': return burnText(v.pool.str, 'str');
    case 'buy': return burnText(v.pool.coins, 'coin');
    case 'end': return null;
  }
}
export function tapEnd(v: GameView, warned: boolean, names: Names): Deed {
  if (v.turn !== v.you) return say(fmt(UK.why.notYours, { name: names[v.turn] }));
  return warned || endWarning(v) === null ? send({ t: 'end' }) : { k: 'warn' };
}

// ---------- what the table says and lights up ----------

/** The hint line while something is chosen (5.2). */
export function hintOf(v: GameView, c: Choosing, names: Names): string {
  if (c.k === 'store') return cardText(c.card.c);
  if (c.needs === 'half') return UK.now.either;
  if (c.needs === 'hall') return UK.now.hall;
  const p = previewIntent(v, c.by, intentOf(c, null));
  return (p.ok && previewText(p.preview, names)) || cardText(c.card.c);
}

/** What a chosen card would do to each hall: «−2» stands in its column. */
export function hallChanges(v: GameView, c: Choosing | null): Record<Hall, number> | null {
  if (c?.k !== 'card' || c.needs !== 'hall') return null;
  const change = (hall: Hall): number => {
    const p = previewIntent(v, c.by, intentOf(c, hall));
    return p.ok ? p.preview.entries.reduce((n, e) => n + (e.k === 'mess' && e.hall === hall ? e.n : 0), 0) : 0;
  };
  return Object.fromEntries(HALLS.map((h) => [h, change(h)])) as Record<Hall, number>;
}

/** The two halves of an «або» card, as they stand on its line. */
export function halvesOf(c: string): [string, string] {
  const [a, b] = cardLine(c).split(' або ');
  return [a, b ?? a];
}

/** What can be tapped now to go on (3.3). On night 1 one place, later every place; `best` = the one the guide would take. */
export interface Glow {
  playAll: boolean; end: boolean; toss: boolean;
  cards: number[]; spots: Spot[]; slots: number[]; halls: Hall[]; best: Hall | null;
}
export const NO_GLOW: Glow = { playAll: false, end: false, toss: false, cards: [], spots: [], slots: [], halls: [], best: null };

export function glowOf(v: GameView, g: Guide | null, point: boolean, c: Choosing | null, botWants: number | null): Glow {
  if (v.phase !== 'play') return NO_GLOW;
  if (c?.k === 'store') return NO_GLOW;
  if (c?.k === 'card') {
    if (c.needs !== 'hall') return { ...NO_GLOW, toss: c.toss && c.needs === null };
    const best = point && g?.k === 'choice' && g.card.u === c.card.u ? g.hall : null;
    return { ...NO_GLOW, halls: [...HALLS], best };
  }
  if (v.turn !== v.you || !g) {
    const mine = v.players[v.you].hand;
    if (botWants !== null) return { ...NO_GLOW, cards: mine.filter((x) => x.u === botWants).map((x) => x.u) };
    return NO_GLOW;
  }
  switch (g.k) {
    case 'plain': return { ...NO_GLOW, playAll: true };
    case 'choice': return { ...NO_GLOW, cards: point ? [g.card.u] : v.players[v.you].hand.filter(needsChoice).map((x) => x.u) };
    case 'calm': return { ...NO_GLOW, spots: point ? [g.at] : SPOTS.filter((x) => exhibitAt(v, x) !== null) };
    case 'buy': return { ...NO_GLOW, slots: point ? [g.slot] : v.store.open.flatMap((x, i) => (x && costNow(v, x.c) <= v.pool.coins ? [i] : [])) };
    case 'end': return { ...NO_GLOW, end: true };
  }
}

/** The hint line when nothing is chosen and nothing plays (4.5). */
export function idleHint(v: GameView, g: Guide | null, point: boolean, names: Names, botWants: number | null): string {
  const wanted = botWants === null ? undefined : v.players[v.you].hand.find((c) => c.u === botWants);
  return wanted ? fmt(UK.now.botWants, { card: cardName(wanted.c) }) : hintText(v, g, point, names);
}
