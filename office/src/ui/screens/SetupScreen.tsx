import type { ReactElement } from 'react';
import { BRANCH, fmt, UI } from '../../content/uk';
import { leaveGame, send, partnerName } from '../../game/sessionHost';
import { BRANCHES } from '../../shared/constants';
import type { GameView } from '../../shared/types';
import { useApp } from '../../state/store';
import { ConnectionBanner } from '../components/ConnectionBanner';
import { Frame } from '../components/Frame';

export function SetupScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const online = snap.link !== 'reconnecting' && snap.link !== 'offline';
  const mine = v.me.branch;
  const theirs = v.opp.branch;
  const myName = snap.names[v.seat] ?? '';
  const oppName = partnerName(snap);
  const started = v.start[v.seat];
  const oppStarted = v.start[v.seat === 0 ? 1 : 0];
  return (
    <Frame testId="setup-screen">
      <ConnectionBanner />
      <div className="screen-scroll">
        <header className="setup-head">
          <h1>{UI.setupTitle}</h1>
          <button type="button" className="btn small ghost" data-testid="btn-leave" onClick={leaveGame}>{UI.leave}</button>
        </header>
        <p className="note">{UI.setupHint}</p>
        <div className="branches">
          {BRANCHES.map((id) => {
            const isMine = id === mine;
            const isTheirs = id === theirs;
            return (
              <button type="button" key={id} className={`branch ${isMine ? 'mine' : ''} ${isTheirs ? 'theirs' : ''}`} data-testid={`branch-${id}`}
                disabled={!online || isTheirs} aria-pressed={isMine} onClick={() => { if (!isMine) send({ t: 'branch', id }); }}>
                <b>{isMine ? '● ' : ''}{BRANCH[id].name.toUpperCase()}</b>
                <span className="who">{isMine ? `${UI.setupYou}${myName ? ` · ${myName}` : ''}` : isTheirs ? fmt(UI.setupPartner, { name: oppName }) : ''}</span>
              </button>
            );
          })}
        </div>
        <p className="motto hand-font">«{BRANCH[mine].motto}»</p>
        <div className="setup-go">
          <button type="button" className={`btn wide ${started ? '' : 'primary'}`} data-testid="btn-start" disabled={!online} onClick={() => send({ t: 'start', on: !started })}>
            {started ? UI.setupCancel : UI.setupStart}
          </button>
          {started && !oppStarted ? <p className="note center-text" data-testid="setup-waiting">{fmt(UI.setupWaiting, { name: oppName })}</p> : null}
        </div>
      </div>
    </Frame>
  );
}
