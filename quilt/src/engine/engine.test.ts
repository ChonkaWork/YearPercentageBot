// Reference tests written with the plan. WS1 extends this file (docs/PLAN.md 11.1); do not delete these.
import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot.ts';
import { PIECES, RULES } from '../content/pieces.ts';
import type { GameState, Seat } from '../shared/types.ts';
import { applyIntent, CONTENT, newGame, passGain, resultOf } from './engine.ts';
import { orientations } from './geometry.ts';
import { viewFor } from './view.ts';

function must(s: GameState, seat: Seat, intent: Parameters<typeof applyIntent>[3]): GameState {
  const r = applyIntent(CONTENT, s, seat, intent, 1000);
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

describe('content', () => {
  it('has 30 distinct connected patches with sane numbers', () => {
    expect(PIECES.length).toBe(30);
    expect(new Set(PIECES.map((p) => p.id)).size).toBe(30);
    for (const p of PIECES) {
      expect(p.cells.length).toBeGreaterThanOrEqual(2);
      expect(p.cost).toBeGreaterThanOrEqual(0);
      expect(p.time).toBeGreaterThanOrEqual(1);
      const key = (x: number, y: number): string => x + ',' + y;
      const all = new Set(p.cells.map(([x, y]) => key(x, y)));
      const seen = new Set([key(p.cells[0][0], p.cells[0][1])]);
      const todo = [p.cells[0]];
      while (todo.length) {
        const [x, y] = todo.pop()!;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const k = key(x + dx, y + dy);
          if (all.has(k) && !seen.has(k)) { seen.add(k); todo.push([x + dx, y + dy]); }
        }
      }
      expect(seen.size, p.id).toBe(p.cells.length);
    }
    // no two patches are the same shape
    const shapes = PIECES.map((p) => orientations(p).map((o) => o.w + '|' + o.rows.join(',')).sort()[0]);
    expect(new Set(shapes).size).toBe(30);
  });
  it('has an ordered track', () => {
    for (const list of [RULES.bells, RULES.latky]) {
      expect([...list].sort((a, b) => a - b)).toEqual([...list]);
      expect(list[0]).toBeGreaterThan(0);
      expect(list[list.length - 1]).toBeLessThanOrEqual(RULES.end);
    }
  });
});

describe('engine', () => {
  it('starts with the moth right after the start piece', () => {
    const s = newGame(CONTENT, 42, { first: 0 });
    expect(s.circle.length).toBe(30);
    expect(s.circle[s.circle.length - 1]).toBe(RULES.startPiece);
    expect(s.turn).toBe(0);
    expect(s.players[0].thread).toBe(RULES.startThread);
  });

  it('pass: one step past the opponent, a skein per step, the turn goes over', () => {
    let s = newGame(CONTENT, 42, { first: 0 });
    expect(passGain(CONTENT, s)).toBe(1);
    s = must(s, 0, { t: 'pass' });
    expect(s.players[0].pos).toBe(1);
    expect(s.players[0].thread).toBe(RULES.startThread + 1);
    expect(s.turn).toBe(1);
    expect(passGain(CONTENT, s)).toBe(2);
  });

  it('buy: pays, sews, moves the moth, rejects bad requests and never mutates the input', () => {
    const s0 = newGame(CONTENT, 42, { first: 0 });
    const frozen = JSON.stringify(s0);
    const cost = (pid: string): number => PIECES.find((p) => p.id === pid)!.cost;
    const id = [...s0.circle.slice(0, RULES.window)].sort((x, y) => cost(x) - cost(y))[0];
    const d = PIECES.find((p) => p.id === id)!;
    const idx = s0.circle.indexOf(id);
    expect(d.cost).toBeLessThanOrEqual(s0.players[0].thread);
    expect(applyIntent(CONTENT, s0, 1, { t: 'pass' }, 0)).toEqual({ ok: false, error: 'not_your_turn' });
    expect(applyIntent(CONTENT, s0, 0, { t: 'buy', piece: s0.circle[3], rot: 0, flip: false, x: 0, y: 0 }, 0)).toEqual({ ok: false, error: 'not_for_sale' });
    expect(applyIntent(CONTENT, s0, 0, { t: 'buy', piece: id, rot: 0, flip: false, x: 7, y: 7 }, 0)).toEqual({ ok: false, error: 'no_fit' });
    expect(applyIntent(CONTENT, s0, 0, { t: 'patch', x: 0, y: 0 }, 0)).toEqual({ ok: false, error: 'no_patch' });
    const s1 = must(s0, 0, { t: 'buy', piece: id, rot: 0, flip: false, x: 0, y: 0 });
    expect(s1.players[0].thread).toBe(s0.players[0].thread - d.cost + s1.last!.income);
    expect(s1.players[0].pos).toBe(d.time);
    expect(s1.players[0].spiders).toBe(d.spiders);
    expect(s1.players[0].placed).toHaveLength(1);
    // the moth lands where the patch was: the skipped patches go to the far end, in order
    expect(s1.circle).toEqual([...s0.circle.slice(idx + 1), ...s0.circle.slice(0, idx)]);
    expect(JSON.stringify(s0)).toBe(frozen);
  });

  it('bots play whole games to a result with legal moves only', () => {
    for (const seed of [1, 2, 3]) {
      let s = newGame(CONTENT, seed);
      let guard = 0;
      while (s.phase === 'play') {
        expect(++guard).toBeLessThan(300);
        s = must(s, s.turn, chooseIntent(CONTENT, s, s.turn, s.turn === 0 ? 'strong' : 'greedy', { depth: 2 }));
        const v = viewFor(CONTENT, s, 0);
        expect(v.players[0].score).toBe(v.players[0].thread + (s.cat === 0 ? RULES.catBonus : 0) - 2 * v.players[0].holes);
      }
      const r = resultOf(CONTENT, s);
      expect(s.players[0].pos).toBe(RULES.end);
      expect(s.players[1].pos).toBe(RULES.end);
      expect(s.latky).toEqual([]);
      expect(r.scores[r.winner].total).toBeGreaterThanOrEqual(r.scores[r.winner === 0 ? 1 : 0].total);
      const again = must(must(s, 0, { t: 'again', on: true }), 1, { t: 'again', on: true });
      expect(again.phase).toBe('play');
      expect(again.game).toBe(1);
      expect(again.first).toBe(r.winner === 0 ? 1 : 0);
    }
  });
});
