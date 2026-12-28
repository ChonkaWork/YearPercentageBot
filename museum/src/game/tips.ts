// The tips of the first nights (docs/PLAN.md 3.4). Pure: which tip belongs to this moment, given what this phone has seen, and
// where it stands. The profile `museum.hints` = { off, seen } is kept by the store (`hints`, `setHints`).
import { needsChoice } from '../content/cards.ts';
import type { TipId } from '../content/uk.ts';
import type { Guide } from '../ai/guide.ts';
import { isDanger, type Step } from '../engine/replay.ts';
import { rulesFor } from '../engine/rules.ts';
import { onStage } from './playback.ts';
import { HALLS, other, type Forecast, type GameView, type Hall, type Seat } from '../shared/types.ts';

export interface Hints { off: boolean; seen: TipId[] }
/** At most two tips in one turn. */
export const PER_TURN = 2;

/** After a step of the playback, before the next one: the table waits behind the tip. */
export interface StepMoment { at: 'step'; view: GameView; step: Step; given: number }
/** Nothing is playing and nothing is chosen. `guide` only in my own turn. */
export interface IdleMoment { at: 'idle'; view: GameView; guide: Guide | null; forecast: Forecast; given: number }

const entries = (s: Step) => [s.head, ...s.then];

export function tipFor(m: StepMoment | IdleMoment, hints: Hints): TipId | null {
  if (hints.off || m.given >= PER_TURN) return null;
  const { view: v } = m; const r = rulesFor(v);
  const rules: [TipId, () => boolean][] = m.at === 'step'
    ? [
      ['danger', () => isDanger(m.step)],
      ['back', () => m.step.then.some((e) => e.k === 'back')],
      ['knack', () => r.knack && entries(m.step).some((e) => e.k === 'knack')],
      ['pep', () => r.pep && entries(m.step).some((e) => e.k === 'pep' && e.n < 0)],
      ['aide', () => r.aides && m.step.head.k === 'play' && v.players[m.step.head.seat].aides.some((c) => m.step.head.k === 'play' && c.u === m.step.head.card.u)],
      ['roam', () => m.step.head.k === 'walk'],
    ]
    : v.yourTurn && m.guide
      ? [
        ['risk', () => tightHall(v, m.forecast) !== null],
        ['playAll', () => m.guide!.k === 'plain'],
        ['choice', () => m.guide!.k === 'choice' && v.players[v.you].hand.every(needsChoice)],
        ['calm', () => m.guide!.k === 'calm'],
        ['buy', () => m.guide!.k === 'buy' && v.pool.str < 1],
        ['end', () => m.guide!.k === 'end'],
      ]
      : [['toss', () => r.toss && v.turn !== v.you && !v.tossed && v.players[v.you].hand.length > 0]];
  return rules.find(([id, when]) => !hints.seen.includes(id) && when())?.[0] ?? null;
}

/** The hall the risk tip talks about: the one that would fall first, else one with three or fewer places left. It must have
 *  red places, for they are what the tip explains. */
export function tightHall(v: GameView, f: Forecast): Hall | null {
  if (f.hall) return f.hall;
  const tight = HALLS.filter((h) => v.limit - v.halls[h].mess <= 3 && f.halls[h].max > 0);
  return tight.length === 0 ? null : tight.reduce((a, b) => (v.halls[b].mess > v.halls[a].mess ? b : a));
}

export function markSeen(h: Hints, id: TipId): Hints { return h.seen.includes(id) ? h : { ...h, seen: [...h.seen, id] }; }

// ---------- where a tip stands ----------

export type TipSide = 'above' | 'below';
/** `ids`: what the arrow points at (values of `data-at`, the first one found). `ring`: more places it talks about.
 *  `beside`: the larger thing the place belongs to; the note stands beside all of it. `clear`: what it should not cover besides. */
export interface TipSpot { ids: string[]; ring: string[]; clear: string[]; beside: string[]; prefer: TipSide }

