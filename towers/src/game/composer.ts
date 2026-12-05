// The turn composer (docs/PLAN.md 4.5, 4.6): a pure reducer. The screen renders from it and sends nothing until `confirm`.
// All rules come from the engine (`turnOptions`); nothing about a single charm is known here.
import { fmt, UK } from '../content/uk.ts';
import { POWERS } from '../content/powers.ts';
import { NB } from '../engine/core.ts';
import { afterSteps, legalTurns, turnOptions, type NextStep, type TurnOptions } from '../engine/engine.ts';
import type { Cell, GameView, Intent, Step, WitchIx } from '../shared/types.ts';

export interface Composer {
  seq: number;                 // the view.seq this composer belongs to; a new seq resets it
  turns: number[];             // legalTurns(view) when it is my turn in 'play', else []
  steps: Step[];               // taken so far (0..3)
  witch: WitchIx | null;       // selected before the first step
  charmOn: boolean;            // the charm switch
  place: Cell | null;          // setup: the chosen cell
}
export type ComposerEvent = { e: 'tap'; cell: Cell } | { e: 'undo' } | { e: 'charm'; on: boolean } | { e: 'reset'; view: GameView };
export interface ComposeResult { next: Composer; send?: Intent; toast?: string }

const NONE: TurnOptions = { next: [], canEnd: false, wins: false };

export const myTurn = (v: GameView): boolean => v.yourTurn && (v.phase === 'setup' || v.phase === 'play');

/** The composer of a view: empty, and with the only witch that can act already selected. */
export function initComposer(v: GameView): Composer {
  const turns = v.phase === 'play' && v.yourTurn ? legalTurns(v) : [];
  const c: Composer = { seq: v.seq, turns, steps: [], witch: null, charmOn: false, place: null };
  const ws = actingWitches(c);
  if (ws.length === 1) c.witch = ws[0];
  return c;
}

export function optionsOf(c: Composer): TurnOptions {
  return c.turns.length === 0 ? NONE : turnOptions(c.turns, c.steps);
}

/** My witches that have at least one step to take next (before the first step: at least one turn). */
export function actingWitches(c: Composer): WitchIx[] {
  const ws = new Set<WitchIx>();
  for (const s of optionsOf(c).next) ws.add(s.w);
  return ([0, 1] as WitchIx[]).filter((w) => ws.has(w));
}

/** The steps the board marks and a tap accepts now: those of the charm switch, and before the first step of the selected witch only. */
export function activeSteps(c: Composer): NextStep[] {
  const next = optionsOf(c).next.filter((s) => s.charm === c.charmOn);
  return c.steps.length === 0 ? next.filter((s) => c.witch !== null && s.w === c.witch) : next;
}

/** True when the charm switch can be turned on now: some next step spends the charm. */
export function charmAvailable(c: Composer): boolean {
  return optionsOf(c).next.some((s) => s.charm);
}

/** Why a tap on `cell` found nothing to do (PLAN 4.5): a toast text. */
function explain(v: GameView, c: Composer, cell: Cell): string {
  const level = v.board[cell];
  if (level >= 4) return UK.toastPumpkin;
  if (v.witches[0].includes(cell) || v.witches[1].includes(cell)) return UK.toastOccupied;
  if (v.web[v.you === 0 ? 1 : 0] === cell) return UK.toastWeb;
  if (c.witch !== null && v.phase === 'play') {
    const here = afterSteps(v, v.you, c.steps).witches[v.you][c.witch];
    if (here >= 0 && NB[here].includes(cell) && level - v.board[here] >= 2) return UK.toastTooHigh;
  }
  return UK.toastCantGo;
}

const mine = (v: GameView, cell: Cell): WitchIx | null => (v.witches[v.you][0] === cell ? 0 : v.witches[v.you][1] === cell ? 1 : null);

export function compose(c: Composer, ev: ComposerEvent, v: GameView): ComposeResult {
  if (ev.e === 'reset') return { next: initComposer(ev.view) };
  if (!myTurn(v)) {
    if (ev.e === 'tap' && mine(v, ev.cell) !== null && v.phase !== 'done') return { next: c, toast: UK.toastNotYourTurn };
    return { next: c };
  }
  if (v.phase === 'setup') return composeSetup(c, ev, v);
  return composePlay(c, ev, v);
}

