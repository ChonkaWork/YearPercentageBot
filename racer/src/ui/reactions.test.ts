import { describe, expect, it } from 'vitest';
import { REACTION_EMOJI } from '../shared/reactions';
import { ROW_AUTOCLOSE_MS, ReactionRow, reactionForKey } from './reactions';

describe('reaction row model', () => {
  it('opens and closes with the chip', () => {
    const r = new ReactionRow();
    expect(r.open).toBe(false);
    r.toggle(0);
    expect(r.open).toBe(true);
    r.toggle(100);
    expect(r.open).toBe(false);
    r.toggle(200);
    r.close();
    expect(r.open).toBe(false);
  });

  it('auto-closes after 3 s, not before', () => {
    const r = new ReactionRow();
    r.toggle(1000);
    expect(r.remaining(1000)).toBe(ROW_AUTOCLOSE_MS);
    expect(r.tick(3999)).toBe(false);
    expect(r.open).toBe(true);
    expect(r.tick(4000)).toBe(true);
    expect(r.open).toBe(false);
    expect(r.tick(9000)).toBe(false);
    expect(r.remaining(9000)).toBe(0);
    r.toggle(10000); // a reopened row gets a fresh 3 s
    expect(r.tick(12000)).toBe(false);
  });

  it('one tap sends and closes; a rate-limited tap keeps it open', () => {
    const r = new ReactionRow();
    const sent: number[] = [];
    r.toggle(0);
    expect(r.choose(2, (k) => (sent.push(k), true))).toBe('sent');
    expect(sent).toEqual([2]);
    expect(r.open).toBe(false);
    r.toggle(10);
    expect(r.choose(1, () => false)).toBe('limited');
    expect(r.open).toBe(true);
    expect(r.choose(9, () => true)).toBe('ignored');
    expect(r.choose(-1, () => true)).toBe('ignored');
    r.close();
    expect(r.choose(1, () => true)).toBe('ignored'); // closed row: a stray tap sends nothing
  });

  it('has 5 fixed buttons and maps H and 1-4 on a keyboard', () => {
    expect(REACTION_EMOJI).toHaveLength(5);
    expect(reactionForKey('KeyH')).toBe(0);
    expect([1, 2, 3, 4].map((n) => reactionForKey(`Digit${n}`))).toEqual([1, 2, 3, 4]);
    expect(reactionForKey('Numpad3')).toBe(3);
    for (const c of ['Digit5', 'Digit0', 'KeyJ', 'Space', 'ArrowLeft', '']) expect(reactionForKey(c)).toBeNull();
  });
});
