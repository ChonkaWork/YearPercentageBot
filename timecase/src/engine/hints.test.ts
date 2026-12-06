import { describe, expect, it } from 'vitest';
import { CASE } from '../content/case.ts';
import { applyIntent, newGame } from './engine.ts';
import { nextHint } from './hints.ts';
import { run, scriptedSteps } from './testkit.ts';

const start = () => run(CASE, newGame(CASE), [{ seat: 0, intent: { t: 'ready', on: true } }, { seat: 1, intent: { t: 'ready', on: true } }]);

describe('hints', () => {
  it('the first hint is level 1 of the first milestone, with the cost of level 1', () => {
    const h = nextHint(CASE, start())!;
    expect(h).toMatchObject({ milestone: CASE.milestones[0].id, level: 1, cost: CASE.scoring.hintCosts[0], text: CASE.milestones[0].hints[0] });
  });

  it('levels climb 1, 2, 3 with costs 3, 5, 8, then the next milestone', () => {
    let s = start();
    const seen: [string, number, number][] = [];
    for (let i = 0; i < 4; i++) {
      const h = nextHint(CASE, s)!;
      seen.push([h.milestone, h.level, h.cost]);
      const r = applyIntent(CASE, s, 0, { t: 'hint' }, 1);
      if (!r.ok) throw new Error(r.error);
      s = r.state;
    }
    expect(seen).toEqual([['m_sync', 1, 3], ['m_sync', 2, 5], ['m_sync', 3, 8], ['m_drawer', 1, 3]]);
  });

  it('a done milestone is skipped; the order is the case order', () => {
    const s = run(CASE, start(), [{ seat: 0, intent: { t: 'hands', h: 2, m: 15 } }]);
    expect(nextHint(CASE, s)!.milestone).toBe('m_drawer');
  });

  it('the final is never done and the optional bottle puzzle is last, so a full game never pays for it by accident', () => {
    const ids = CASE.milestones.map((m) => m.id);
    expect(ids.at(-1)).toBe('m_bottle');
    expect(ids.at(-2)).toBe('m_final');
    // with every other milestone done, the next hint is the final's
    const steps = scriptedSteps(CASE);
    const s = run(CASE, newGame(CASE), steps.filter((x) => !['final', 'answer', 'lock'].includes(x.intent.t)));
    expect(nextHint(CASE, s)!.milestone).toBe('m_final');
  });

  it('exhausts after 3 hints per undone milestone, then null', () => {
    let s = start();
    let n = 0;
    for (;;) {
      const r = applyIntent(CASE, s, 0, { t: 'hint' }, 1);
      if (!r.ok) { expect(r.error).toBe('no_hints'); break; }
      s = r.state;
      n++;
    }
    expect(n).toBe(CASE.milestones.length * 3);
    expect(nextHint(CASE, s)).toBeNull();
  });
});
