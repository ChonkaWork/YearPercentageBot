import { describe, expect, it } from 'vitest';
import { fmt, UI } from '../content/uk';
import { newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import type { GameView } from '../shared/types';
import { diffToasts } from './diff';

function recruitView(): GameView {
  const s = newGame(7);
  s.start = [true, true];
  s.phase = 'recruit';
  s.round = 3;
  return viewFor(s, 0);
}
const clone = (v: GameView): GameView => structuredClone(v);

describe('diffToasts', () => {
  it('says nothing when nothing changed or a view is missing', () => {
    const v = recruitView();
    expect(diffToasts(v, clone(v), 'Оля')).toEqual([]);
    expect(diffToasts(null, v, 'Оля')).toEqual([]);
    expect(diffToasts(v, null, 'Оля')).toEqual([]);
  });
  it('a new golden employee', () => {
    const a = recruitView();
    const b = clone(a);
    b.me.board.push({ uid: 50, id: 'dwight', gold: true, atk: 8, hp: 8, kw: [], temp: [] });
    expect(diffToasts(a, b, 'Оля')).toEqual([fmt(UI.toastGold, { name: 'Двайт' })]);
    expect(diffToasts(b, clone(b), 'Оля')).toEqual([]);
  });
  it('a new floor', () => {
    const a = recruitView();
    const b = clone(a);
    b.me.floor = 2;
    expect(diffToasts(a, b, 'Оля')).toEqual([fmt(UI.toastFloor, { n: 2 })]);
  });
  it('the opponent becoming ready, only on the rising edge', () => {
    const a = recruitView();
    const b = clone(a);
    b.opp.ready = true;
    expect(diffToasts(a, b, 'Оля')).toEqual([fmt(UI.toastOppReady, { name: 'Оля' })]);
    expect(diffToasts(b, a, 'Оля')).toEqual([]);
  });
  it('the first round with pressure', () => {
    const a = recruitView();
    a.round = 8;
    const b = clone(a);
    b.round = 9;
    expect(diffToasts(a, b, 'Оля')).toEqual([UI.toastPressure]);
    const c = clone(b);
    c.round = 10;
    expect(diffToasts(b, c, 'Оля')).toEqual([]);
  });
});
