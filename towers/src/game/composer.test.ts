import { describe, expect, it } from 'vitest';
import { UK } from '../content/uk.ts';
import { applyIntent, viewFor } from '../engine/engine.ts';
import type { GameView, Intent } from '../shared/types.ts';
import { activeSteps, actingWitches, canUndo, compose, confirm, hintText, initComposer, optionsOf, type Composer, type ComposerEvent } from './composer.ts';
import { position, viewOf, type PositionSpec } from './fixtures.ts';

/** Runs events through the reducer, collecting toasts. */
function run(v: GameView, events: ComposerEvent[], start?: Composer): { c: Composer; toasts: string[] } {
  let c = start ?? initComposer(v);
  const toasts: string[] = [];
  for (const e of events) {
    const r = compose(c, e, v);
    c = r.next;
    if (r.toast) toasts.push(r.toast);
  }
  return { c, toasts };
}
const tap = (cell: number): ComposerEvent => ({ e: 'tap', cell });
const undo: ComposerEvent = { e: 'undo' };
const charm = (on: boolean): ComposerEvent => ({ e: 'charm', on });

/** Confirms and checks that the engine accepts the intent. */
function accepted(spec: PositionSpec, v: GameView, c: Composer): Intent {
  const i = confirm(c, v);
  expect(i).not.toBeNull();
  expect(applyIntent(position(spec), v.you, i!, 0).ok).toBe(true);
  return i!;
}

const open = (): PositionSpec => ({ witches: [[12, 0], [24, 4]] });

describe('setup', () => {
  const setupView = (): GameView => viewFor({ ...position(), phase: 'setup', witches: [[-1, -1], [-1, -1]], turn: 0, first: 0 }, 0);
  it('a tap on a free cell sets `place`, another moves it, undo clears it, confirm sends place', () => {
    const v = setupView();
    expect(confirm(initComposer(v), v)).toBeNull();
    let r = run(v, [tap(12)]);
    expect(r.c.place).toBe(12);
    expect(confirm(r.c, v)).toEqual({ t: 'place', c: 12 });
    r = run(v, [tap(7)], r.c);
    expect(r.c.place).toBe(7);
    expect(canUndo(r.c, v)).toBe(true);
    r = run(v, [undo], r.c);
    expect(r.c.place).toBeNull();
    expect(canUndo(r.c, v)).toBe(false);
    expect(hintText(r.c, v, ['a', 'b'])).toBe(UK.hintSetup);
  });
  it('a taken cell explains itself; the second witch has its own hint', () => {
    const g = position();
    g.phase = 'setup'; g.witches = [[12, -1], [18, -1]]; g.turn = 0;
    const v = viewFor(g, 0);
    const r = run(v, [tap(18)]);
    expect(r.c.place).toBeNull();
    expect(r.toasts).toEqual([UK.toastOccupied]);
    expect(hintText(r.c, v, ['a', 'b'])).toBe(UK.hintSetupSecond);
  });
  it('when it is not my turn nothing happens except a toast for my own witch', () => {
    const g = position();
    g.phase = 'setup'; g.witches = [[12, -1], [-1, -1]]; g.turn = 1;
    const v = viewFor(g, 0);
    expect(run(v, [tap(3)]).c.place).toBeNull();
    expect(run(v, [tap(12)]).toasts).toEqual([UK.toastNotYourTurn]);
    expect(run(v, [tap(3)]).toasts).toEqual([]);
    expect(hintText(initComposer(v), v, ['Оля', 'Андрій'])).toBe('Андрій ставить відьму');
  });
});

