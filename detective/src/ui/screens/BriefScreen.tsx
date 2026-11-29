import { useState } from 'react';
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { leaveGame, partnerName, send } from '../../game/sessionHost';
import { useApp } from '../../state/store';
import { Confirm } from '../components/Confirm';
import { Frame } from '../components/Frame';
import { IconBack } from '../components/Icons';

export function BriefScreen(): ReactElement | null {
  const snap = useApp((s) => s.snap);
  const [ask, setAsk] = useState(false);
  const v = snap.view;
  if (!v) return null;
  const me = v.seat;
  const other = me === 0 ? 1 : 0;
  const partnerRole = v.role === 'scout' ? 'scribe' : 'scout';
  const pName = partnerName(snap);
  const myReady = v.ready[me];
  const solo = snap.link === 'local';
  return (
    <Frame testId="brief-screen"
      head={(
        <div className="frame-head topbar">
          <button type="button" className="iconbtn" data-testid="btn-back" aria-label={UK.btnBack} onClick={() => setAsk(true)}><IconBack /></button>
          <h2>{UK.briefTitle}</h2>
          {snap.code ? <span className="code">{fmt(UK.lobbyCode, { code: snap.code })}</span> : null}
        </div>
      )}
      foot={(
        <div className="frame-foot">
          <button type="button" className={`btn ${myReady ? 'quiet' : 'primary'}`} data-testid="btn-ready" aria-pressed={myReady}
            onClick={() => send({ t: 'ready', on: !myReady })}>{myReady ? UK.btnNotReady : UK.btnReady}</button>
          <p className="status-line" data-testid="ready-status">
            {myReady ? UK.readyYou : v.ready[other] && !solo ? fmt(UK.readyPartner, { name: pName }) : ' '}
          </p>
        </div>
      )}>
      <div className="card read" data-testid="brief-intro">
        {v.intro.map((p, i) => <p key={i}>{p}</p>)}
      </div>

      <div className="sec">
        <h3 className="sec-title">{UK.roleYours}</h3>
        <div className={`card rolecard role-${v.role}`} data-testid="role-card" data-role={v.role}>
          <div className="rname">{v.roles[v.role].name.toUpperCase()} <span>· {v.roles[v.role].tagline}</span></div>
          <p>{v.roles[v.role].brief}</p>
          <p className="partner">{UK.rolePartner}: {v.roles[partnerRole].name} ({pName})</p>
        </div>
        <button type="button" className="btn quiet" data-testid="btn-swap" onClick={() => send({ t: 'swap' })}>{UK.btnSwap}</button>
        <p className="hint-note">{UK.swapHint}</p>
      </div>

      <div className="sec">
        <h3 className="sec-title">{UK.briefRules}</h3>
        <ol className="rules">{UK.rules.map((r) => <li key={r}>{r}</li>)}</ol>
      </div>
      {ask ? <Confirm text={UK.leaveConfirm} onNo={() => setAsk(false)} onYes={() => { setAsk(false); leaveGame(); }} /> : null}
    </Frame>
  );
}
