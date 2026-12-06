// One fragment of the ghost's hand: 44 x 44, a chosen one rises and gets a ring.
import { memo, type ReactElement } from 'react';
import { MannerTile, MotifTile, PaletteTile } from '../../art/Cards.tsx';
import { MANNER_UK, MOTIF_UK, PALETTE_UK } from '../../content/uk.ts';
import type { MannerId, MotifId, PaletteId } from '../../shared/types.ts';
import type { Row } from '../../game/compose.ts';

export const fragmentName = (row: Row, id: string): string =>
  row === 'motif' ? MOTIF_UK[id as MotifId] : row === 'palette' ? PALETTE_UK[id as PaletteId] : MANNER_UK[id as MannerId].name;

export const Tile = memo(function Tile({ row, id, on, index, onTap }: {
  row: Row; id: string; on: boolean; index: number; onTap: (row: Row, id: string, el: HTMLElement) => void;
}): ReactElement {
  const name = fragmentName(row, id);
  return (
    <button type="button" className={'tile' + (on ? ' on' : '')} data-testid={`tile-${id}`} data-row={row} aria-pressed={on} aria-label={name} title={name}
      style={{ animationDelay: `${index * 30}ms` }} onClick={(e) => onTap(row, id, e.currentTarget)}>
      {row === 'motif' ? <MotifTile id={id as MotifId} /> : row === 'palette' ? <PaletteTile id={id as PaletteId} /> : <MannerTile id={id as MannerId} />}
    </button>
  );
});
