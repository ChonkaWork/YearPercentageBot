// The cards as React components (docs/PLAN.md 7.1). The painter returns SVG strings; these cache them and render them.
// Card ids reach the client only from the engine and `render.ts` builds markup only from parsed ids (a bad id throws),
// so the markup is safe to inject. A throw renders the card back instead.
import { memo, useEffect, useRef, useState, type ReactElement } from 'react';
import { allTintsSvg, TINT_ID } from './tint';
import { mannerTileSvg, memoryBackSvg, memorySvg, motifTileSvg, paletteTileSvg, visionSvg } from './render';
import { PALETTE_IDS } from '../content/features';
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

// ---- the art deck: a dream is a public-domain engraving ('a-e017-sea') in a duotone tint ----
const ART_RE = /^a-(e\d{3,4})-([a-z]+)$/;
export const artUrl = (art: string): string => `${import.meta.env.BASE_URL}deck/${art}.webp`;
export const isArtVisionId = (id: string): boolean => ART_RE.test(id);

/** Warms the browser cache for engravings the ghost holds, so that sending one feels instant. */
const warmed = new Set<string>();
export function preloadArt(ids: readonly string[]): void {
  if (typeof Image === 'undefined') return;
  for (const art of ids) {
    if (warmed.has(art)) continue;
    warmed.add(art);
    const im = new Image();
    im.decoding = 'async';
    im.src = artUrl(art);
  }
}

/** The tints live in the document once; the cards refer to them by id. */
export const TintDefs = memo(function TintDefs(): ReactElement {
  return <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: allTintsSvg() }} />;
});

export const ArtCard = memo(function ArtCard({ art, palette, label = '', eager = false, className }: { art: string; palette: string; label?: string; eager?: boolean; className?: string }): ReactElement {
  const [on, setOn] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => { if (ref.current?.complete && ref.current.naturalWidth > 0) setOn(true); }, [art]);
  const tint = (PALETTE_IDS as readonly string[]).includes(palette) ? `url(#${TINT_ID(palette as PaletteId)})` : undefined;
  return (
    <span className={'card-box art-card' + (on ? ' loaded' : '') + (className ? ' ' + className : '')} role="img" aria-label={label}>
      <img ref={ref} src={artUrl(art)} alt="" draggable={false} loading={eager ? 'eager' : 'lazy'} decoding="async" style={tint ? { filter: tint } : undefined}
        onLoad={() => setOn(true)} onError={() => setOn(true)} />
    </span>
  );
});

export const VisionCard = memo(function VisionCard({ id, label = '', className }: { id: string; label?: string; className?: string }): ReactElement {
  const a = ART_RE.exec(id);
  if (a) return <ArtCard art={a[1]} palette={a[2]} label={label} className={className} />;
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
