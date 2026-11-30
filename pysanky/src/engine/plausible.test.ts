import { describe, expect, it } from 'vitest';
import { CONTENT, newGame } from './engine.ts';
import { plausibleGame } from './plausible.ts';

describe('plausibleGame', () => {
  it('accepts a fresh game and refuses typical damage', () => {
    const g = newGame(CONTENT, 4);
    expect(plausibleGame(CONTENT, g)).toBe(true);
    expect(plausibleGame(CONTENT, JSON.parse(JSON.stringify(g)))).toBe(true);
    const mut = (f: (x: ReturnType<typeof newGame>) => void): unknown => { const c = JSON.parse(JSON.stringify(g)); f(c); return c; };
    expect(plausibleGame(CONTENT, null)).toBe(false);
    expect(plausibleGame(CONTENT, mut((x) => { x.rows[0][0] = x.rows[0][1]; }))).toBe(false);
    expect(plausibleGame(CONTENT, mut((x) => { x.bank.black = 6; }))).toBe(false);
    expect(plausibleGame(CONTENT, mut((x) => { x.rows[1].length = 2; }))).toBe(false);
    expect(plausibleGame(CONTENT, mut((x) => { x.patrons.push('panas', 'panas'); }))).toBe(false);
  });
});
