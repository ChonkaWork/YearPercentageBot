import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { COLORS } from '../shared/types';
import { GLAZE } from './palette';
import { Rooster } from './Rooster';
import { Tile, type TileState } from './Tile';
import { Frame } from './motifs';

const STATES: TileState[] = ['normal', 'ghost', 'faint', 'broken'];
const SIZES = [64, 31, 22, 16, 12, 9];
const draw = (kind: (typeof COLORS)[number], size: number, seed = 0, state: TileState = 'normal'): string =>
  renderToStaticMarkup(createElement(Tile, { kind, size, seed, state }));
// ids made by useId differ between renders; take them out before comparing
const bare = (s: string): string => s.replace(/(?:id|clip-path|fill)="[^"]*(?:url\(#)?[^"]*"/g, (m) => (m.includes('#') || m.startsWith('id=') ? '' : m));

describe('tile art', () => {
  it('renders every kind, state and size without NaN or undefined', () => {
    for (const k of COLORS) for (const st of STATES) for (const s of SIZES) {
      const out = draw(k, s, 5, st);
      expect(out).not.toMatch(/NaN|undefined/);
      expect(out).toContain('<svg');
    }
    expect(renderToStaticMarkup(createElement(Rooster, { size: 36 }))).not.toMatch(/NaN|undefined/);
  });

  it('the five kinds differ at every size from 12 up', () => {
    for (const s of [64, 31, 22, 16, 12]) {
      const set = new Set(COLORS.map((k) => bare(draw(k, s))));
      expect(set.size).toBe(5);
    }
  });

  it('each kind carries the hex of its glaze', () => {
    for (const k of COLORS) expect(draw(k, 31).toLowerCase()).toContain(GLAZE[k]);
  });

  it('two seeds of one kind differ at 31 px; the same seed draws the same tile', () => {
    for (const k of COLORS) {
      expect(bare(draw(k, 31, 1))).not.toBe(bare(draw(k, 31, 2)));
      expect(bare(draw(k, 31, 4))).toBe(bare(draw(k, 31, 4)));
    }
  });

  it('the frame styles are pairwise different', () => {
    const frames = COLORS.map((k) => renderToStaticMarkup(createElement(Frame, { kind: k, line: '#000' })));
    expect(new Set(frames).size).toBe(5);
  });

  it('small sizes drop the frame', () => {
    expect(draw('green', 16)).not.toContain('data-frame');
    expect(draw('green', 31)).toContain('data-frame');
  });
});