function composeSetup(c: Composer, ev: ComposerEvent, v: GameView): ComposeResult {
  if (ev.e === 'undo') return { next: { ...c, place: null } };
  if (ev.e !== 'tap') return { next: c };
  if (v.witches[0].includes(ev.cell) || v.witches[1].includes(ev.cell)) return { next: c, toast: UK.toastOccupied };
  return { next: { ...c, place: ev.cell } };
}

function composePlay(c: Composer, ev: ComposerEvent, v: GameView): ComposeResult {
  if (ev.e === 'undo') {
    if (c.steps.length > 0) return { next: { ...c, steps: c.steps.slice(0, -1), charmOn: false } };
    if (c.witch !== null || c.charmOn) return { next: { ...c, witch: null, charmOn: false } };
    return { next: c };
  }
  if (ev.e === 'charm') {
    if (!ev.on) return { next: { ...c, charmOn: false } };
    return charmAvailable(c) ? { next: { ...c, charmOn: true } } : { next: c };
  }
  if (ev.e !== 'tap') return { next: c };
  const cell = ev.cell;
  if (c.steps.length === 0) {
    // a step of the selected witch?
    const hit = c.witch === null ? undefined : activeSteps(c).find((s) => s.c === cell);
    if (hit) return { next: { ...c, steps: [{ k: hit.k, w: hit.w, c: hit.c }], charmOn: false } };
    const w = mine(v, cell);
    if (w !== null) {
      if (w === c.witch) return { next: { ...c, witch: null, charmOn: false } };
      if (actingWitches(c).includes(w)) return { next: { ...c, witch: w, charmOn: false } };
      return { next: c, toast: UK.hintNoMoves };
    }
    return { next: c, toast: explain(v, c, cell) };
  }
  const hit = activeSteps(c).find((s) => s.c === cell);
  if (hit) return { next: { ...c, steps: [...c.steps, { k: hit.k, w: hit.w, c: hit.c }], charmOn: false } };
  return { next: c, toast: explain(v, c, cell) };
}

/** What «Готово» sends, or null while the composed turn is not complete. */
export function confirm(c: Composer, v: GameView): Intent | null {
  if (!myTurn(v)) return null;
  if (v.phase === 'setup') return c.place === null ? null : { t: 'place', c: c.place };
  return optionsOf(c).canEnd ? { t: 'turn', steps: c.steps.map((s) => ({ ...s })) } : null;
}

/** Whether there is anything for «Назад» to take back. */
export function canUndo(c: Composer, v: GameView): boolean {
  if (!myTurn(v)) return false;
  return v.phase === 'setup' ? c.place !== null : c.steps.length > 0 || c.witch !== null;
}

/** The one-sentence hint line under the board (PLAN 4.4, 4.5). `names` are the seat names, `thinking` the bot's search. */
export function hintText(c: Composer, v: GameView, names: readonly (string | null)[], thinking = false): string {
  const them = v.you === 0 ? 1 : 0;
  const themName = names[them] ?? '';
  if (v.phase === 'done') return '';
  if (!myTurn(v)) {
    if (v.phase === 'setup') return fmt(UK.setupTheirs, { name: names[v.turn] ?? themName });
    if (v.phase === 'pick') return fmt(UK.pickTheirs, { name: names[v.turn] ?? themName });
    return fmt(thinking ? UK.turnBot : UK.hintTheirs, { name: names[v.turn] ?? themName });
  }
  if (v.phase === 'setup') return v.witches[v.you].some((x) => x >= 0) ? UK.hintSetupSecond : UK.hintSetup;
  const o = optionsOf(c);
  const power = POWERS.find((p) => p.id === v.powers[v.you]);
  if (c.steps.length === 0) {
    if (c.witch === null) return UK.hintPickWitch;
    return c.charmOn && power ? fmt(UK.hintCharm, { short: power.short }) : UK.hintMove;
  }
  if (o.canEnd) {
    if (o.wins) return UK.hintWin;
    return activeSteps(c).length > 0 ? UK.hintExtra : UK.hintConfirm;
  }
  if (c.charmOn && power) return fmt(UK.hintCharm, { short: power.short });
  return o.next.some((s) => s.k === 'build' && s.charm === c.charmOn) ? UK.hintBuild : UK.hintMove;
}
