// Card ids: a card is a pure function of its id (docs/PLAN.md 8.1).
import { MANNERS, MOTIFS, PALETTE_IDS } from '../content/features.ts';
import type { MannerId, MemoryId, MemorySpec, MotifId, PaletteId, VisionId, VisionSpec } from '../shared/types.ts';

const isMotif = (s: string): s is MotifId => Object.prototype.hasOwnProperty.call(MOTIFS, s);
const isPalette = (s: string): s is PaletteId => (PALETTE_IDS as readonly string[]).includes(s);
const isManner = (s: string): s is MannerId => Object.prototype.hasOwnProperty.call(MANNERS, s);
const seedOf = (s: string): number | null => (/^[0-9a-z]{1,7}$/.test(s) ? parseInt(s, 36) : null);

export const visionId = (v: VisionSpec): VisionId => `v-${v.motif}-${v.palette}-${v.manner}-${(v.seed >>> 0).toString(36)}`;
export const memoryId = (m: MemorySpec): MemoryId => `m-${m.main}-${m.side}-${m.palette}-${m.accent}-${m.manner}-${(m.seed >>> 0).toString(36)}`;

export function parseVision(id: string): VisionSpec | null {
  const p = id.split('-');
  if (p.length !== 5 || p[0] !== 'v' || !isMotif(p[1]) || !isPalette(p[2]) || !isManner(p[3])) return null;
  const seed = seedOf(p[4]);
  return seed === null ? null : { motif: p[1], palette: p[2], manner: p[3], seed };
}

export function parseMemory(id: string): MemorySpec | null {
  const p = id.split('-');
  if (p.length !== 7 || p[0] !== 'm' || !isMotif(p[1]) || !isMotif(p[2]) || !isPalette(p[3]) || !isPalette(p[4]) || !isManner(p[5])) return null;
  const seed = seedOf(p[6]);
  if (seed === null || p[1] === p[2] || p[3] === p[4]) return null;
  return { main: p[1], side: p[2], palette: p[3], accent: p[4], manner: p[5], seed };
}

export function vision(id: VisionId): VisionSpec { const v = parseVision(id); if (!v) throw new Error('bad vision id ' + id); return v; }
export function memory(id: MemoryId): MemorySpec { const m = parseMemory(id); if (!m) throw new Error('bad memory id ' + id); return m; }

/** 'a-<art id>-<palette>': an engraving of the art deck in a tint. The id is only checked for its shape here; src/engine/art.ts knows which engravings exist. */
export const artVisionId = (art: string, palette: PaletteId): VisionId => `a-${art}-${palette}`;
export function parseArtVision(id: string): { art: string; palette: PaletteId } | null {
  const p = id.split('-');
  if (p.length !== 3 || p[0] !== 'a' || !/^e\d{3,4}$/.test(p[1]) || !isPalette(p[2])) return null;
  return { art: p[1], palette: p[2] };
}
