// The briefing (docs/PLAN.md 3.2): the case, my time, the partner's time, how the link works, ready.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { send } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { IconSwap } from '../common/Icons';
import { Frame } from '../common/Frame';
import { TimeLink } from './TitleArt';

export function BriefScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const otherSide = v.side === 'past' ? 'present' : 'past';
  const me = v.sides[v.side];
  const other = v.sides[otherSide];
  const partnerSeat = v.seat === 0 ? 1 : 0;
  const partner = snap.names[partnerSeat] ?? '';
  const mineReady = v.ready[v.seat];
  const partnerReady = v.ready[partnerSeat];
  const solo = snap.mode === 'solo';
  return (
    <Frame testId="brief-screen" className="brief">
      <header className="brief-head">
        <h1>{UK.briefTitle}</h1>
        <p className="muted">{v.title}</p>
      </header>

      <article className="paper" data-testid="brief-intro">
        {v.intro.map((p, i) => <p key={i}>{p}</p>)}
      </article>

      <section className={`side-card`} data-side={v.side} data-testid="side-card">
        <p className="eyebrow">{UK.sideYours}</p>
        <p className="side-name" data-testid="my-side">{fmt(UK.sideLine, { side: me.name, tagline: me.tagline })}</p>
        <p className="side-brief">{me.brief}</p>
        <div className="link-row" data-testid="time-link">
          {(['past', 'present'] as const).map((sd, i) => (
            <span key={sd} className="tl-wrap">
              {i === 1 ? <span className="tl-mid" aria-hidden="true"><TimeLink /></span> : null}
              <span className={'tl-end' + (sd === v.side ? ' me' : '')} data-side={sd}>{v.sides[sd].name}</span>
            </span>
          ))}
        </div>
        <p className="partner-line" data-testid="partner-side"><span className="muted">{UK.sidePartner}:</span> <b>{other.name}</b>{solo ? '' : ` (${partner})`}</p>
      </section>

      <div className="swap-row">
        <button type="button" className="btn" data-testid="btn-swap" onClick={() => send({ t: 'swap' })}><IconSwap />{UK.btnSwap}</button>
        <p className="muted">{UK.swapHint}</p>
      </div>

      <section className="howto">
        <h2>{UK.howToTitle}</h2>
        <ol>{UK.howTo.map((l, i) => <li key={i}>{l}</li>)}</ol>
      </section>

      <footer className="sticky-foot">
        <button type="button" className={'btn big ' + (mineReady ? '' : 'primary')} data-testid="btn-ready" aria-pressed={mineReady} onClick={() => send({ t: 'ready', on: !mineReady })}>{mineReady ? UK.btnNotReady : UK.btnReady}</button>
        <p className="status" data-testid="ready-status" role="status">
          {mineReady ? UK.readyYou : partnerReady && !solo ? fmt(UK.readyPartner, { name: partner }) : ' '}
        </p>
      </footer>
    </Frame>
  );
}
