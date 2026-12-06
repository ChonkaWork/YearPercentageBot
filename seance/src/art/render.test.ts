// The painter: pure, deterministic, self-contained (docs/PLAN.md 12.1).
import { describe, expect, it } from 'vitest';
import { MANNER_IDS, MOTIF_IDS, PALETTE_IDS, RULES } from '../content/features.ts';
import { dealSpread } from '../engine/deal.ts';
import { memoryId, visionId } from '../engine/ids.ts';
import { rng } from '../shared/rng.ts';
import { MOTIF_ART } from './motifs.ts';
import { arrange, mannerTileSvg, memoryBackSvg, memorySvg, motifTileSvg, paletteTileSvg, visionSvg } from './render.ts';

const wellFormed = (svg: string) => {
  expect(svg.startsWith('<svg ')).toBe(true); expect(svg.endsWith('</svg>')).toBe(true);
  expect(svg).not.toMatch(/NaN|undefined|Infinity/);
  expect(svg).not.toMatch(/<image|<text|href=|url\(http|<script|<foreignObject/);
  expect((svg.match(/<g[ >]/g) ?? []).length).toBe((svg.match(/<\/g>/g) ?? []).length);
};

describe('painter', () => {
  it('every motif has art, and every path uses only numbers and path letters', () => {
    for (const m of MOTIF_IDS) { expect(MOTIF_ART[m].length).toBeGreaterThan(0); for (const l of MOTIF_ART[m]) expect(l.d).toMatch(/^[MmLlHhVvQqTtCcSsAaZz0-9 .,-]+$/); }
  });
  it('all 1536 dreams are well formed and all different', () => {
    const seen = new Set<string>();
    for (const motif of MOTIF_IDS) for (const palette of PALETTE_IDS) for (const manner of MANNER_IDS) {
      const svg = visionSvg(visionId({ motif, palette, manner, seed: 5 })); wellFormed(svg); seen.add(svg);
    }
    expect(seen.size).toBe(1536);
  });
  it('the same id paints the same picture; another seed moves the brush', () => {
    const a = visionId({ motif: 'fish', palette: 'sea', manner: 'swarm', seed: 1 }); const b = visionId({ motif: 'fish', palette: 'sea', manner: 'swarm', seed: 2 });
    expect(visionSvg(a)).toBe(visionSvg(a)); expect(visionSvg(a)).not.toBe(visionSvg(b));
  });
  it('600 dealt memories are well formed, different, and stable', () => {
    const rnd = rng(1); const seen = new Set<string>();
    for (let i = 0; i < 100; i++) for (const c of dealSpread(RULES, rnd)) { const id = memoryId(c); const svg = memorySvg(id); wellFormed(svg); expect(memorySvg(id)).toBe(svg); seen.add(svg); }
    expect(seen.size).toBe(600);
  });
  it('gradient and clip ids are unique per card, so many cards can share a page', () => {
    const a = visionSvg(visionId({ motif: 'key', palette: 'ink', manner: 'solo', seed: 1 })); const b = visionSvg(visionId({ motif: 'key', palette: 'ink', manner: 'solo', seed: 2 }));
    const ids = (s: string) => [...s.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids(a).filter((x) => ids(b).includes(x))).toEqual([]);
  });
  it('tiles and the card back are well formed; arrangements stay near the card', () => {
    for (const m of MOTIF_IDS) wellFormed(motifTileSvg(m));
    for (const p of PALETTE_IDS) wellFormed(paletteTileSvg(p));
    for (const m of MANNER_IDS) {
      wellFormed(mannerTileSvg(m));
      for (let s = 0; s < 50; s++) for (const p of arrange(m, rng(s)).places) { expect(p.u).toBeGreaterThan(-0.1); expect(p.u).toBeLessThan(1.1); expect(p.v).toBeGreaterThan(-0.1); expect(p.v).toBeLessThan(1.1); }
    }
    wellFormed(memoryBackSvg());
  });
  it('the manners differ in the number of things: one, one, two, many', () => {
    const n = (m: Parameters<typeof arrange>[0]) => arrange(m, rng(1)).places.length;
    expect(n('solo')).toBe(1); expect(n('giant')).toBe(1); expect(n('mirror')).toBe(2);
    for (const m of ['swarm', 'fall', 'row', 'ring', 'tower'] as const) expect(n(m)).toBeGreaterThanOrEqual(5);
  });
});
