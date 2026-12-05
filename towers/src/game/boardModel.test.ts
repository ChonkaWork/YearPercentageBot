import { describe, expect, it } from 'vitest';
import { applyIntent, viewFor } from '../engine/engine.ts';
import type { GameView } from '../shared/types.ts';
import { buildModel, cueFor, lastCells, winnerWitch } from './boardModel.ts';
import { compose, initComposer, type Composer, type ComposerEvent } from './composer.ts';
import { position, viewOf, type PositionSpec } from './fixtures.ts';

function run(v: GameView, events: ComposerEvent[]): Composer {
  let c = initComposer(v);
  for (const e of events) c = compose(c, e, v).next;
  return c;
}
const tap = (cell: number): ComposerEvent => ({ e: 'tap', cell });
const kinds = (m: ReturnType<typeof buildModel>, kind: string): number[] => m.marks.filter((x) => x.kind === kind).map((x) => x.cell).sort((a, b) => a - b);

describe('buildModel: play', () => {
  const spec: PositionSpec = { witches: [[12, 0], [24, 4]], board: { 7: 1, 13: 1 } };
  it('no witch selected: my acting witches carry a witch mark', () => {
    const v = viewOf(spec);
    const m = buildModel(v, run(v, []), 0);
    expect(kinds(m, 'witch')).toEqual([0, 12]);
    expect(m.selected).toBeNull();
    expect(m.board).toEqual(v.board);
    expect(m.witches).toEqual(v.witches);
    expect(m.viewer).toBe(0);
  });

  it('a selected witch: move marks on her steps, her ring, the other witch stays tappable', () => {
    const v = viewOf(spec);
    const m = buildModel(v, run(v, [tap(12)]), 0);
    expect(m.selected).toEqual({ seat: 0, w: 0 });
    expect(kinds(m, 'move')).toEqual([6, 7, 8, 11, 13, 16, 17, 18]);
    expect(kinds(m, 'witch')).toEqual([0, 12]);                 // the selected witch stays tappable (deselects)
  });

  it('after the step: the witch is drawn on the new cell and build marks lie around her', () => {
    const v = viewOf(spec);
    const m = buildModel(v, run(v, [tap(12), tap(13)]), 0);
    expect(m.witches[0][0]).toBe(13);
    expect(v.witches[0][0]).toBe(12);                       // the confirmed position did not change
    expect(kinds(m, 'move')).toEqual([]);
    expect(kinds(m, 'build')).toContain(12);                // the cell she just left is free to build on
    expect(kinds(m, 'build')).not.toContain(13);
    expect(m.ghosts).toEqual([]);
  });

  it('a chosen build is a translucent ghost of the next level; the confirmed board is unchanged', () => {
    const v = viewOf(spec);
    const m = buildModel(v, run(v, [tap(12), tap(13), tap(7)]), 0);
    expect(m.ghosts).toEqual([{ cell: 7, kind: 'build', level: 2, seat: 0 }]);
    expect(m.board[7]).toBe(1);
    expect(kinds(m, 'build')).toEqual([]);
  });

  it('charm steps are marked `charm`: Mole raze ghost, Spider web ghost, Brood hen first build', () => {
    const mole: PositionSpec = { witches: [[12, 0], [24, 4]], board: { 14: 2 }, powers: ['krit', null] };
    const v = viewOf(mole);
    let c = run(v, [tap(12), tap(13), { e: 'charm', on: true }]);
    let m = buildModel(v, c, 0);
    expect(kinds(m, 'charm')).toContain(14);
    c = compose(c, tap(14), v).next;
    m = buildModel(v, c, 0);
    expect(m.ghosts).toEqual([{ cell: 14, kind: 'raze', level: 2, seat: 0 }]);

    const spider: PositionSpec = { ...mole, powers: ['pavuk', null] };
    const vs = viewOf(spider);
    const cs = run(vs, [tap(12), tap(13), { e: 'charm', on: true }, tap(8)]);
    expect(buildModel(vs, cs, 0).ghosts).toEqual([{ cell: 8, kind: 'web', level: 0, seat: 0 }]);

    const hen: PositionSpec = { ...mole, powers: ['kvochka', null] };
    const vh = viewOf(hen);
    const ch = run(vh, [tap(12), { e: 'charm', on: true }]);
    expect(kinds(buildModel(vh, ch, 0), 'charm').length).toBeGreaterThan(3);
  });

  it('the butted witch moves in the preview (Goat)', () => {
    const g = position({ witches: [[12, 0], [18, 4]], powers: ['tsap', null] });
    const v = viewFor(g, 0);
    const c = run(v, [tap(12), tap(13), { e: 'charm', on: true }, tap(18)]);
    const m = buildModel(v, c, 0);
    expect(m.witches[1][0]).toBe(23);
    expect(v.witches[1][0]).toBe(18);
  });

  it('last marks: the opponent\'s last move and build, until I start composing', () => {
    const g = position({ witches: [[12, 0], [24, 4]], turn: 1 });
    const out = applyIntent(g, 1, { t: 'turn', steps: [{ k: 'move', w: 0, c: 23 }, { k: 'build', w: 0, c: 22 }] }, 0);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const v = viewFor(out.state, 0);
    expect(lastCells(v.last)).toEqual([23, 22]);
    const m = buildModel(v, run(v, []), 0);
    expect(kinds(m, 'last')).toEqual([22, 23]);
    const m2 = buildModel(v, run(v, [tap(12), tap(13)]), 0);
    expect(kinds(m2, 'last')).toEqual([]);
    // and not for my own last turn
    const mine = viewFor(out.state, 1);
    expect(kinds(buildModel(mine, initComposer(mine), 1), 'last')).toEqual([]);
  });

  it('not my turn: no composing marks, but the last turn is still shown', () => {
    const v = viewFor(position({ turn: 1 }), 0);
    const m = buildModel(v, initComposer(v), 0);
    expect(m.marks).toEqual([]);
    expect(m.selected).toBeNull();
  });
});

