// The thirteen night events as data (docs/PLAN.md 2.10): one is turned over at the start of every turn.
import type { EventDef, EventId, NightRules } from '../shared/types.ts';

export const EVENTS: readonly EventDef[] = [
  { id: 'hush', from: 1, copies: 2, calm: true, acts: [] },
  { id: 'tip', from: 1, copies: 1, calm: true, acts: [{ k: 'coin', n: 1 }] },
  { id: 'draft', from: 1, copies: 2, acts: [{ k: 'mess', n: 1, where: 'nature' }] },
  { id: 'floor', from: 1, copies: 2, acts: [{ k: 'mess', n: 1, where: 'antiq' }] },
  { id: 'shelf', from: 1, copies: 2, acts: [{ k: 'mess', n: 1, where: 'home' }] },
  { id: 'lights', from: 2, copies: 3, late: true, acts: [{ k: 'mess', n: 2, where: 'tidiest' }] },
  { id: 'rain', from: 2, copies: 3, late: true, acts: [{ k: 'mess', n: 1, where: 'all' }] },
  { id: 'mouse', from: 1, copies: 1, acts: [{ k: 'str', n: -1 }] },
  { id: 'call', from: 1, copies: 1, acts: [{ k: 'drop', n: 1 }] },
  { id: 'echo', from: 3, copies: 1, acts: [{ k: 'rest', n: 1, where: 'all' }] },
  { id: 'yawn', from: 4, copies: 2, acts: [{ k: 'pep', n: -1, who: 'me' }] },
  { id: 'lullaby', from: 4, copies: 1, late: true, acts: [{ k: 'pep', n: -1, who: 'both' }] },
  { id: 'party', from: 5, copies: 1, late: true, acts: [{ k: 'mess', n: 1, where: 'awake' }] },
];
export const EVENT_IDS: readonly EventId[] = EVENTS.map((e) => e.id);
const BY_ID = new Map(EVENTS.map((e) => [e.id, e]));
export function isEvent(id: unknown): id is EventId { return typeof id === 'string' && BY_ID.has(id); }
export function eventOf(id: EventId): EventDef {
  const e = BY_ID.get(id);
  if (!e) throw new Error(`no such event: ${id}`);
  return e;
}
/** The events of a night, one entry per copy. The first deck has the quiet ones (and `calm` more of them), every deck after it
 *  the loud ones instead (and `loud` more of them): the deeper the night, the louder. */
export function eventDeck(r: NightRules, late: boolean): EventId[] {
  const deck = EVENTS.filter((e) => e.from <= r.night && !(late ? e.calm : e.late)).flatMap((e) => Array<EventId>(e.copies).fill(e.id));
  return [...deck, ...Array<EventId>(late ? r.loud : r.calm).fill(late ? 'rain' : 'hush')];
}
