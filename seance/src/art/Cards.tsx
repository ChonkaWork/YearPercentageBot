// The cards as React components (docs/PLAN.md 7.1). The painter returns SVG strings; these cache them and render them.
// Card ids reach the client only from the engine and `render.ts` builds markup only from parsed ids (a bad id throws),
// so the markup is safe to inject. A throw renders the card back instead.
import { memo, type ReactElement } from 'react';
import { mannerTileSvg, memoryBackSvg, memorySvg, motifTileSvg, paletteTileSvg, visionSvg } from './render';
import type { MannerId, MotifId, PaletteId } from '../shared/types';

const CACHE_MAX = 400;
const cache = new Map<string, string>();

function cached(key: string, make: () => string): string {
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  let svg: string;
  try { svg = make(); } catch { svg = memoryBackSvg(); }
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(key, svg);
  return svg;
}

function Box({ svg, className, tile }: { svg: string; className?: string; tile?: boolean }): ReactElement {
  return <span className={(tile ? 'tile-box' : 'card-box') + (className ? ' ' + className : '')} dangerouslySetInnerHTML={{ __html: svg }} />;
}

export const VisionCard = memo(function VisionCard({ id, label = '', className }: { id: string; label?: string; className?: string }): ReactElement {
  return <Box className={className} svg={cached(`v|${label}|${id}`, () => visionSvg(id, label))} />;
});

export const MemoryCard = memo(function MemoryCard({ id, label = '', back = false, className }: { id: string; label?: string; back?: boolean; className?: string }): ReactElement {
  return <Box className={className} svg={back ? cached(`b|${label}`, () => memoryBackSvg(label)) : cached(`m|${label}|${id}`, () => memorySvg(id, label))} />;
});

export const MotifTile = memo(function MotifTile({ id, label = '' }: { id: MotifId; label?: string }): ReactElement {
  return <Box tile svg={cached(`tm|${label}|${id}`, () => motifTileSvg(id, label))} />;
});
export const PaletteTile = memo(function PaletteTile({ id, label = '' }: { id: PaletteId; label?: string }): ReactElement {
  return <Box tile svg={cached(`tp|${label}|${id}`, () => paletteTileSvg(id, label))} />;
});
export const MannerTile = memo(function MannerTile({ id, label = '' }: { id: MannerId; label?: string }): ReactElement {
  return <Box tile svg={cached(`tn|${label}|${id}`, () => mannerTileSvg(id, label))} />;
});
