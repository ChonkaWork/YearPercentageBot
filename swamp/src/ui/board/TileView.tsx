// A tile as a small standalone image (the row, the how-to legend, tooltips).
import { useId } from 'react';
import type { ReactElement } from 'react';
import type { TileDef } from '../../shared/types';
import { TERRAIN_FILL, CellView, TileSvg } from './Cell';

export function TileView({ tile, className, ...rest }: { tile: TileDef; className?: string } & Record<string, unknown>): ReactElement {
  const id = `tv${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg viewBox="0 0 200 100" className={className} aria-hidden="true" focusable="false" {...rest}>
      <TileSvg tile={tile} p={{ x: 0, y: 0, dir: 0 }} clipId={id} />
    </svg>
  );
}

/** One real cell (the how-to legend uses it as the terrain sample). */
export function CellSample({ terrain, wisps = 0, id = 'sample' }: { terrain: TileDef['a']['t']; wisps?: 0 | 1 | 2; id?: string }): ReactElement {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false" className="cell-sample" style={{ background: TERRAIN_FILL[terrain] }}>
      <CellView tileId={id} half={0} terrain={terrain} wisps={wisps} x={0} y={0} />
    </svg>
  );
}
