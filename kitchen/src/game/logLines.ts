// Log lines of an action (docs/PLAN.md 4.3). Pure.
import { CARD_TEXT, fmt, MARK_TEXT, UK } from '../content/uk';
import type { Action, PayEvent, Seat } from '../shared/types';

export interface Who {
  names: readonly (string | null)[];
  /** The seat that is "me" (lines call it «Ти»); null in hot-seat: everybody has a name. */
  you: Seat | null;
}

export const nameOf = (w: Who, seat: Seat): string => w.names[seat] ?? UK.hotseatNames[seat];
/** Subject of a line («Ти +2»); verbs stay in the third person, so those lines use the real name (DEVIATIONS WS2). */
const subject = (w: Who, seat: Seat): string => (w.you === seat ? UK.you : nameOf(w, seat));

export function throwLines(a: Extract<Action, { act: 'roll' | 'keep' }>, w: Who): string[] {
  const out: string[] = [];
  if (a.act === 'roll' && a.again) out.push(fmt(UK.logRethrow, { name: nameOf(w, a.seat) }));
  const sum = a.dice.reduce((x, y) => x + y, 0);
  const name = subject(w, a.seat);
  out.push(a.dice.length === 2 ? fmt(UK.logRollPair, { name, a: a.dice[0], b: a.dice[1], sum }) : fmt(UK.logRoll, { name, sum }));
  return out;
}

export function eventLines(e: PayEvent, w: Who): string[] {
  const card = e.card ? CARD_TEXT[e.card]?.name ?? e.card : '';
  const many = e.count > 1;
  const out: string[] = [];
  switch (e.k) {
    case 'bank':
      out.push(fmt(many ? UK.logBankMany : UK.logBank, { card, count: e.count, who: subject(w, e.to), n: e.amount }));
      break;
    case 'take':
      out.push(fmt(many ? UK.logTakeMany : UK.logTake, { card, count: e.count, from: nameOf(w, e.from as Seat), n: e.amount }));
      if (e.short > 0) out.push(fmt(UK.logShort, { due: e.amount + e.short }));
      break;
    case 'fine':
      out.push(fmt(UK.logFine, { card, from: nameOf(w, e.from as Seat), n: e.amount }));
      if (e.short > 0) out.push(fmt(UK.logShort, { due: e.amount + e.short }));
      break;
    case 'tip': out.push(fmt(UK.logTip, { who: subject(w, e.to), n: e.amount })); break;
    case 'terrace': out.push(fmt(UK.logTerrace, { who: subject(w, e.to), n: e.amount })); break;
  }
  return out;
}

/** The line of a buy / build / pass (and the extra-turn line after it). */
export function turnLines(a: Extract<Action, { act: 'buy' | 'build' | 'pass' }>, w: Who): string[] {
  const name = nameOf(w, a.seat);
  const out: string[] = [];
  if (a.act === 'buy') out.push(fmt(UK.logBuy, { name, acc: CARD_TEXT[a.card]?.acc ?? a.card }));
  else if (a.act === 'build') out.push(fmt(UK.logBuild, { name, acc: MARK_TEXT[a.mark].acc }));
  else out.push(fmt(UK.logPass, { name }));
  if (a.extraTurn) out.push(fmt(UK.logExtra, { name }));
  return out;
}

/** Every line of one action, in the order the street shows them. */
export function actionLines(a: Action, w: Who): string[] {
  if (a.act === 'roll' || a.act === 'keep') return [...throwLines(a, w), ...a.events.flatMap((e) => eventLines(e, w))];
  return turnLines(a, w);
}
