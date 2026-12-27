import { describe, expect, it } from 'vitest';
import { RULES } from '../content/cards';
import { must, scene } from '../engine/testkit';
import { viewFor } from '../engine/view';
import { changesSince, myLastSeq } from './changes';

describe('what changed', () => {
  it('the cards that came since my turn, the crew that walked back, and who was lured', () => {
    const s0 = scene({ row: ['p01', 'p28', 'l1'], theirs: ['p15', 'p16'], mine: ['p40'], next: ['p50', 'p51', 'p52'], tasks: ['t15', 't14', 't13'] });
    const s1 = must(s0, 0, { t: 'call', role: 'r1', task: null });
    const mineSeq = s1.log.filter((e) => e.seat === 0).at(-1)!.seq;
    const s2 = must(s1, 1, { t: 'lure', role: 'r4', task: null });
    const v = viewFor(RULES, s2, 0);
    expect(myLastSeq(v)).toBe(mineSeq);
    const c = changesSince(v);
    expect(c.lured).toBe('p40');
    expect(c.fresh).toEqual(['p50', 'p51']);
    expect(c.entries.every((e) => e.seq > mineSeq)).toBe(true);
    expect(changesSince(v, v.seq)).toEqual({ entries: [], fresh: [], lured: null });
  });
  it('a crew that walked back is new to the other seat', () => {
    const s0 = scene({ row: ['p05', 'p28'], mine: ['p03', 'p15'], next: ['p50', 'p51'], tasks: ['t01', 't15', 't14'] });
    const s1 = must(s0, 0, { t: 'call', role: 'r1', task: 't01' });
    const c = changesSince(viewFor(RULES, s1, 1), 0);
    expect(c.fresh).toEqual(['p03', 'p15', 'p05', 'p50']);
    expect(c.lured).toBeNull();
  });
});
