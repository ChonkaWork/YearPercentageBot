import { useState } from 'react';
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { leaveGame, partnerSeat, send } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { Confirm } from '../components/Confirm';
import { Frame } from '../components/Frame';
import { HowTo } from '../components/HowTo';
import { IconBack } from '../components/Icons';
import { SeatChip } from '../components/SeatChip';

export function SetupScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const sheet = useApp((s) => s.sheet);
  const openSheet = useApp((s) => s.openSheet);
  const [ask, setAsk] = useState(false);
  const me = v.seat, other = partnerSeat(snap);
  const online = snap.mode === 'online';
  const linkOk = snap.link === 'online' || snap.link === 'local';
  const firstLine = snap.mode === 'hotseat' ? fmt(UK.setupFirst, { name: snap.names[v.first] ?? '' }) : v.first === me ? UK.setupFirstYou : fmt(UK.setupFirst, { name: snap.names[v.first] ?? '' });
  const ready = v.ready[me];
  const status = ready ? (snap.mode === 'hotseat' ? '' : v.ready[other] ? '' : UK.readyYou) : v.ready[other] ? fmt(UK.readyPartner, { name: snap.names[other] ?? '' }) : '';
  return (
    <Frame testId="setup-screen"
      head={(
        <div className="topbar">
          <button type="button" className="iconbtn" aria-label={UK.btnBack} data-testid="btn-back" onClick={() => setAsk(true)}><IconBack /></button>
          <h1>{UK.setupTitle}</h1>
          {snap.code ? <span className="code">{fmt(UK.lobbyCode, { code: snap.code })}</span> : null}
        </div>
      )}
      foot={(
        <>
          <button type="button" className={`btn primary${ready ? ' on' : ''}`} data-testid="btn-ready" disabled={!linkOk} onClick={() => send({ t: 'ready', on: !ready })}>{ready ? UK.btnNotReady : UK.btnReady}</button>
          <p className="ready-line" data-testid="ready-line" aria-live="polite">{status}</p>
        </>
      )}>
      <section className="panel seats">
        {([me, other] as const).map((s) => (
          <div className="seatrow" key={s}>
            <span className="seatname"><SeatChip seat={s} name={snap.names[s]} /><span>{snap.names[s]}</span></span>
            <span className="muted">{s === me && online ? UK.seatYou : v.ready[s] ? '✓' : ''}</span>
          </div>
        ))}
      </section>
      <section className="panel">
        <h2 className="sec-sub">{firstLine}</h2>
        <p className="small">{fmt(UK.setupFirstNote, { n: v.rules.headStart })}</p>
      </section>
      <section className="panel">
        <div className="optrow">
          <span className="opt-title">{UK.optBonuses}</span>
          <button type="button" role="switch" aria-checked={v.options.bonuses} className={`switch${v.options.bonuses ? ' on' : ''}`} data-testid="btn-bonuses" disabled={!linkOk}
            onClick={() => send({ t: 'options', bonuses: !v.options.bonuses })}>{v.options.bonuses ? UK.optBonusesOn : UK.optBonusesOff}</button>
        </div>
        <p className="small">{fmt(UK.optBonusesNote, { n: v.rules.bonusCosy })}</p>
      </section>
      <button type="button" className="btn quiet" data-testid="btn-howto" onClick={() => openSheet('howto')}>{UK.btnHowTo}</button>
      {ask ? <Confirm text={online ? UK.leaveConfirm : UK.leaveConfirmLocal} onNo={() => setAsk(false)} onYes={() => { setAsk(false); leaveGame(); }} /> : null}
      {sheet === 'howto' ? <HowTo onClose={() => openSheet(null)} /> : null}
    </Frame>
  );
}
