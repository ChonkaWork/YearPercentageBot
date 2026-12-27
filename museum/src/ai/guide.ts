// «What now»: the next step that the hint line proposes (docs/PLAN.md 3.3). On night 1 it points at one exhibit, one hall, one
// card, and it points well (`SHARP`), so that two people who have read nothing and follow it play a sound first night. From
// night 2 on it only says what can be done, and the table lights up every place where it can be done: from there they think.
import { needsChoice } from '../content/cards.ts';
import type { Card, GameView, Hall, Intent, Spot } from '../shared/types.ts';
import { exhibitAt } from '../engine/rules.ts';
import { chooseIntent, SHARP } from './bot.ts';

export type Guide =
  | { k: 'plain' }                                                // play everything that needs no choice
  | { k: 'choice'; card: Card; pick: 0 | 1; hall: Hall | null }   // a card that waits for a choice
  | { k: 'calm'; at: Spot; done: boolean }                        // put the strength there; done = that brings it back
  | { k: 'buy'; slot: number }
  | { k: 'end' };                                                 // nothing left that is worth doing

/** Does the guide point at one place in this night? (Else the UI lights up all of them.) */
export function points(v: Pick<GameView, 'setup'>): boolean { return v.setup.night === 1; }

/** Only for the phone whose turn it is. */
export function guideFor(v: GameView): Guide {
  const { hand } = v.players[v.turn];
  if (hand.some((c) => !needsChoice(c))) return { k: 'plain' };
  const i = chooseIntent(v, SHARP);
  switch (i.t) {
    case 'play': return { k: 'choice', card: hand.find((c) => c.u === i.card) as Card, pick: i.pick, hall: i.hall };
    case 'calm': { const e = exhibitAt(v, i.at); return { k: 'calm', at: i.at, done: e !== null && e.need - e.put <= v.pool.str }; }
    case 'buy': return { k: 'buy', slot: i.slot };
    default: return { k: 'end' };
  }
}
/** The same as an intent: what somebody does who follows it to the letter. */
export function followGuide(v: GameView): Intent {
  const g = guideFor(v);
  switch (g.k) {
    case 'plain': return { t: 'playAll' };
    case 'choice': return { t: 'play', card: g.card.u, pick: g.pick, hall: g.hall };
    case 'calm': return { t: 'calm', at: g.at };
    case 'buy': return { t: 'buy', slot: g.slot };
    case 'end': return { t: 'end' };
  }
}
