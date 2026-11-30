import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CARDS } from '../content/cards.ts';
import { Pysanka } from './Pysanka.tsx';
import { DYE, paletteOf } from './palette.ts';

describe('pysanka generator', () => {
  for (const size of [30, 52, 150]) {
    it(`renders all ${CARDS.length} cards at ${size} px without NaN or undefined`, () => {
      for (const card of CARDS) {
        const s = renderToStaticMarkup(createElement(Pysanka, { card, size }));
        expect(s, card.id).not.toMatch(/NaN|undefined/);
        expect(s, card.id).toContain(DYE[card.color]);
      }
    });
  }
  it('gives every card its own picture at 150 px', () => {
    const seen = new Map<string, string>();
    for (const card of CARDS) {
      // ids from useId are per render, so strip them before comparing
      const s = renderToStaticMarkup(createElement(Pysanka, { card, size: 150 })).replace(/data-card="[^"]*"/, '').replace(/(?:c|h|s)_[A-Za-z0-9_]+_/g, 'ID');
      expect(seen.has(s), `${card.id} equals ${seen.get(s)}`).toBe(false);
      seen.set(s, card.id);
    }
    expect(seen.size).toBe(65);
  });
  it('is a pure function of the card', () => {
    const a = renderToStaticMarkup(createElement(Pysanka, { card: CARDS[7], size: 150 }));
    const b = renderToStaticMarkup(createElement(Pysanka, { card: CARDS[7], size: 150 }));
    expect(a).toBe(b);
  });
  it('takes accents from the cost, most expensive first, own colour skipped', () => {
    const r = CARDS.find((c) => c.id === 'r-red')!;           // 2 red, 2 green, 3 yellow
    const p = paletteOf(r);
    expect(p.base).toBe(DYE.red);
    expect(p.a1).toBe(DYE.yellow);
    expect(p.a2).toBe(DYE.green);
  });
  it('draws a face-down egg without dye', () => {
    const s = renderToStaticMarkup(createElement(Pysanka, { card: CARDS[0], size: 52, faceDown: true }));
    expect(s).toContain('data-face="down"');
    expect(s).not.toContain(DYE.yellow);
  });
});
