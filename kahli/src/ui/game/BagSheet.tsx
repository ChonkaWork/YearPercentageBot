// The bag and the box (docs/PLAN.md 3.5): what is left in each, by kind.
import type { ReactElement } from 'react';
import { Tile } from '../../art/Tile';
import { UK } from '../../content/uk';
import { sumCount } from '../../engine/rules';
import { COLORS, type ColorCount, type GameView } from '../../shared/types';
import { Sheet } from '../common/Sheet';

function Counters({ label, c, id }: { label: string; c: ColorCount; id: string }): ReactElement {
  return (
    <div className="bag-row" data-testid={id}>
      <span className="bag-label">{label}</span>
      <span className="bag-counters">
        {COLORS.map((k, i) => <span key={k} className="bag-cnt"><Tile kind={k} size={30} seed={i + 1} /><b>{c[k]}</b></span>)}
      </span>
    </div>
  );
}

export function BagSheet({ v, onClose }: { v: GameView; onClose: () => void }): ReactElement {
  return (
    <Sheet testId="bag-sheet" title={UK.bagTitle} onClose={onClose}>
      <p className="note">{UK.bagText}</p>
      <Counters label={`${UK.bagRowBag} · ${sumCount(v.bag)}`} c={v.bag} id="bag-counts" />
      <Counters label={`${UK.bagRowBox} · ${sumCount(v.box)}`} c={v.box} id="box-counts" />
    </Sheet>
  );
}
