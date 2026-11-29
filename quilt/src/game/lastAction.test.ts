import { describe, expect, it } from 'vitest';
import { applyIntent, CONTENT, newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import type { GameState, Intent, Seat } from '../shared/types';
import { becameMyTurn, toastsFor } from './lastAction';

const names: [string, string] = ['Оля', 'Андрій'];
function step(s: GameState, intent: Intent): GameState {
  const r = applyIntent(CONTENT, s, s.turn, intent, 0);
  if (!r.ok) throw new Error(r.error);
  return r.state;
}
const texts = (p: ReturnType<typeof viewFor> | null, n: ReturnType<typeof viewFor> | null) => toastsFor(p, n, names).map((t) => t.text);

describe('toastsFor', () => {
  const s0 = newGame(CONTENT, 3, { first: 0, now: 0 });

  it('says nothing for the first view or an unchanged one', () => {
    const v = viewFor(CONTENT, s0, 0);
    expect(texts(null, v)).toEqual([]);
    expect(texts(v, v)).toEqual([]);
  });

  it("the other seat's pass: log line, and my turn", () => {
    const s1 = step(s0, { t: 'pass' });            // seat 0 spins to one step ahead of 1
    const prev = viewFor(CONTENT, s0, 1);
    const next = viewFor(CONTENT, s1, 1);
    const t = texts(prev, next);
    expect(t[0]).toBe('Оля пряде: +1 моток');
    expect(t).toContain('Твій хід');
  });

  it('my own action is not logged, bells and arrival are', () => {
    // seat 0 spins until a bell is crossed
    let s = s0;
    let prev = viewFor(CONTENT, s, 0);
    let got: string[] = [];
    for (let i = 0; i < 30 && s.phase === 'play' && !got.some((x) => x.startsWith('Дзвін')); i++) {
      const seat: Seat = s.turn;
      s = step(s, s.pending > 0 ? { t: 'patch', x: 0, y: 0 } : { t: 'pass' });
      const next = viewFor(CONTENT, s, 0);
      got = toastsFor(prev, next, names).map((t) => t.text);
      if (seat === 0) expect(got.some((x) => x.includes('пряде'))).toBe(false);
      prev = next;
    }
    expect(got.some((x) => x.startsWith('Дзвін') || x.startsWith('Дзвін для'))).toBe(true);
  });

  it('becameMyTurn only on a change of turn', () => {
    const s1 = step(s0, { t: 'pass' });
    expect(becameMyTurn(viewFor(CONTENT, s0, 1), viewFor(CONTENT, s1, 1))).toBe(true);
    expect(becameMyTurn(viewFor(CONTENT, s0, 0), viewFor(CONTENT, s0, 0))).toBe(false);
  });
});