describe('buildModel: setup, view and winner', () => {
  it('setup: every free cell is a place mark, the chosen one carries a witch ghost', () => {
    const g = position();
    g.phase = 'setup'; g.witches = [[12, -1], [18, -1]]; g.turn = 0;
    const v = viewFor(g, 0);
    let c = initComposer(v);
    let m = buildModel(v, c, 0);
    expect(kinds(m, 'place').length).toBe(23);
    expect(kinds(m, 'place')).not.toContain(12);
    expect(m.ghosts).toEqual([]);
    c = compose(c, tap(7), v).next;
    m = buildModel(v, c, 0);
    expect(m.ghosts).toEqual([{ cell: 7, kind: 'witch', level: 0, seat: 0 }]);
    expect(m.witches).toEqual([[12, -1], [18, -1]]);
  });

  it('the viewer is passed through (hot seat keeps seat 0)', () => {
    const v = viewFor(position({ turn: 1 }), 1);
    expect(buildModel(v, initComposer(v), 0).viewer).toBe(0);
    expect(buildModel(v, initComposer(v), 1).viewer).toBe(1);
  });

  it('the winner flies: set after a climb only', () => {
    const g = position({ witches: [[12, 0], [24, 4]], board: { 12: 2, 13: 3 } });
    const out = applyIntent(g, 0, { t: 'turn', steps: [{ k: 'move', w: 0, c: 13 }] }, 0);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const v = viewFor(out.state, 1);
    expect(winnerWitch(v)).toEqual({ seat: 0, w: 0 });
    expect(buildModel(v, initComposer(v), 1).winner).toEqual({ seat: 0, w: 0 });
    const resigned = applyIntent(position(), 0, { t: 'resign' }, 0);
    if (resigned.ok) expect(winnerWitch(viewFor(resigned.state, 0))).toBeNull();
  });
});

describe('cueFor', () => {
  it('a cue for exactly one new record in the same game; a jump or a rematch snaps', () => {
    const g = position({ witches: [[12, 0], [24, 4]] });
    const a = viewFor(g, 0);
    const out = applyIntent(g, 0, { t: 'turn', steps: [{ k: 'move', w: 0, c: 13 }, { k: 'build', w: 0, c: 14 }] }, 0);
    if (!out.ok) throw new Error('turn rejected');
    const b = viewFor(out.state, 0);
    expect(cueFor(a, b)).toEqual({ id: b.seq, seat: 0, steps: b.last!.steps });
    expect(cueFor(b, b)).toBeNull();
    expect(cueFor(null, b)).not.toBeNull();      // the first record of a game
    const out2 = applyIntent(out.state, 1, { t: 'turn', steps: [{ k: 'move', w: 0, c: 23 }, { k: 'build', w: 0, c: 22 }] }, 0);
    if (!out2.ok) throw new Error('turn rejected');
    expect(cueFor(null, viewFor(out2.state, 0))).toBeNull();   // a view with several records: snap
    expect(cueFor({ ...a, seq: a.seq - 3, log: [] }, b)).toBeNull();
    expect(cueFor({ ...a, game: 7 }, b)).toBeNull();
    const first = viewFor({ ...g, log: [], phase: 'setup' }, 0);
    expect(first.last).toBeNull();
    expect(cueFor(null, first)).toBeNull();
  });
});
