import type { ReactElement } from 'react';
import { UK } from '../../content/uk';
import type { PlacedTile, Seat } from '../../shared/types';
import { LandThumb } from './LandThumb';
import { SeatChip } from './SeatChip';
import { IconCheck, IconClose, IconRotate } from './Icons';

export interface ActionBarProps {
  me: Seat; names: readonly (string | null)[];
  lands: [PlacedTile[], PlacedTile[]]; size: number;
  look: 'mine' | 'theirs'; setLook(l: 'mine' | 'theirs'): void;
  pulse: number;
  canRotate: boolean; canConfirm: boolean; canUndo: boolean;
  onRotate(): void; onConfirm(): void; onUndo(): void;
}

export function ActionBar(p: ActionBarProps): ReactElement {
  const other = (p.me === 0 ? 1 : 0) as Seat;
  return (
    <nav className="actionbar" aria-label="Дії">
      <button type="button" className={`landbtn${p.look === 'mine' ? ' on' : ''}`} data-testid="btn-mine" aria-pressed={p.look === 'mine'} aria-label={UK.tabMine} onClick={() => p.setLook('mine')}>
        <LandThumb placed={p.lands[p.me]} size={p.size} /><SeatChip seat={p.me} name={p.names[p.me]} className="corner" />
      </button>
      <button type="button" key={`pulse${p.pulse}`} className={`landbtn${p.look === 'theirs' ? ' on' : ''}${p.pulse ? ' pulse' : ''}`} data-testid="btn-theirs" aria-pressed={p.look === 'theirs'}
        aria-label={UK.tabTheirs.replace('{name}', p.names[other] ?? '')} onClick={() => p.setLook('theirs')}>
        <LandThumb placed={p.lands[other]} size={p.size} /><SeatChip seat={other} name={p.names[other]} className="corner" />
      </button>
      <span className="spacer" />
      <button type="button" className="iconbtn" data-testid="btn-rotate" aria-label={UK.btnRotate} disabled={!p.canRotate} onClick={p.onRotate}><IconRotate /></button>
      <button type="button" className="btn primary confirm" data-testid="btn-confirm" disabled={!p.canConfirm} onClick={p.onConfirm}><IconCheck />{UK.btnConfirm}</button>
      <button type="button" className="iconbtn" data-testid="btn-undo" aria-label={UK.btnUndo} disabled={!p.canUndo} onClick={p.onUndo}><IconClose /></button>
    </nav>
  );
}
