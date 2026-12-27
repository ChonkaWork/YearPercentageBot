import { describe, expect, it } from 'vitest';
import { RULES } from '../content/cards';
import type { TipId } from '../content/theme/uk';
import { must, scene, type Scene } from '../engine/testkit';
import { viewFor } from '../engine/view';
import type { GameView, Seat } from '../shared/types';
import { previewOf } from './pick';
import { anchorIds, markSeen, tipFor, type TipUi } from './tips';

const view = (o: Scene, patch: Partial<GameView> = {}, seat: Seat = 0): GameView => ({ ...viewFor(RULES, scene(o), seat), turnNo: 11, ...patch });
const idle: TipUi = { picked: false, preview: null, spent: false };
const all: TipId[] = ['call', 'job', 'threat', 'crew', 'more', 'cake', 'look', 'rowFull', 'homeFull', 'last'];
const only = (id: TipId) => ({ off: false, seen: all.filter((x) => x !== id) });
const fresh = { off: false, seen: [] as TipId[] };

describe('first-game hints', () => {
  it('call: my first turn', () => {
    expect(tipFor(view({ row: ['p01'] }, { turnNo: 1 }), idle, fresh)).toBe('call');
    expect(tipFor(view({ row: ['p01'] }, { turnNo: 3 }), idle, only('call'))).toBeNull();
  });
  it('job and threat: while a move is picked', () => {
    const o: Scene = { row: ['p05', 'p06'], mine: ['p03', 'p15'], theirs: ['p20', 'p21', 'p40'], tasks: ['t01', 't02', 't15'] };
    const v = view(o);
    const preview = previewOf(RULES, v, { kind: 'call', role: 'r1', task: null })!;
    expect(preview.possible.length).toBeGreaterThan(0);
    const ui = { picked: true, preview, spent: false };
    expect(tipFor(v, ui, fresh)).toBe('job');
    const threat = previewOf(RULES, view({ row: ['p40', 'p05'], theirs: ['p20', 'p21'], tasks: ['t02', 't01', 't15'] }), { kind: 'call', role: 'r1', task: null })!;
    expect(threat.threats.length).toBeGreaterThan(0);
    expect(tipFor(v, { picked: true, preview: threat, spent: false }, { off: false, seen: all.filter((x) => x !== 'threat') })).toBe('threat');
  });
  it('crew: after the first job of the game', () => {
    const s = must(scene({ row: ['p05'], mine: ['p03', 'p15'], next: ['p50'], tasks: ['t01', 't15', 't14'] }), 0, { t: 'call', role: 'r1', task: 't01' });
    expect(tipFor(viewFor(RULES, s, 0), idle, only('crew'))).toBe('crew');
    expect(tipFor(view({ row: ['p05'] }), idle, only('crew'))).toBeNull();
  });
  it('more, cake, look', () => {
    expect(tipFor(view({ row: ['p05'], mine: ['p03'] }), idle, only('more'))).toBe('more');
    expect(tipFor(view({ row: ['p28'], mine: ['p03'] }), idle, only('more'))).toBeNull();
    expect(tipFor(view({ row: ['l1'], theirs: ['p03'] }), idle, only('cake'))).toBe('cake');
    expect(tipFor(view({ row: ['l1'] }), idle, only('cake'))).toBeNull();
    expect(tipFor(view({ row: ['p05'] }, { turnNo: 5 }), idle, only('look'))).toBe('look');
    expect(tipFor(view({ row: ['p05'] }, { turnNo: 4 }), idle, only('look'))).toBeNull();
    expect(tipFor(view({ row: ['p05'], flipsLeft: 0 }), idle, only('look'))).toBeNull();
    expect(anchorIds('cake', view({ row: ['p01', 'l2'] }))).toEqual(['card-l2']);
  });
  it('rowFull, homeFull, last', () => {
    const row = ['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07', 'p08'];
    expect(tipFor(view({ row }), idle, only('rowFull'))).toBe('rowFull');
    expect(tipFor(view({ row: row.slice(1) }), idle, only('rowFull'))).toBeNull();
    expect(tipFor(view({ mine: row }), idle, only('homeFull'))).toBe('homeFull');
    expect(tipFor(view({ deckLeft: 0 }), idle, only('last'))).toBe('last');
  });
  it('a seen tip never returns, one per turn, off silences all, nothing after the end', () => {
    const v = view({ row: ['p01'] }, { turnNo: 1 });
    expect(tipFor(v, idle, markSeen(fresh, 'call'))).not.toBe('call');
    expect(tipFor(v, { ...idle, spent: true }, fresh)).toBeNull();
    expect(tipFor(v, idle, { off: true, seen: [] })).toBeNull();
    expect(tipFor({ ...v, phase: 'done' }, idle, fresh)).toBeNull();
    expect(tipFor(null, idle, fresh)).toBeNull();
  });
});
