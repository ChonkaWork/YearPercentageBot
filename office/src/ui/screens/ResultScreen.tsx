import { useState } from 'react';
import type { ReactElement } from 'react';
import { BRANCH, fmt, UI } from '../../content/uk';
import { X } from '../../content/ws3';
import { leaveGame, partnerName, send } from '../../game/sessionHost';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { Frame } from '../components/Frame';
import { UnitTile } from '../components/UnitTile';

export function ResultScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const [tip, setTip] = useState<number | null>(null);
  const me = v.seat;
  const oppSeat = me === 0 ? 1 : 0;
  const kind = v.winner === 'draw' || v.winner === null ? 'draw' : v.winner === me ? 'win' : 'lose';
  const myName = BRANCH[v.me.branch].name;
  const oppBranch = BRANCH[v.opp.branch].name;
  const winnerName = kind === 'win' ? myName : oppBranch;
  const loserName = kind === 'win' ? oppBranch : myName;
  const title = kind === 'win' ? UI.winTitle : kind === 'lose' ? UI.loseTitle : UI.drawTitle;
  const text = kind === 'win' ? UI.winText : kind === 'lose' ? UI.loseText : UI.drawText;
  const againMine = v.again[me];
  const againOpp = v.again[oppSeat];
  const online = snap.link !== 'reconnecting' && snap.link !== 'offline';
  const oppName = partnerName(snap);
  const tipRow = tip !== null ? v.history[tip] : null;
  return (
    <Frame testId="result-screen" className={`result-${kind}`}>
      <ConnectionBanner />
      <div className="screen-scroll">
        <header className="result-head">
          <h1 data-testid="result-title">{title}</h1>
          <p>{fmt(text, { winner: winnerName, loser: loserName })}</p>
        </header>
        <div className="result-nums">
          <span><b>{myName}</b> ♥ {v.me.health}</span>
          <span><b>{oppBranch}</b> ♥ {v.opp.health}</span>
        </div>
        <p className="note center-text">{fmt(UI.resultRounds, { n: v.history.length })}</p>

        <section className="chronicle" aria-label={UI.history}>
          <h2 className="sec-sub">{UI.history}</h2>
          <div className="dots">
            {v.history.map((h, i) => {
              const k = h.winner === null ? 'draw' : h.winner === me ? 'won' : 'lost';
              return <button type="button" key={h.round} className={`dot ${k} ${tip === i ? 'on' : ''}`} data-testid={`dot-${h.round}`} aria-label={fmt(X.roundN, { n: h.round })} onClick={() => setTip(tip === i ? null : i)}><i /></button>;
            })}
          </div>
          {tipRow ? (
            <p className="dot-tip" data-testid="dot-tip">
              {fmt(X.roundN, { n: tipRow.round })}: {tipRow.winner === null ? X.draws : fmt(tipRow.winner === me ? UI.battleDamageWin : UI.battleDamageLose, { n: tipRow.damage })}
            </p>
          ) : null}
        </section>

        <section>
          <h2 className="sec-sub">{UI.resultBest}</h2>
          <div className="mini-row">{v.me.board.length === 0 ? <p className="note">{UI.oppBoardNone}</p> : v.me.board.map((u) => <UnitTile key={u.uid} unit={u} size="board" />)}</div>
          <h2 className="sec-sub">{UI.oppBoard}</h2>
          <div className="mini-row">{v.opp.board.length === 0 ? <p className="note">{UI.oppBoardNone}</p> : v.opp.board.map((u) => <UnitTile key={u.uid} unit={u} size="board" />)}</div>
        </section>

        <div className="row2 result-btns">
          <button type="button" className={`btn ${againMine ? '' : 'primary'}`} data-testid="btn-again" disabled={!online} onClick={() => send({ t: 'again', on: !againMine })}>{UI.again}</button>
          <button type="button" className="btn" data-testid="btn-to-title" onClick={leaveGame}>{UI.toTitle}</button>
        </div>
        {againMine && !againOpp ? <p className="note center-text" data-testid="again-waiting">{fmt(UI.againWaiting, { name: oppName })}</p> : null}
      </div>
    </Frame>
  );
}
