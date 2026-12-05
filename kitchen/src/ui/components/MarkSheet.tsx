import type { ReactElement } from 'react';
import { CONTENT } from '../../content/cards';
import { errorText, fmt, MARK_TEXT, markText, UK } from '../../content/uk';
import { buildProblem } from '../../engine/engine';
import { isFollowPrice, myBuyStep, priceOfMark } from '../../game/helpers';
import { send } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import type { LandmarkId } from '../../shared/types';
import { MarkArt } from '../art/CardArt';
import { Coin } from '../art/Coin';
import type { TableCtx } from '../hooks';
import { Sheet } from './Sheet';

export function MarkSheet({ c, id }: { c: TableCtx; id: LandmarkId }): ReactElement {
  const { v, me } = c;
  const openSheet = useApp((s) => s.openSheet);
  const locked = useApp((s) => s.locked);
  const def = CONTENT.landmarks.find((m) => m.id === id)!;
  const built = v.marks[me].includes(id);
  const price = priceOfMark(v, me, id);
  const follow = isFollowPrice(v, me, id);
  const problem = built ? null : buildProblem(CONTENT, v, me, id);
  const buying = myBuyStep(v);
  const state = built ? UK.markBuilt : problem === 'star_last' ? UK.markStarLocked : problem === 'no_coins' ? fmt(UK.marketNeed, { n: price - v.coins[me] }) : null;
  return (
    <Sheet testId="mark-sheet" title={MARK_TEXT[id].name} onClose={() => openSheet(null)}>
      <div className="mark-big"><MarkArt art={def.art} size={96} /></div>
      <p className="mark-text">{markText(CONTENT, id)}</p>
      <p className="panel-flavor">«{MARK_TEXT[id].flavor}»</p>
      {built ? null : <p className="mark-price-line"><Coin size={22} /><b>{price}</b></p>}
      {built ? null : <p className="note">{follow ? fmt(UK.markPriceFollow, { cost: price, full: def.cost }) : !v.marks[me === 0 ? 1 : 0].includes(id) ? fmt(UK.markPriceLater, { follow: def.follow }) : ''}</p>}
      {state ? <p className={'mark-state' + (built ? ' ok' : ' bad')} data-testid="mark-state">{state}</p> : null}
      {buying && !built ? (
        <button type="button" className="btn primary" data-testid="btn-build" disabled={!!problem || locked} title={problem ? errorText(problem) : undefined}
          onClick={() => { send({ t: 'build', mark: id }); openSheet(null); }}>{fmt(UK.btnBuild, { cost: price })}</button>
      ) : null}
    </Sheet>
  );
}
