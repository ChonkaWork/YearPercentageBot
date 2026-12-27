import { describe, expect, it } from 'vitest';
import { RULES as R } from '../content/rules';
import { UK } from '../content/uk';
import { newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import type { GameView, Result, Seat } from '../shared/types';
import { revealFrame, revealScript, type RevealCtx } from './reveal';

const NAMES: [string, string] = ['Оля', 'Андрій'];
const ctx = (viewer: Seat, shared = false): RevealCtx => ({ names: NAMES, viewer, shared });

/** A finished game with these two stoves; scores are what the engine would give. */
function finished(walls: [string[], string[]], opts: { winner: Seat | null; by?: 'points' | 'rows' | 'draw'; scores?: [number, number]; stuck?: boolean } = { winner: 0 }): GameView {
  const g = newGame(R, 1);
  const v = viewFor(R, g, 0);
  const K: Record<string, 'green' | 'ochre' | 'terra' | 'cobalt' | 'cream' | null> = { g: 'green', o: 'ochre', t: 'terra', b: 'cobalt', c: 'cream', '.': null };
  const players = walls.map((rows, s) => {
    const wall = rows.map((r) => r.split('').map((ch) => K[ch]));
    return { ...v.players[s], wall };
  }) as GameView['players'];
  const count = (w: (typeof players)[0]['wall']): { rows: number; cols: number; colors: number } => {
    const rows = w.filter((r) => r.every((x) => x)).length;
    const cols = [0, 1, 2, 3, 4].filter((c) => w.every((r) => r[c])).length;
    const colors = ['green', 'ochre', 'terra', 'cobalt', 'cream'].filter((k) => w.flat().filter((x) => x === k).length === 5).length;
    return { rows, cols, colors };
  };
  const sc = (s: Seat): Result['scores'][0] => {
    const c = count(players[s].wall);
    const points = c.rows * 2 + c.cols * 7 + c.colors * 10;
    const score = (opts.scores?.[s] ?? 40) + points;
    return { score, gained: 40, lost: 0, bonus: { ...c, points }, tiles: 0 };
  };
  return {
    ...v, phase: 'done', players,
    log: opts.stuck ? [{ seq: 1, seat: 0, round: 4, k: 'stuck' }] : [],
    result: { scores: [sc(0), sc(1)], winner: opts.winner, decidedBy: opts.by ?? 'points', rounds: 5, titles: [2, 1], minutes: 19 },
  };
}

const FULL_ROW = ['ggggg', '.....', '.....', '.....', '.....'];
const NONE = ['g....', '.....', '.....', '.....', '.....'];
const TWO_ROWS_ONE_COL = ['ggggg', 'g....', 'ggggg', 'g....', 'g....'];

describe('reveal script', () => {
  it('goes in the order close, rows, columns, kinds, total, table', () => {
    const v = finished([TWO_ROWS_ONE_COL, FULL_ROW]);
    const sc = revealScript(v, ctx(0));
    const order = sc.events.map((e) => e.k);
    expect(order[0]).toBe('close');
    expect(order.at(-2)).toBe('total');
    expect(order.at(-1)).toBe('table');
    const idx = (k: string): number => order.indexOf(k as never);
    expect(idx('row')).toBeLessThan(idx('col'));
    expect(idx('col')).toBeLessThan(idx('total'));
    const times = sc.events.map((e) => e.at);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(sc.ms).toBeLessThan(8500);
  });
  it('counts the bonus step by step, ending on the exact totals', () => {
    const v = finished([TWO_ROWS_ONE_COL, FULL_ROW]);
    const sc = revealScript(v, ctx(0));
    expect(sc.seats[0].rows).toEqual([0, 2]);
    expect(sc.seats[0].cols).toEqual([0]);
    expect(revealFrame(sc, 0).score).toEqual([40, 40]);
    const mid = revealFrame(sc, 1300);                       // the first row of each stove is outlined
    expect(mid.rows).toEqual([[0], [0]]);
    expect(mid.score).toEqual([42, 42]);
    expect(mid.text[0]).toBe('Повні ряди: 1 × 2 = +2');
    const late = revealFrame(sc, 1200 + 2 * 300 + 100);
    expect(late.rows[0]).toEqual([0, 2]);
    expect(late.text[0]).toBe('Повні ряди: 2 × 2 = +4');
    const end = revealFrame(sc, sc.ms);
    expect(end.stage).toBe('table');
    expect(end.score).toEqual([v.result!.scores[0].score, v.result!.scores[1].score]);
    expect(v.result!.scores[0].bonus.points).toBe(2 * 2 + 7);
  });
  it('has a no-bonus branch', () => {
    const v = finished([NONE, NONE]);
    const sc = revealScript(v, ctx(0));
    expect(sc.events.map((e) => e.k)).toEqual(['close', 'nobonus', 'nobonus', 'total', 'table']);
    const f = revealFrame(sc, 1300);
    expect(f.text).toEqual([UK.revealNoBonus, UK.revealNoBonus]);
    expect(f.rows).toEqual([[], []]);
  });
  it('lights the kinds that are complete', () => {
    const all = ['gotbc', 'ggggg', 'ooooo', 'ttttt', 'bbbbb'];
    const v = finished([['ggggg', 'ooooo', 'ttttt', 'bbbbb', 'ccccc'], NONE]);
    const sc = revealScript(v, ctx(0));
    expect(sc.seats[0].colors.length).toBe(5);
    void all;
    const f = revealFrame(sc, 99999);
    expect(f.colorsLit[0]).toBe(true);
    expect(revealFrame(sc, sc.ms - 900).text[0]).toContain('5 × 10 = +50');
  });
  it('names the winner for each phone, and the tie-break lines', () => {
    const win = finished([FULL_ROW, NONE], { winner: 0 });
    expect(revealScript(win, ctx(0)).headline).toBe(UK.revealWinnerYou);
    const lose = revealScript(win, ctx(1));
    expect(lose.headline).toBe('Перемагає Оля!');
    expect(lose.sub).toEqual([UK.revealLoserYou]);
    expect(revealScript(win, ctx(1, true)).headline).toBe('Перемагає Оля!');
    expect(revealScript(win, ctx(1, true)).sub).toEqual([]);
    const rows = finished([FULL_ROW, NONE], { winner: 0, by: 'rows' });
    expect(revealScript(rows, ctx(0)).sub).toEqual(['Балів порівну. Тоді перемагає той, у кого більше повних рядів: Оля.']);
    const draw = finished([NONE, NONE], { winner: null, by: 'draw' });
    expect(revealScript(draw, ctx(0)).headline).toBe(UK.revealDraw);
    expect(revealScript(draw, ctx(0)).sub).toEqual([]);
  });
  it('says so when the game ended because no row could be completed', () => {
    expect(revealScript(finished([NONE, NONE], { winner: 0, stuck: true }), ctx(0)).stuck).toBe(true);
    expect(revealScript(finished([NONE, NONE], { winner: 0 }), ctx(0)).stuck).toBe(false);
  });
});
