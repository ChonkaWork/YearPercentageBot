import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { RULES } from '../../shared/constants';
import { TERRAINS } from '../../shared/types';
import { CellSample } from '../board/TileView';
import { Sheet } from './Sheet';

const VARS = { head: RULES.headStart, cosy: RULES.bonusCosy, frugal: RULES.bonusFrugal, size: RULES.size, rounds: RULES.rounds, row: RULES.rowSize, tiles: 16 };

export function HowTo({ onClose }: { onClose(): void }): ReactElement {
  return (
    <Sheet title={UK.howTitle} onClose={onClose} testId="howto-sheet">
      {UK.how.map((b) => (<div className="how-block" key={b.h}><h3>{b.h}</h3><p>{fmt(b.p, VARS)}</p></div>))}
      <div className="how-block"><h3>{UK.howTerrains}</h3>
        <ul className="legend">
          {TERRAINS.map((t, i) => (
            <li key={t}>
              <CellSample terrain={t} wisps={i % 2 === 0 ? 1 : 0} id={`legend-${t}`} />
              <span><b>{UK.terrains[t]}</b><br />{UK.terrainNotes[t]}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="how-tip">{UK.howTip}</p>
    </Sheet>
  );
}
