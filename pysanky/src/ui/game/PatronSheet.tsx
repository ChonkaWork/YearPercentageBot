import type { ReactElement } from 'react';
import { PatronFace } from '../../art/PatronFace';
import { Pip } from '../../art/Jar';
import { Star } from '../../art/Icons';
import { PATRON_UK, UK, fmt } from '../../content/uk';
import { COLORS, type PatronId } from '../../shared/types';
import { useApp } from '../../state/store';
import { Sheet } from '../common/Sheet';
import { patronById, patronOwner, useTable } from './table';

export function PatronSheet({ id }: { id: PatronId }): ReactElement {
  const { v, me, opp, oppName, names } = useTable();
  const p = patronById(id);
  const info = PATRON_UK[id];
  const owner = patronOwner(v, id);
  const lack = COLORS.reduce((n, c) => n + Math.max(0, p.need[c] - me.discounts[c]), 0);
  return (
    <Sheet testId="patron-sheet" title={info.name} onClose={() => useApp.getState().openGameSheet(null)}>
      <div className="ps-head">
        <PatronFace id={id} size={96} />
        <div className="ps-info">
          <p className="ps-role">{info.role}</p>
          <p className="ps-joke">{info.joke}</p>
          <p className="ps-points"><Star n={p.points} size={26} /></p>
        </div>
      </div>
      <p className="note">{UK.patronNeedLine}</p>
      <div className="ps-wishes">
        {COLORS.filter((c) => p.need[c] > 0).map((c) => (
          <div key={c} className="ps-wish">
            <Pip token={c} n={p.need[c]} wish />
            <span className={'ps-count' + (me.discounts[c] >= p.need[c] ? ' ok' : '')} title={UK.you}>{UK.you}: {me.discounts[c]}</span>
            <span className="ps-count soft">{oppName.slice(0, 8)}: {opp.discounts[c]}</span>
          </div>
        ))}
      </div>
      <p className="ps-status" data-testid="patron-status">
        {owner === null ? (lack === 0 ? UK.patronReady : fmt(UK.patronProgress, { n: lack })) : owner === v.you ? UK.patronYours : fmt(UK.patronTheirs, { name: names[owner] })}
      </p>
    </Sheet>
  );
}
