import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bot.ts';
import { PIECES, RULES } from '../content/pieces.ts';
import type { GameState, Intent, PieceDef, Seat } from '../shared/types.ts';
import { applyIntent, CONTENT, holesOf, newGame } from './engine.ts';
import { firstSpot } from './geometry.ts';
import { previewMove } from './preview.ts';
import { viewFor } from './view.ts';

function must(s: GameState, seat: Seat, intent: Intent): GameState {
  const r = applyIntent(CONTENT, s, seat, intent, 1000);
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

/** Sews every pending bonus patch on the first empty cell. */
function sewBonus(s: GameState): GameState {
  let t = s;
  while (t.pending > 0 && t.phase === 'play') {
    const rows = t.players[t.turn].rows;
    let cell: [number, number] | null = null;
    for (let y = 0; y < RULES.grid && !cell; y++) for (let x = 0; x < RULES.grid && !cell; x++) if (!(rows[y] & (1 << x))) cell = [x, y];
    t = must(t, t.turn, { t: 'patch', x: cell![0], y: cell![1] });
  }
  return t;
}

/** Everything the player to move can do right now: every affordable patch that fits (in its first spot), and the pass. */
function legalActions(s: GameState): { what: PieceDef | 'pass'; intent: Intent }[] {
  const out: { what: PieceDef | 'pass'; intent: Intent }[] = [{ what: 'pass', intent: { t: 'pass' } }];
  for (const id of s.circle.slice(0, RULES.window)) {
    const d = PIECES.find((p) => p.id === id)!;
    if (d.cost > s.players[s.turn].thread) continue;
    const spot = firstSpot(s.players[s.turn].rows, d, RULES.grid);
    if (spot) out.push({ what: d, intent: { t: 'buy', piece: id, rot: spot.o.rot, flip: spot.o.flip, x: spot.x, y: spot.y } });
  }
  return out;
}

describe('previewMove', () => {
  it('equals what applyIntent then does, for every legal action along 20 bot games', () => {
    let checked = 0;
    let sawBell = 0;
    let sawLatka = 0;
    let sawEnd = 0;
    for (let seed = 1; seed <= 20; seed++) {
      let s = newGame(CONTENT, seed * 7919, { first: (seed % 2) as Seat });
      while (s.phase === 'play') {
        if (s.pending === 0) {
          const view = viewFor(CONTENT, s, s.turn);
          for (const { what, intent } of legalActions(s)) {
            const seat = s.turn;
            const p = previewMove(RULES, view, what);
            const after = must(s, seat, intent);
            const me = after.players[seat];
            expect(p.threadAfter, `${seed} ${intent.t}`).toBe(me.thread);
            expect(p.from).toBe(s.players[seat].pos);
            expect(p.to).toBe(me.pos);
            expect(p.bells).toBe(after.last!.bells);
            expect(p.income).toBe(after.last!.income);
            expect(after.last!.latky).toBe(Math.min(p.latky, holesOf(CONTENT, me)));
            const settled = sewBonus(after);
            expect(p.next, `${seed} ${intent.t} next`).toBe(settled.phase === 'done' ? null : settled.turn);
            checked++;
            if (p.bells > 0) sawBell++;
            if (p.latky > 0) sawLatka++;
            if (p.next === null) sawEnd++;
          }
        }
        s = must(s, s.turn, chooseIntent(CONTENT, s, s.turn, 'greedy'));
      }
    }
    expect(checked).toBeGreaterThan(500);
    expect(sawBell).toBeGreaterThan(20);
    expect(sawLatka).toBeGreaterThan(10);
    expect(sawEnd).toBeGreaterThan(0);
  });

  it('passing puts the token one past the opponent and earns a skein per step', () => {
    const s = newGame(CONTENT, 2, { first: 0 });
    const p = previewMove(RULES, viewFor(CONTENT, s, 0), 'pass');
    expect(p).toMatchObject({ from: 0, to: 1, bells: 0, income: 0, latky: 0, threadAfter: RULES.startThread + 1, next: 1 });
  });

  it('a preview of a purchase stays on the same side of the turn when still behind', () => {
    const s = newGame(CONTENT, 2, { first: 0 });
    s.players[1].pos = 10;
    const nytka = PIECES.find((x) => x.id === 'nytka')!;
    expect(previewMove(RULES, viewFor(CONTENT, s, 0), nytka).next).toBe(0);
  });

  it('reads only the view: the actor is the player to move, whoever asks', () => {
    const s = newGame(CONTENT, 2, { first: 1 });
    const a = previewMove(RULES, viewFor(CONTENT, s, 0), 'pass');
    const b = previewMove(RULES, viewFor(CONTENT, s, 1), 'pass');
    expect(a).toEqual(b);
  });
});
