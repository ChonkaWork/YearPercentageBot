import { describe, expect, it } from 'vitest';
import { RULES } from '../content/features.ts';
import { chooseDream } from '../ai/ghostBot.ts';
import { applyIntent, newGame } from '../engine/engine.ts';
import { viewFor } from '../engine/view.ts';
import { rng } from '../shared/rng.ts';
import type { GameState, Seat } from '../shared/types.ts';
import { planReveal, stageAt, stepsFor, verdictLine } from './reveal.ts';

function play(script: string): GameState {
  let s = newGame(RULES, 11, { now: 0, ghost: 0 });
  const ok = (seat: Seat, i: Parameters<typeof applyIntent>[3]) => { const o = applyIntent(RULES, s, seat, i, 0); if (!o.ok) throw new Error(o.error); s = o.state; };
  for (const t of script) {
    const g = viewFor(RULES, s, 0); const r = g.rounds[g.round];
    if (t === 's') ok(0, chooseDream(g, 'kind', rng(s.seq)));
    if (t === 'w') ok(1, { t: 'pick', card: r.cards.map((_, i) => i).find((i) => i !== r.target && !r.out.includes(i)) as number });
    if (t === 'r') ok(1, { t: 'pick', card: r.target as number });
  }
  return s;
}

describe('reveal plan', () => {
  it('a wrong pick keeps the round and says how many dreams and which cards were out before', () => {
    const s = play('sw');
    const v = viewFor(RULES, s, 1);
    const p = planReveal(v, 1)!;
    expect(p.hit).toBe(false); expect(p.round).toBe(0); expect(p.visions).toBe(1); expect(p.outBefore).toEqual([]); expect(p.first).toBe(false);
  });
  it('a right pick holds the OLD round although the view has the next spread', () => {
    const s = play('sr');
    const v = viewFor(RULES, s, 1);
    expect(v.round).toBe(1);
    const p = planReveal(v, 1)!;
    expect(p.hit).toBe(true); expect(p.round).toBe(0); expect(p.first).toBe(true); expect(p.visions).toBe(1); expect(p.endsGame).toBe(false);
  });
  it('after a wrong pick the second dream and the right pick count two dreams', () => {
    const v = viewFor(RULES, play('swsr'), 1);
    const p = planReveal(v, 3)!;
    expect(p.hit).toBe(true); expect(p.visions).toBe(2); expect(p.outBefore.length).toBe(1); expect(p.first).toBe(false);
  });
  it('several events at once replay only the last pick', () => {
    const v = viewFor(RULES, play('swsr'), 1);
    const p = planReveal(v, 0)!;
    expect(p.hit).toBe(true); expect(p.round).toBe(0);
    expect(planReveal(v, v.seq)).toBeNull();
  });
  it('the last pick of the game ends it', () => {
    let script = '';
    for (let i = 0; i < RULES.memories; i++) script += 'sr';
    const v = viewFor(RULES, play(script), 1);
    expect(v.phase).toBe('done');
    const p = planReveal(v, v.seq - 2)!;
    expect(p.hit).toBe(true); expect(p.endsGame).toBe(true); expect(p.round).toBe(RULES.memories - 1);
  });
  it('the stages follow the timeline, and reduced motion goes straight to the verdict', () => {
    const p = planReveal(viewFor(RULES, play('sw'), 1), 1)!;
    expect(stageAt(p, 0, false)).toBe('lift'); expect(stageAt(p, 899, false)).toBe('lift'); expect(stageAt(p, 900, false)).toBe('verdict');
    expect(stageAt(p, 2400, false)).toBe('settle'); expect(stageAt(p, 3200, false)).toBe('done');
    expect(stageAt(p, 0, true)).toBe('verdict'); expect(stepsFor(p, true).map((s) => s.stage)).toEqual(['verdict', 'settle', 'done']);
  });
  it('lines: four per kind, plus the first-dream line; the ghost gets its own', () => {
    const p = planReveal(viewFor(RULES, play('sr'), 1), 1)!;
    expect(verdictLine(p, false, 'Оля').extra).not.toBeNull();
    expect(verdictLine(p, true, 'Оля').main).toContain('Оля');
  });
});
