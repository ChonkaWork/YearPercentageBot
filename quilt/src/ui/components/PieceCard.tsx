// A patch of the circle: its name, its shape in its own fabric and what it costs (docs/PLAN.md 3.3).
import type { ReactElement } from 'react';
import { fmt, NOUNS, plural, UK } from '../../content/uk';
import type { Offer, PieceDef } from '../../shared/types';
import { Hourglass, Spider, Spool } from './Icons';
import { PatchSvg } from './Patch';

export interface PieceCardProps {
  def: PieceDef;
  big: boolean;                  // one of the patches for sale
  offer?: Offer;                 // for the player to move
  picked?: boolean;
  shaking?: boolean;
  missing?: number;              // thread short for this patch
  onTap?: (id: string) => void;
}

export function PieceCard({ def, big, offer, picked, shaking, missing = 0, onTap }: PieceCardProps): ReactElement {
  const tag = big && offer ? (!offer.affordable ? 'thread' : !offer.fits ? 'fit' : null) : null;
  const aria = fmt(UK.cardAria, { name: def.name, cost: plural(def.cost, NOUNS.thread), time: plural(def.time, NOUNS.step), spiders: plural(def.spiders, NOUNS.spider) });
  return (
    <button type="button" className={'card' + (big ? ' big' : ' small') + (picked ? ' picked' : '') + (shaking ? ' shake' : '') + (tag ? ' blocked' : '')}
      data-testid={`card-${def.id}`} aria-label={aria} aria-pressed={picked} onClick={() => onTap?.(def.id)}>
      <span className="card-name">{def.name}</span>
      <span className="card-shape"><PatchSvg def={def} cell={big ? 12 : 8} /></span>
      {tag ? <span className="card-tag" data-tag={tag}>{tag === 'thread' ? fmt(UK.tagNoThread, { n: missing }) : UK.tagNoFit}</span> : null}
      <span className="card-chips">
        <span className="chip"><Spool size={12} />{fmt(UK.cardCost, { n: def.cost })}</span>
        <span className="chip"><Hourglass size={12} />{fmt(UK.cardTime, { n: def.time })}</span>
        {def.spiders > 0 ? <span className="chip spiders">{Array.from({ length: def.spiders }, (_, i) => <Spider key={i} size={12} />)}</span> : null}
      </span>
    </button>
  );
}