describe('a normal turn', () => {
  it('select, step, build, confirm; the engine accepts it', () => {
    const spec = open();
    const v = viewOf(spec);
    expect(actingWitches(initComposer(v))).toEqual([0, 1]);
    let r = run(v, []);
    expect(r.c.witch).toBeNull();
    expect(hintText(r.c, v, ['a', 'b'])).toBe(UK.hintPickWitch);
    r = run(v, [tap(12)]);
    expect(r.c.witch).toBe(0);
    expect(hintText(r.c, v, ['a', 'b'])).toBe(UK.hintMove);
    expect(activeSteps(r.c).every((s) => s.k === 'move' && s.w === 0)).toBe(true);
    r = run(v, [tap(13)], r.c);
    expect(r.c.steps).toEqual([{ k: 'move', w: 0, c: 13 }]);
    expect(confirm(r.c, v)).toBeNull();
    expect(hintText(r.c, v, ['a', 'b'])).toBe(UK.hintBuild);
    r = run(v, [tap(14)], r.c);
    expect(r.c.steps.length).toBe(2);
    expect(hintText(r.c, v, ['a', 'b'])).toBe(UK.hintConfirm);
    expect(accepted(spec, v, r.c)).toEqual({ t: 'turn', steps: [{ k: 'move', w: 0, c: 13 }, { k: 'build', w: 0, c: 14 }] });
  });

  it('tapping the other witch reselects, tapping the selected witch deselects', () => {
    const v = viewOf(open());
    let r = run(v, [tap(12), tap(0)]);
    expect(r.c.witch).toBe(1);
    r = run(v, [tap(0)], r.c);
    expect(r.c.witch).toBeNull();
    r = run(v, [tap(12), tap(12)]);
    expect(r.c.witch).toBeNull();
  });

  it('undo at every stage: build, step, selection; it is always free', () => {
    const v = viewOf(open());
    let r = run(v, [tap(12), tap(13), tap(14)]);
    expect(r.c.steps.length).toBe(2);
    r = run(v, [undo], r.c);
    expect(r.c.steps).toEqual([{ k: 'move', w: 0, c: 13 }]);
    r = run(v, [undo], r.c);
    expect(r.c.steps).toEqual([]);
    expect(r.c.witch).toBe(0);
    expect(canUndo(r.c, v)).toBe(true);
    r = run(v, [undo], r.c);
    expect(r.c.witch).toBeNull();
    expect(canUndo(r.c, v)).toBe(false);
    expect(run(v, [undo], r.c).c).toEqual(r.c);
  });

  it('auto-selects the only witch that can act', () => {
    // witch 1 of seat 0 sits in the corner A1, boxed in by the other seat's witches and a pumpkin
    const spec: PositionSpec = { witches: [[12, 0], [1, 5]], board: { 6: 4 } };
    const v = viewOf(spec);
    expect(actingWitches(initComposer(v))).toEqual([0]);
    expect(initComposer(v).witch).toBe(0);
  });

  it('a witch that cannot move explains it', () => {
    const spec: PositionSpec = { witches: [[0, 12], [1, 5]], board: { 6: 4 } };
    // seat 0 on A1 is boxed in: B1 and A2 hold witches of seat 1, B2 is a pumpkin
    const v = viewOf(spec);
    const r = run(v, [tap(0)]);
    expect(r.toasts).toEqual([UK.hintNoMoves]);
    expect(r.c.witch).toBe(1);   // the other witch was selected automatically and stays
  });

  it('winning step: the turn is complete without a build, with its own button text hint', () => {
    const spec: PositionSpec = { witches: [[12, 0], [24, 4]], board: { 12: 2, 13: 3 } };
    const v = viewOf(spec);
    const r = run(v, [tap(12), tap(13)]);
    expect(optionsOf(r.c).wins).toBe(true);
    expect(hintText(r.c, v, ['a', 'b'])).toBe(UK.hintWin);
    expect(accepted(spec, v, r.c)).toEqual({ t: 'turn', steps: [{ k: 'move', w: 0, c: 13 }] });
  });

  it('explains taps that do nothing: pumpkin, occupied, web, too high, elsewhere', () => {
    const spec: PositionSpec = { witches: [[12, 0], [24, 4]], board: { 13: 4, 7: 2, 8: 1 }, web: [-1, 11] };
    const v = viewOf(spec);
    const sel = run(v, [tap(12)]).c;
    expect(run(v, [tap(13)], sel).toasts).toEqual([UK.toastPumpkin]);
    expect(run(v, [tap(24)], sel).toasts).toEqual([UK.toastOccupied]);
    expect(run(v, [tap(11)], sel).toasts).toEqual([UK.toastWeb]);
    expect(run(v, [tap(7)], sel).toasts).toEqual([UK.toastTooHigh]);
    expect(run(v, [tap(20)], sel).toasts).toEqual([UK.toastCantGo]);
    // after the step the same explanations hold for build cells
    const stepped = run(v, [tap(8)], sel).c;
    expect(run(v, [tap(13)], stepped).toasts).toEqual([UK.toastPumpkin]);
  });

  it('when it is not my turn: a tap on my witch says so, nothing else changes', () => {
    const v = viewFor(position({ turn: 1 }), 0);
    const c = initComposer(v);
    expect(c.turns).toEqual([]);
    const r = run(v, [tap(12)]);
    expect(r.toasts).toEqual([UK.toastNotYourTurn]);
    expect(r.c).toEqual(c);
    expect(run(v, [tap(20)]).toasts).toEqual([]);
    expect(confirm(c, v)).toBeNull();
    expect(canUndo(c, v)).toBe(false);
    expect(hintText(c, v, ['Оля', 'Андрій'])).toBe('Андрій обмірковує хід. Гору можна крутити.');
    expect(hintText(c, v, ['Оля', 'Андрій'], true)).toBe('Андрій думає…');
  });

  it('a new view resets the composer', () => {
    const v = viewOf(open());
    const c = run(v, [tap(12), tap(13)]).c;
    const v2 = { ...v, seq: v.seq + 1 };
    const r = compose(c, { e: 'reset', view: v2 }, v2);
    expect(r.next.seq).toBe(v2.seq);
    expect(r.next.steps).toEqual([]);
    expect(r.next.witch).toBeNull();
  });
});

