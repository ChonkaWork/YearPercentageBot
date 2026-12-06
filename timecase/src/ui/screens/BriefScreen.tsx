// STUB (step 0). WS-A replaces it (docs/PLAN.md 3.2): the intro, the side card, the swap and the ready button.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { send } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';

export function BriefScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const me = v.sides[v.side];
  const other = v.sides[v.side === 'past' ? 'present' : 'past'];
  const partner = snap.names[v.seat === 0 ? 1 : 0] ?? '';
  const mineReady = v.ready[v.seat];
  const partnerReady = v.ready[v.seat === 0 ? 1 : 0];
  return (
    <Frame testId="brief-screen">
      <h1>{UK.briefTitle}</h1>
      {v.intro.map((p, i) => <p key={i}>{p}</p>)}
      <h2>{UK.sideYours}</h2>
      <p data-testid="my-side">{fmt(UK.sideLine, { side: me.name, tagline: me.tagline })}</p>
      <p>{me.brief}</p>
      <p>{UK.sidePartner}: {other.name} ({partner})</p>
      <button type="button" className="btn" data-testid="btn-swap" onClick={() => send({ t: 'swap' })}>{UK.btnSwap}</button>
      <p className="note">{UK.swapHint}</p>
      <ol>{UK.howTo.map((l, i) => <li key={i}>{l}</li>)}</ol>
      <button type="button" className="btn primary" data-testid="btn-ready" onClick={() => send({ t: 'ready', on: !mineReady })}>{mineReady ? UK.btnNotReady : UK.btnReady}</button>
      {mineReady ? <p className="note">{UK.readyYou}</p> : null}
      {partnerReady ? <p className="note">{fmt(UK.readyPartner, { name: partner })}</p> : null}
    </Frame>
  );
}
