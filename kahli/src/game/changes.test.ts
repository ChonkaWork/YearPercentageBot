import { describe, expect, it } from 'vitest';
import { RULES } from '../content/rules';
import { applyIntent, newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import { changesSince } from './changes';
import { entryText } from './logText';
import { UK } from '../content/uk';

describe('changesSince', () => {
  it('finds the opponent’s last pick since a seq, and nothing before it', () => {
    let s = newGame(RULES, 9, { first: 0 });
    const from0 = s.trays[0][0];
    let r = applyIntent(RULES, s, 0, { t: 'pick', from: 0, color: from0, to: 'floor' }, 0);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
    const seqAfterMine = s.seq;
    const from1 = s.trays[1][0];
    r = applyIntent(RULES, s, 1, { t: 'pick', from: 1, color: from1, to: 2 }, 0);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
    const v = viewFor(RULES, s, 0);
    const c = changesSince(v, seqAfterMine);
    expect(c.entry?.color).toBe(from1);
    expect(c.from).toBe(1);
    expect(c.shelf).toBe(2);
    expect(c.rooster).toBe(false);
    expect(c.pushed.length).toBeGreaterThan(0);
    expect(changesSince(v, s.seq).entry).toBeNull();
    // my own pick is never «what changed»
    expect(changesSince(viewFor(RULES, s, 1), seqAfterMine).entry).toBeNull();
  });
  it('writes log lines from uk.ts', () => {
    let s = newGame(RULES, 9, { first: 0 });
    const k = s.trays[0][0];
    const r = applyIntent(RULES, s, 0, { t: 'pick', from: 0, color: k, to: 'floor' }, 0);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
    const e = s.log[s.log.length - 1];
    const t = entryText(e, ['Оля', 'Андрій']);
    expect(t).toContain('Оля');
    expect(t).toContain('лотка 1');
    expect(t).toContain(UK.logPickTrayFloor.split('{')[0].trim() || 'Оля');
    expect(entryText(s.log[0], ['Оля', 'Андрій'])).toContain('Коло 1');
  });
});
