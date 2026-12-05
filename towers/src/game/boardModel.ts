// What the board draws, computed from the view and the composer (docs/PLAN.md 5.9). Pure: the renderers know no rules.
import type { BoardModel, Cue, Ghost, Mark, MarkKind } from '../scene/api.ts';
import { afterSteps, type NextStep } from '../engine/engine.ts';
import type { Cell, GameView, Seat, StepDone, WitchIx } from '../shared/types.ts';
import { activeSteps, actingWitches, myTurn, type Composer } from './composer.ts';

const markKind = (s: NextStep): MarkKind => (s.charm ? 'charm' : s.k === 'move' ? 'move' : s.k === 'build' ? 'build' : 'charm');

/** The cells the opponent's last record touched: where they moved (or were butted) to, and where they built, razed or webbed. */
export function lastCells(rec: { steps: StepDone[] } | null): Cell[] {
  const out: Cell[] = [];
  const add = (c: Cell): void => { if (!out.includes(c)) out.push(c); };
  for (const s of rec?.steps ?? []) {
    if (s.k === 'place') add(s.to);
    else if (s.k === 'move') add(s.to);
    else if (s.k === 'butt') add(s.to);
    else add(s.at);
  }
  return out;
}

/** The witch that flew away: the one that made the winning step of a climb. */
export function winnerWitch(v: GameView): { seat: Seat; w: WitchIx } | null {
  if (v.phase !== 'done' || !v.result || v.result.reason !== 'climb' || !v.last?.win) return null;
  const step = v.last.steps.find((s) => s.k === 'move');
  return step && step.k === 'move' ? { seat: v.last.seat, w: step.w } : null;
}

export function buildModel(v: GameView, c: Composer, viewer: Seat): BoardModel {
  const mine = myTurn(v);
  const composing = mine && v.phase === 'play';
  const after = composing && c.steps.length > 0 ? afterSteps(v, v.you, c.steps) : null;
  const witches = after ? after.witches : ([[...v.witches[0]], [...v.witches[1]]] as BoardModel['witches']);
  const marks = new Map<Cell, MarkKind>();
  const ghosts: Ghost[] = [];

  // the opponent's last turn, until I start composing
  if (v.last && v.last.seat !== v.you && c.steps.length === 0) for (const cell of lastCells(v.last)) marks.set(cell, 'last');

  if (mine && v.phase === 'setup') {
    const taken = new Set([...v.witches[0], ...v.witches[1]]);
    for (let cell = 0; cell < 25; cell++) if (!taken.has(cell)) marks.set(cell, 'place');
    if (c.place !== null) ghosts.push({ cell: c.place, kind: 'witch', level: 0, seat: v.you });
  } else if (composing) {
    if (c.steps.length === 0) {
      for (const w of actingWitches(c)) marks.set(v.witches[v.you][w], 'witch');
    }
    for (const s of activeSteps(c)) marks.set(s.c, markKind(s));
    if (after) {
      for (const d of after.done) {
        if (d.k === 'build') ghosts.push({ cell: d.at, kind: 'build', level: d.level, seat: v.you });
        else if (d.k === 'raze') ghosts.push({ cell: d.at, kind: 'raze', level: d.level + 1, seat: v.you });
        else if (d.k === 'web') ghosts.push({ cell: d.at, kind: 'web', level: 0, seat: v.you });
      }
    }
  }
  return {
    board: [...v.board], witches, web: [v.web[0], v.web[1]], viewer,
    selected: composing && c.witch !== null ? { seat: v.you, w: c.witch } : null,
    marks: [...marks].map(([cell, kind]): Mark => ({ cell, kind })), ghosts, winner: winnerWitch(v),
  };
}

/** The cue for a new view: only when exactly one record was added in the same game (a reconnect jump snaps instead). */
export function cueFor(prev: GameView | null, next: GameView): Cue | null {
  if (!next.last || next.seq === prev?.seq) return null;
  if (prev && (prev.game !== next.game || next.seq !== prev.seq + 1 || next.log.length !== prev.log.length + 1)) return null;
  if (!prev && next.log.length !== 1) return null;
  return { id: next.seq, seat: next.last.seat, steps: next.last.steps };
}
