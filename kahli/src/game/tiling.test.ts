import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot';
import { RULES as R } from '../content/rules';
import { applyIntent, legalIntents, newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import type { Board, GameState, GameView, Seat } from '../shared/types';
import { applyStep, boardsAfterDraft, boardsBefore, captionOf, chooseOnlyScript, floorSum, stepKey, tilingScript, tileSum, type CaptionCtx, type TilingStep } from './tiling';

const ctxFor = (viewer: Seat): CaptionCtx => ({ names: ['Оля', 'Андрій'], viewer, shared: false });

function seatToAct(s: GameState): Seat {
  if (s.phase === 'draft') return s.turn;
  return legalIntents(R, s, 0).length > 0 ? 0 : 1;
}

function bonusOfSeat(v: GameView, seat: Seat): number { return v.result ? v.result.scores[seat].bonus.points : 0; }

/** Applies a whole script to the boards of the end of the draft; every shelf, cell, shard and score must come out as `next` shows. */
function replay(prev: GameView, next: GameView, script: TilingStep[]): void {
  const start = boardsAfterDraft(prev, next);
  const end = boardsBefore(start, script, script.length);
  for (const seat of [0, 1] as Seat[]) {
    const a: Board = end[seat];
    const b = next.players[seat];
    expect(a.shelves).toEqual(b.shelves);
    expect(a.wall).toEqual(b.wall);
    expect(a.floor).toEqual(b.floor);
    expect(a.score + bonusOfSeat(next, seat)).toBe(b.score);
  }
}

function checkScript(prev: GameView, next: GameView, script: TilingStep[], viewer: Seat): void {
  expect(script.length).toBeGreaterThan(0);
  // my board first
  expect(script[0]).toEqual({ k: 'board', seat: viewer });
  // the scores add up
  const score = boardsAfterDraft(prev, next).map((b) => b.score);
  for (const s of script) {
    if (s.k === 'tile') {
      expect(s.before).toBe(score[s.seat]);
      expect(s.entry.score).toBe(s.before + s.entry.points);
      score[s.seat] = s.entry.score;
    } else if (s.k === 'floor') {
      expect(s.before).toBe(score[s.seat]);
      if (s.entry) { expect(s.entry.score).toBe(s.before - s.entry.lost); score[s.seat] = s.entry.score; }
    }
  }
  // a choose step exists exactly when toPlace is set
  for (const seat of [0, 1] as Seat[]) {
    const has = script.some((s) => s.k === 'choose' && s.seat === seat);
    expect(has).toBe(next.toPlace[seat] !== null);
  }
  // 'next' only when a new round was dealt
  const nexts = script.filter((s) => s.k === 'next');
  expect(nexts.length).toBe(next.phase === 'draft' ? 1 : 0);
  if (next.phase === 'wall') expect(script.some((s) => s.k === 'floor')).toBe(false);
  replay(prev, next, script);
  // every key is unique
  const keys = script.map(stepKey);
  expect(new Set(keys).size).toBe(keys.length);
}

function run(seed: number, free: boolean): { scripts: number; chooses: number } {
  let s = newGame(R, seed, { free });
  let scripts = 0, chooses = 0;
  let guard = 0;
  // per viewer: the last draft view and the script before it grew
  let base: [GameView, GameView] | null = null;
  let prevKeys: [string[], string[]] = [[], []];
  while (s.phase !== 'done') {
    if (++guard > 1200) throw new Error('endless');
    const seat = seatToAct(s);
    const intent = chooseIntent(R, viewFor(R, s, seat), 'greedy');
    const before = s;
    const r = applyIntent(R, s, seat, intent, 0);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
    if (before.phase === 'draft') {
      if (s.phase === 'draft' && s.round === before.round) { base = null; continue; }
      base = [viewFor(R, before, 0), viewFor(R, before, 1)];
      prevKeys = [[], []];
    }
    if (!base) continue;
    for (const viewer of [0, 1] as Seat[]) {
      const next = viewFor(R, s, viewer);
      const script = tilingScript(base[viewer], next);
      checkScript(base[viewer], next, script, viewer);
      // the part that was already there stays (a choose step turns into the tile that was placed)
      const keys = script.map(stepKey);
      for (const k of prevKeys[viewer]) if (!k.startsWith('choose:') && !k.startsWith('none:')) expect(keys).toContain(k);
      prevKeys[viewer] = keys;
      scripts += 1;
      chooses += script.filter((x) => x.k === 'choose').length;
    }
    if (s.phase !== 'wall') base = null;
  }
  return { scripts, chooses };
}

describe('tiling script', () => {
  it('replays exactly to the next view, along bot games on the painted stove', () => {
    let n = 0;
    for (let seed = 1; seed <= 15; seed++) n += run(seed, false).scripts;
    expect(n).toBeGreaterThan(100);
  });
  it('replays exactly to the next view, along bot games on the free stove, choose steps included', () => {
    let n = 0, c = 0;
    for (let seed = 1; seed <= 15; seed++) { const r = run(seed, true); n += r.scripts; c += r.chooses; }
    expect(n).toBeGreaterThan(100);
    expect(c).toBeGreaterThan(0);
  });
  it('is empty when the views are not one pick apart', () => {
    const s0 = newGame(R, 3);
    const v0 = viewFor(R, s0, 0);
    expect(tilingScript(v0, v0)).toEqual([]);
  });
  it('puts the round opener first in hot seat when asked to', () => {
    let s = newGame(R, 9);
    let prev = viewFor(R, s, 0);
    for (;;) {
      const seat = s.turn;
      const r = applyIntent(R, s, seat, chooseIntent(R, viewFor(R, s, seat), 'greedy'), 0);
      if (!r.ok) throw new Error(r.error);
      if (r.state.phase !== 'draft' || r.state.round !== s.round) { s = r.state; break; }
      s = r.state; prev = viewFor(R, s, 0);
    }
    const next = viewFor(R, s, 0);
    const script = tilingScript(prev, next, [1, 0]);
    expect(script[0]).toEqual({ k: 'board', seat: 1 });
  });
  it('plays a free-stove round that waits for a column as a choose-only script after a reload', () => {
    const view = { toPlace: [{ row: 2, color: 'green', cols: [0, 3] }, null] } as unknown as GameView;
    const sc = chooseOnlyScript(view, [0, 1]);
    expect(sc.map((x) => x.k)).toEqual(['board', 'choose']);
  });
});

describe('captions', () => {
  const tile = (h: number, v: number, points: number): TilingStep => ({
    k: 'tile', seat: 0, before: 3, entry: { seq: 1, seat: 0, round: 1, k: 'tile', row: 1, col: 3, color: 'cobalt', h, v, points, score: 3 + points, auto: true },
  });
  it('write the arithmetic of the log entry', () => {
    expect(captionOf(tile(1, 1, 1), ctxFor(0)).lines[1]).toBe('Сусідів немає: +1');
    expect(captionOf(tile(3, 1, 3), ctxFor(0)).lines[1]).toBe('У ряду 3 поспіль: +3');
    expect(captionOf(tile(1, 2, 2), ctxFor(0)).lines[1]).toBe('У стовпці 2 поспіль: +2');
    expect(captionOf(tile(2, 2, 4), ctxFor(0)).lines).toEqual(['Полиця 2 повна: риба стає на піч.', 'У ряду 2 поспіль і в стовпці 2 поспіль: 2 + 2 = +4']);
    expect(tileSum({ h: 5, v: 5, points: 10 })).toContain('5 + 5 = +10');
  });
  it('write the shards as a sum, with the clamp and the rooster', () => {
    const e = { seq: 5, seat: 0 as Seat, round: 1, k: 'floor' as const, tiles: 2, rooster: true, penalty: 4, lost: 4, score: 6 };
    const step: TilingStep = { k: 'floor', seat: 0, entry: e, slots: ['rooster', 'green', 'ochre'], before: 10, rowDone: true, stays: true };
    const c = captionOf(step, ctxFor(0));
    expect(c.lines[0]).toBe('Черепки: 1 (півник) + 1 + 2 = −4');
    expect(c.lines[1]).toContain('чекають');
    expect(c.gold).toContain('Повний ряд');
    const clamp = captionOf({ ...step, entry: { ...e, lost: 3 } } as TilingStep, ctxFor(0));
    expect(clamp.lines[0]).toContain('знято 3');
    expect(captionOf({ ...step, entry: null, slots: [], stays: false, rowDone: false } as TilingStep, ctxFor(0)).lines).toEqual(['Черепків немає: без штрафу.']);
    expect(floorSum(['green', 'green', 'ochre', 'ochre', 'ochre', 'cobalt', 'cobalt'])).toBe('1 + 1 + 2 + 2 + 2 + 3 + 3');
  });
  it('tell who chooses and who starts', () => {
    const req = { row: 0, color: 'green' as const, cols: [1, 2] };
    expect(captionOf({ k: 'choose', seat: 0, req }, ctxFor(0)).lines[0]).toContain('Ряд 1');
    expect(captionOf({ k: 'choose', seat: 1, req }, ctxFor(0)).lines[0]).toBe('Андрій обирає місце на печі.');
    expect(captionOf({ k: 'next', round: 3, first: 0 }, ctxFor(0)).lines[0]).toBe('Коло 3. Починаєш ти.');
    expect(captionOf({ k: 'next', round: 3, first: 1 }, ctxFor(0)).lines[0]).toBe('Коло 3. Починає Андрій.');
  });
  it('applyStep sets the tile, clears the shelf and the shards', () => {
    const b: Board = { shelves: [{ color: null, n: 0 }, { color: 'cobalt', n: 2 }, { color: null, n: 0 }, { color: null, n: 0 }, { color: null, n: 0 }], wall: Array.from({ length: 5 }, () => Array(5).fill(null)), floor: ['green'], score: 3, gained: 3, lost: 0 };
    const t = applyStep(b, tile(1, 1, 1));
    expect(t.wall[1][3]).toBe('cobalt');
    expect(t.shelves[1]).toEqual({ color: null, n: 0 });
    expect(t.score).toBe(4);
    expect(b.wall[1][3]).toBeNull();
  });
});