describe('the charm switch', () => {
  it('is only available with a charm step, and a step switches it off', () => {
    const v = viewOf(open());
    const c = run(v, [tap(12)]).c;
    expect(run(v, [charm(true)], c).c.charmOn).toBe(false);          // no charm: the switch does nothing
    const spec: PositionSpec = { ...open(), powers: ['kit', null] };
    const vk = viewOf(spec);
    let r = run(vk, [tap(12), tap(13)]);
    expect(r.c.charmOn).toBe(false);
    r = run(vk, [charm(true)], r.c);
    expect(r.c.charmOn).toBe(true);
    r = run(vk, [charm(false)], r.c);
    expect(r.c.charmOn).toBe(false);
  });

  it('Black cat: step, switch on, second step (level or down, not back); confirm', () => {
    const spec: PositionSpec = { ...open(), powers: ['kit', null] };
    const v = viewOf(spec);
    let r = run(v, [tap(12), tap(13)]);
    r = run(v, [charm(true)], r.c);
    expect(hintText(r.c, v, ['a', 'b'])).toContain('Чари:');
    expect(activeSteps(r.c).every((s) => s.k === 'move' && s.charm)).toBe(true);
    expect(activeSteps(r.c).some((s) => s.c === 12)).toBe(false);   // not back
    r = run(v, [tap(14)], r.c);
    expect(r.c.steps).toEqual([{ k: 'move', w: 0, c: 13 }, { k: 'move', w: 0, c: 14 }]);
    expect(r.c.charmOn).toBe(false);
    accepted(spec, v, r.c);
  });

  it('Spider: step, switch on, web on a neighbour; confirm', () => {
    const spec: PositionSpec = { ...open(), powers: ['pavuk', null] };
    const v = viewOf(spec);
    let r = run(v, [tap(12), tap(13), charm(true)]);
    expect(activeSteps(r.c).every((s) => s.k === 'web')).toBe(true);
    r = run(v, [tap(14)], r.c);
    expect(r.c.steps[1]).toEqual({ k: 'web', w: 0, c: 14 });
    accepted(spec, v, r.c);
  });

  it('Imp: build first, then a level-or-down step; the first build is a charm step', () => {
    const spec: PositionSpec = { ...open(), powers: ['chort', null] };
    const v = viewOf(spec);
    let r = run(v, [tap(12), charm(true)]);
    expect(activeSteps(r.c).every((s) => s.k === 'build' && s.charm)).toBe(true);
    r = run(v, [tap(13)], r.c);
    expect(r.c.steps).toEqual([{ k: 'build', w: 0, c: 13 }]);
    expect(activeSteps(r.c).every((s) => s.k === 'move')).toBe(true);
    expect(confirm(r.c, v)).toBeNull();
    r = run(v, [tap(8)], r.c);
    expect(r.c.steps.length).toBe(2);
    accepted(spec, v, r.c);
  });

  it('Brood hen: build without a step; the turn can end at once', () => {
    const spec: PositionSpec = { ...open(), powers: ['kvochka', null] };
    const v = viewOf(spec);
    let r = run(v, [tap(12), charm(true)]);
    r = run(v, [tap(13)], r.c);
    expect(r.c.steps).toEqual([{ k: 'build', w: 0, c: 13 }]);
    expect(optionsOf(r.c).canEnd).toBe(true);
    accepted(spec, v, r.c);
  });

  it('a player who cannot step at all gets the Brood hen builds as normal steps', () => {
    // both witches sit in corners boxed in by pumpkins and a two-floor tower: no step, but the hen can still build
    const spec: PositionSpec = { witches: [[0, 24], [12, 14]], board: { 1: 4, 5: 4, 6: 2, 23: 4, 19: 4, 18: 2 }, powers: ['kvochka', null] };
    const v = viewOf(spec);
    const c = initComposer(v);
    expect(optionsOf(c).next.length).toBeGreaterThan(0);
    expect(optionsOf(c).next.every((s) => !s.charm && s.k === 'build')).toBe(true);
    const r = run(v, [tap(0), tap(6)]);
    expect(r.c.steps).toEqual([{ k: 'build', w: 0, c: 6 }]);
    accepted(spec, v, r.c);
  });
});
