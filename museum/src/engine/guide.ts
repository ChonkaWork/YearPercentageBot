// «What now»: the one next step that the hint line proposes (docs/PLAN.md 3.3). Plain rules of thumb that anybody can follow
// without knowing why; `npm run sim -- --policy guide` plays whole nights by nothing else, which shows how far they carry.
// It is advice for a person: it never acts, and it says nothing about cards with two halves.
import { cardOf, needsChoice } from '../content/cards.ts';
import type { Card, GameView, Hall, Intent, Spot } from '../shared/types.ts';
import { HALLS, SPOTS } from '../shared/types.ts';
import { costNow, exhibitAt, type Table } from './rules.ts';

export type Guide =
  | { k: 'museum' }                                      // the danger phase is being shown (the UI knows; `guideFor` never says it)
  | { k: 'plain' }                                       // play everything that needs no choice
  | { k: 'choice'; card: Card; hall: Hall | null }       // a card that waits for a choice; hall = where it helps most
  | { k: 'calm'; at: Spot; done: boolean }               // put the strength there; done = that brings it back
  | { k: 'buy'; slot: number }                           // the dearest card you can pay
  | { k: 'end' };                                        // nothing left to do

const messAt = (t: Table, at: Spot): number => t.halls[at === 'roam' ? t.roam!.hall : at].mess;

export function guideFor(t: Table | GameView): Guide {
  const me = t.players[t.turn];
  if (me.hand.some((c) => !needsChoice(c))) return { k: 'plain' };
  if (me.hand.length > 0) {
    const card = me.hand[0];
    const worst = HALLS.reduce((a, b) => (t.halls[b].mess > t.halls[a].mess ? b : a));
    return { k: 'choice', card, hall: cardOf(card.c).or ? null : worst };
  }
  if (t.pool.str > 0) {
    const spots = SPOTS.filter((x) => exhibitAt(t, x) !== null);
    const missing = (x: Spot): number => { const e = exhibitAt(t, x)!; return e.need - e.put; };
    const best = (a: Spot[]): Spot => a.reduce((x, y) => (messAt(t, y) > messAt(t, x) || (messAt(t, y) === messAt(t, x) && missing(y) < missing(x)) ? y : x));
    const now = spots.filter((x) => missing(x) <= t.pool.str);
    if (spots.length > 0) return { k: 'calm', at: best(now.length > 0 ? now : spots), done: now.length > 0 };
  }
  let slot = -1;
  t.store.open.forEach((c, i) => { if (c && costNow(t, c.c) <= t.pool.coins && (slot < 0 || cardOf(c.c).cost > cardOf(t.store.open[slot]!.c).cost)) slot = i; });
  return slot >= 0 ? { k: 'buy', slot } : { k: 'end' };
}

/** The same as an intent: what somebody does who follows the hints to the letter. */
export function followGuide(t: Table): Intent {
  const g = guideFor(t);
  switch (g.k) {
    case 'plain': return { t: 'playAll' };
    case 'choice': return { t: 'play', card: g.card.u, pick: 0, hall: g.hall };
    case 'calm': return { t: 'calm', at: g.at };
    case 'buy': return { t: 'buy', slot: g.slot };
    default: return { t: 'end' };
  }
}
