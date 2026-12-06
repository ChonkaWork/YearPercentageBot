import { describe, expect, it } from 'vitest';
import { EMPTY_COMPOSE, chosen, merge, prune, ready, toSend, toggle } from './compose.ts';

const hand = { motifs: ['moon', 'key', 'cat', 'eye'], palettes: ['sea', 'ink', 'rose'], manners: ['solo', 'row', 'ring'] } as never;

describe('compose', () => {
  it('keeps one choice per row and clears on a second tap', () => {
    let c = toggle(EMPTY_COMPOSE, 'motif', 'moon');
    c = toggle(c, 'motif', 'key');
    expect(c.motif).toBe('key');
    c = toggle(c, 'motif', 'key');
    expect(c.motif).toBeNull();
  });
  it('is ready only with three and sends them', () => {
    let c = merge(EMPTY_COMPOSE, { motif: 'moon', palette: 'sea' });
    expect(ready(c)).toBe(false); expect(toSend(c)).toBeNull(); expect(chosen(c)).toBe(2);
    c = merge(c, { manner: 'ring' });
    expect(ready(c)).toBe(true);
    expect(toSend(c)).toEqual({ t: 'send', motif: 'moon', palette: 'sea', manner: 'ring' });
  });
  it('drops choices that are no longer in the hand', () => {
    const c = merge(EMPTY_COMPOSE, { motif: 'moon', palette: 'lilac', manner: 'row' });
    expect(prune(c, hand)).toEqual({ motif: 'moon', palette: null, manner: 'row' });
    expect(prune(c, null)).toEqual(EMPTY_COMPOSE);
  });
});
