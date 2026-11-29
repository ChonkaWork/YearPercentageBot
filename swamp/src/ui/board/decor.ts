// Procedural decor of a cell (docs/PLAN.md 8.2): the same tile looks the same on both phones and after a reload,
// because everything comes from rng(hash(tileId + half)).
import { rng } from '../../shared/rng';
import type { Terrain } from '../../shared/types';

export interface Glyph { g: string; x: number; y: number; s: number; flip: boolean; delay: number }
export interface Speck { x: number; y: number; rx: number; ry: number; dark: boolean }
export interface CellDecor { glyphs: Glyph[]; specks: Speck[]; wispDelay: number }

export const GLYPHS: Record<Terrain, readonly string[]> = {
  bog: ['puddle', 'cattail', 'bubble', 'cattail', 'puddle'],
  wood: ['mushroom', 'stump', 'fern', 'mushroom', 'fern'],
  moor: ['heather', 'tuft', 'stone', 'heather', 'tuft'],
  lake: ['ripple', 'lily', 'fogwisp', 'ripple', 'ripple'],
  grave: ['gravestone', 'cross', 'crow', 'gravestone', 'cross'],
  garden: ['furrows', 'pumpkin', 'sprout', 'scarecrow', 'furrows'],
};

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const SLOTS: readonly (readonly [number, number])[] = [
  [3, 3], [35, 2], [66, 4],
  [2, 35], [34, 34], [66, 36],
  [4, 66], [35, 68], [66, 66],
];
const TOP_RIGHT = 2;     // slot index under the wisps

const cache = new Map<string, CellDecor>();

/** `half` is 0 for half a, 1 for half b. Wisps leave the top-right slot free. */
export function decor(tileId: string, half: 0 | 1, terrain: Terrain, wisps: number): CellDecor {
  const key = `${tileId}:${half}:${terrain}:${wisps}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const r = rng(hash(`${tileId}:${half}`));
  const slots = SLOTS.map((_, i) => i).filter((i) => !(wisps > 0 && i === TOP_RIGHT));
  for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
  const n = 3 + Math.floor(r() * 3);                       // 3..5
  const pool = GLYPHS[terrain];
  const glyphs: Glyph[] = [];
  const used = new Set<string>();
  for (let k = 0; k < n; k++) {
    let g = pool[Math.floor(r() * pool.length)];
    // do not repeat a glyph more than twice: the cell should look varied
    for (let tries = 0; tries < 3 && used.has(g + k % 2); tries++) g = pool[Math.floor(r() * pool.length)];
    used.add(g + k % 2);
    const [sx, sy] = SLOTS[slots[k]];
    const s = 0.8 + r() * 0.4;
    glyphs.push({ g, x: sx + (r() - 0.5) * 6, y: sy + (r() - 0.5) * 6, s, flip: r() < 0.5, delay: r() * 6 });
  }
  glyphs.sort((a, b) => a.y - b.y);
  const specks: Speck[] = [];
  const m = 4 + Math.floor(r() * 3);
  for (let k = 0; k < m; k++) specks.push({ x: 6 + r() * 88, y: 6 + r() * 88, rx: 3 + r() * 9, ry: 2 + r() * 5, dark: r() < 0.5 });
  const out = { glyphs, specks, wispDelay: r() * 4 };
  cache.set(key, out);
  return out;
}