export function tipSpot(id: TipId, v: GameView, guide: Guide | null, f: Forecast, step: Step | null): TipSpot {
  const me = v.you; const { hand } = v.players[me];
  const spot = (ids: string[], prefer: TipSide, ring: string[] = [], clear: string[] = [], beside: string[] = []): TipSpot => ({ ids, ring, clear, beside, prefer });
  switch (id) {
    case 'danger': return spot(['stage'], 'below');
    // the cards and the button that plays them: the note stands above both
    case 'playAll': return spot(['hand'], 'above', ['btn-play-all'], ['hint']);
    case 'choice': {
      const card = guide?.k === 'choice' ? guide.card : hand.find(needsChoice);
      return spot(card ? [`card-${card.u}`] : ['hand'], 'above', [], ['hand', 'hint']);
    }
    case 'calm': return spot([guide?.k === 'calm' ? `exhibit-${guide.at}` : 'halls'], 'below', [], ['hint']);
    case 'back': {
      const e = step?.then.find((x) => x.k === 'back');
      return spot([e?.k === 'back' ? `col-${e.hall}` : 'halls'], 'below', [], ['hint']);
    }
    case 'buy': return spot(['store'], 'above', [], ['hint']);
    case 'end': return spot(['btn-end'], 'above', [], ['hint']);
    case 'risk': return spot([`head-${tightHall(v, f) ?? 'nature'}`], 'below', [], ['hint']);
    case 'toss': return spot(['hand'], 'above', [], ['hint']);
    case 'knack': {
      const e = step && entries(step).find((x) => x.k === 'knack');
      const who: Seat = e && e.k === 'knack' && v.setup.who[other(me)] === e.who ? other(me) : me;
      return step && onStage(step) ? spot(['stage-art'], 'below', [], [], ['stage']) : spot([`person-${who}`], 'above', [], ['hint']);
    }
    case 'pep': {
      const e = step && entries(step).find((x) => x.k === 'pep');
      const who = e && e.k === 'pep' ? e.who : me;
      return step && onStage(step) ? spot([`stage-pep-${who}`], 'below', [], [], ['stage']) : spot([`person-${who}`], 'above', [], ['hint']);
    }
    case 'aide': return spot([step?.head.k === 'play' ? `aide-${step.head.card.u}` : `person-${me}`, `person-${me}`], 'above', [], ['hint'], [`person-${me}`]);
    case 'roam': return spot(['roam'], 'below', [], ['hint']);
  }
}

export interface Box { x: number; y: number; w: number; h: number }
export const EDGE = 6;
export const GAP = 10;
export const union = (a: Box, b: Box): Box => { const x = Math.min(a.x, b.x); const y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }; };
const overlap = (top: number, h: number, b: Box): number => Math.max(0, Math.min(top + h, b.y + b.h) - Math.max(top, b.y));

/**
 * The top edge of a note of height `h` (as wide as the screen): on the side it likes, wholly on the screen, never on its
 * subject, and not on what must stay clear as long as there is another place.
 */
export function placeTip(subject: Box, clear: readonly Box[], h: number, H: number, prefer: TipSide): { top: number; side: TipSide } {
  const max = H - EDGE - h;
  const at = (side: TipSide): number => (side === 'above' ? subject.y - GAP - h : subject.y + subject.h + GAP);
  const cost = (side: TipSide): number => {
    const top = Math.max(EDGE, Math.min(max, at(side)));
    return 1000 * overlap(top, h, subject) + clear.reduce((n, b) => n + overlap(top, h, b), 0) + (side === prefer ? 0 : 0.5);
  };
  const side: TipSide = cost('above') <= cost('below') ? 'above' : 'below';
  return { top: Math.round(Math.max(EDGE, Math.min(max, at(side)))), side };
}
/** The ring around a place, a little outside it but never off the screen. */
export function ringBox(b: Box, W: number, H: number): Box {
  const x = Math.max(1, b.x - 3); const y = Math.max(1, b.y - 3);
  return { x, y, w: Math.min(W - 1, b.x + b.w + 3) - x, h: Math.min(H - 1, b.y + b.h + 3) - y };
}
