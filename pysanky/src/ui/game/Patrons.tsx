import type { ReactElement } from 'react';
import { PatronFace } from '../../art/PatronFace';
import { Pip } from '../../art/Jar';
import { Star, TickIcon } from '../../art/Icons';
import { PATRON_UK, UK, fmt } from '../../content/uk';
import { COLORS } from '../../shared/types';
import { useApp } from '../../state/store';
import { patronById, patronNeedText, patronOwner, patronsOfGame, useTable } from './table';

export function Patrons(): ReactElement {
  const { v, me, names } = useTable();
  const open = useApp((s) => s.openGameSheet);
  return (
    <div className="patrons" data-testid="patrons">
      {patronsOfGame(v).map((id) => {
        const p = patronById(id);
        const owner = patronOwner(v, id);
        return (
          <button key={id} type="button" className={'patron' + (owner !== null ? ' gone' : '')} data-testid={`patron-${id}`}
            aria-label={fmt(UK.patronAria, { name: PATRON_UK[id].name, points: `${p.points}`, need: patronNeedText(p.need) })}
            onClick={() => open({ k: 'patron', id })}>
            <span className="patron-face"><PatronFace id={id} size={36} /><span className="patron-star"><Star n={p.points} size={20} /></span></span>
            <span className="patron-wishes">
              {COLORS.filter((c) => p.need[c] > 0).map((c) => <Pip key={c} token={c} n={p.need[c]} wish slim tick={owner === null && me.discounts[c] >= p.need[c]} />)}
            </span>
            {owner !== null ? <span className="patron-owner" aria-hidden="true">{(names[owner] || '?').slice(0, 1).toUpperCase()}</span> : null}
            {owner === null && COLORS.every((c) => me.discounts[c] >= p.need[c]) ? <span className="patron-ready"><TickIcon size={11} /></span> : null}
          </button>
        );
      })}
    </div>
  );
}
