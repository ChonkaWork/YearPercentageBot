import { describe, expect, it } from 'vitest';
import { chooseIntent } from '../ai/bots';
import { applyIntent, CONTENT, newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import { baselineDisplay } from './player';

describe('baselineDisplay', () => {
  it('undoes the pending actions: the display before them equals the earlier table', () => {
    let s = newGame(CONTENT, 12, { now: 1 });
    const states = [s];
    for (let i = 0; i < 150 && s.phase === 'play'; i++) {
      const r = applyIntent(CONTENT, s, s.turn, chooseIntent(CONTENT, s, s.turn, 'greedy'), 1);
      if (!r.ok) throw new Error(r.error);
      s = r.state;
      states.push(s);
    }
    for (let from = 0; from + 4 < states.length; from += 3) {
      const old = states[from];
      const now = states[from + 4];
      const pending = now.log.filter((a) => a.seq > old.seq);
      const d = baselineDisplay(viewFor(CONTENT, now, 0), pending);
      expect(d.coins).toEqual(old.coins);
      expect(d.marks).toEqual(old.marks);
      expect(d.supply).toEqual(old.supply);
      for (const seat of [0, 1] as const) for (const c of CONTENT.cards) expect(d.cards[seat][c.id] ?? 0).toBe(old.cards[seat][c.id] ?? 0);
    }
  });
});
