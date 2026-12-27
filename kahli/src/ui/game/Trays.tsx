// The five trays (docs/PLAN.md 3.3, 5.2). A tray is a wooden board with its tiles in a 2x2 grid, sorted by kind; a tile is a button
// whose quadrant is the hit area, and a tap selects all tiles of that kind on that tray.
import type { ReactElement } from 'react';
import { Icon } from '../../art/Icons';
import { Tile } from '../../art/Tile';
import { UK, fmt, tilesText } from '../../content/uk';
import type { Color } from '../../shared/types';
import type { Changed } from '../../state/store';
import type { Sel } from '../../game/pick';

export function Trays({ banner, trays, T, sel, mine, changed, bagLeft, onTap, onBag }: {
  banner: string | null; trays: Color[][]; T: number; sel: Sel | null; mine: boolean; changed: Changed | null; bagLeft: number;
  onTap: (tray: number, color: Color) => void; onBag: () => void;
}): ReactElement {
  const q = T / 2;
  const tile = Math.floor(q - 6);
  return (
    <div className="trays-zone">
      <div className="zone-line">
        <span className="z">{UK.zoneTrays}</span>
        {banner ? <span className="hot-banner" data-testid="hotseat-banner">{banner}</span> : null}
        <button type="button" className="btn-bag" data-testid="btn-bag" onClick={onBag} aria-label={`${UK.bagTitle}: ${fmt(UK.bagLine, { n: bagLeft })}`}>
          <span className="chip-bag"><Icon name="bag" size={15} /><b>{bagLeft}</b></span>
        </button>
      </div>
      <div className={'trays' + (mine ? '' : ' dim')} data-testid="trays" style={{ height: T }}>
        {trays.map((tray, i) => {
          const picked = sel && sel.from === i ? sel.color : null;
          const first = new Map<Color, number>();
          tray.forEach((k, j) => { if (!first.has(k)) first.set(k, j); });
          const aria = tray.length === 0 ? fmt(UK.trayEmptyAria, { n: i + 1 }) : fmt(UK.trayAria, { n: i + 1, tiles: [...first.keys()].map((k) => tilesText(tray.filter((t) => t === k).length, k)).join(', ') });
          const ghost = changed && changed.from === i && tray.length === 0 ? changed : null;
          return (
            <div key={i} className={'tray' + (tray.length === 0 ? ' empty' : '') + (picked ? ' sel' : '')} data-testid={`tray-${i}`} role="group" aria-label={aria} style={{ width: T, height: T, gridTemplateColumns: `${q}px ${q}px`, gridTemplateRows: `${q}px ${q}px` }}>
              {tray.map((k, j) => {
                const lead = first.get(k) === j;
                const isPicked = picked === k;
                return (
                  <button key={j} type="button" className={'tray-tile' + (isPicked ? ' lift' : picked ? ' tilt' : '')}
                    data-testid={lead ? `tray-${i}-${k}` : `tray-${i}-${k}-${j}`} data-group={`tray-${i}-${k}`} aria-label={fmt(UK.groupAria, { tiles: tilesText(tray.filter((t) => t === k).length, k) })}
                    aria-pressed={isPicked} onClick={() => onTap(i, k)} style={{ width: q, height: q }}>
                    <Tile kind={k} size={tile} seed={i * 4 + j} />
                  </button>
                );
              })}
              {picked ? <span className="tray-arrow" aria-hidden="true" /> : null}
              {ghost ? Array.from({ length: ghost.n }, (_, j) => (
                <span key={`${ghost.key}-${j}`} className="tray-ghost" style={{ width: tile, height: tile, left: (j % 2) * q + (q - tile) / 2, top: Math.floor(j / 2) * q + (q - tile) / 2, borderColor: `var(--glaze-${ghost.color})` }} />
              )) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
