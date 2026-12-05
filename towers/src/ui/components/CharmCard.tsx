// One charm of the pick screen: icon, name, `short`; a tap opens the rule and the hint, and «Беру» when it is my pick.
import type { ReactElement } from 'react';
import { POWERS } from '../../content/powers.ts';
import { fmt, UK } from '../../content/uk.ts';
import type { PowerId } from '../../shared/types.ts';
import { CharmIcon } from './Icons.tsx';

export function CharmCard({ id, takenBy, open, canPick, onToggle, onPick }: {
  id: PowerId; takenBy: string | null; open: boolean; canPick: boolean; onToggle(): void; onPick(): void;
}): ReactElement {
  const def = POWERS.find((p) => p.id === id)!;
  return (
    <div className={'charm-card' + (takenBy !== null ? ' taken' : '') + (open ? ' open' : '')} data-testid={`card-${id}`}>
      <button type="button" className="charm-card-head" aria-expanded={open} onClick={onToggle}>
        <span className="charm-icon"><CharmIcon id={id} size={34} /></span>
        <span className="charm-text">
          <b className="charm-name">{def.name}</b>
          <span className="charm-short">{def.short}</span>
        </span>
        {takenBy !== null ? <span className="charm-by">{fmt(UK.pickTaken, { name: takenBy })}</span> : null}
      </button>
      {open ? (
        <div className="charm-body">
          <p>{def.rule}</p>
          <p className="soft">{def.hint}</p>
          {canPick && takenBy === null ? <button type="button" className="btn primary" data-testid={`btn-pick-${id}`} onClick={onPick}>{UK.btnPick}</button> : null}
        </div>
      ) : null}
    </div>
  );
}
