// The ghost's composer (docs/PLAN.md 3.4, 4.1): the preview on the left, three rows of tiles, the caption.
import type { ReactElement } from 'react';
import { MannerTile, MotifTile, PaletteTile, VisionCard } from '../../art/Cards.tsx';
import { MANNER_UK, MOTIF_UK, PALETTE_UK, UK, dreamCaption } from '../../content/uk.ts';
import { ready, type Compose, type Row } from '../../game/compose.ts';
import { visionId } from '../../engine/ids.ts';
import type { Hand } from '../../shared/types.ts';
import { Tile } from './Tile.tsx';

function Preview({ compose, seed }: { compose: Compose; seed: number | null }): ReactElement {
  if (ready(compose) && seed !== null) {
    const id = visionId({ motif: compose.motif, palette: compose.palette, manner: compose.manner, seed });
    return <div className="preview ready" data-testid="preview" data-state="ready" role="img" aria-label={UK.previewAria}><VisionCard key={id} id={id} className="fadein" /></div>;
  }
  const any = compose.motif || compose.palette || compose.manner;
  return (
    <div className="preview empty" data-testid="preview" data-state="empty" role="img" aria-label={UK.previewEmpty}>
      {any ? null : <span className="ph-text">{UK.previewEmpty}</span>}
      <span className="slot s-motif" data-slot="motif" key={'m' + compose.motif}>{compose.motif ? <MotifTile id={compose.motif} /> : null}</span>
      <span className="slot s-palette" data-slot="palette" key={'p' + compose.palette}>{compose.palette ? <PaletteTile id={compose.palette} /> : null}</span>
      <span className="slot s-manner" data-slot="manner" key={'n' + compose.manner}>{compose.manner ? <MannerTile id={compose.manner} /> : null}</span>
    </div>
  );
}

function captionOf(c: Compose): string {
  if (ready(c)) return dreamCaption(c.motif, c.palette, c.manner);
  const parts: string[] = [];
  if (c.motif) parts.push(MOTIF_UK[c.motif]);
  if (c.palette) parts.push(PALETTE_UK[c.palette]);
  if (c.manner) parts.push(MANNER_UK[c.manner].name);
  return parts.join(' · ');
}

export function Composer({ hand, compose, seed, locked, onTap }: {
  hand: Hand; compose: Compose; seed: number | null; locked: boolean; onTap: (row: Row, id: string, el: HTMLElement) => void;
}): ReactElement {
  const rows: { row: Row; label: string; ids: string[]; test: string }[] = [
    { row: 'motif', label: UK.rowMotif, ids: hand.motifs, test: 'row-motif' },
    { row: 'palette', label: UK.rowPalette, ids: hand.palettes, test: 'row-palette' },
    { row: 'manner', label: UK.rowManner, ids: hand.manners, test: 'row-manner' },
  ];
  return (
    <div className={'composer' + (locked ? ' locked' : '')} data-testid="composer">
      <Preview compose={compose} seed={seed} />
      <div className="rows">
        {rows.map((r) => (
          <div className="row" key={r.row} data-testid={r.test}>
            <span className="row-label">{r.label}</span>
            <div className="row-tiles">
              {r.ids.map((id, k) => <Tile key={id} row={r.row} id={id} index={k} on={compose[r.row] === id} onTap={onTap} />)}
            </div>
          </div>
        ))}
      </div>
      <p className="caption" data-testid="caption" aria-live="polite">{captionOf(compose)}</p>
    </div>
  );
}
