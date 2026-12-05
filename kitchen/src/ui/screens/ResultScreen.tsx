import { useEffect, useState, type ReactElement } from 'react';
import { fmt, UK } from '../../content/uk';
import { isFast, useStage } from '../../game/player';
import { leaveGame, send } from '../../game/sessionHost';
import { vibrate } from '../../platform';
import { useApp } from '../../state/store';
import type { GameView, Seat } from '../../shared/types';
import { MarkArt } from '../art/CardArt';
import { Rail } from '../components/Rail';
import { SeatChip } from '../components/SeatBar';
import { useTable } from '../hooks';

function Cloche(): ReactElement {
  return (
    <svg viewBox="0 0 120 80" className="cloche" aria-hidden="true">
      <ellipse cx="60" cy="68" rx="52" ry="8" fill="#9aa1aa" stroke="#4e2d14" strokeWidth="2.500" />
      <path d="M14 66a46 46 0 0 1 92 0z" fill="#dfe3e8" stroke="#4e2d14" strokeWidth="2.500" />
      <circle cx="60" cy="16" r="6" fill="#9aa1aa" stroke="#4e2d14" strokeWidth="2.500" />
      <path d="M26 54a34 34 0 0 1 14-22" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" opacity=".8" />
    </svg>
  );
}

export function ResultScreen({ v }: { v: GameView }): ReactElement | null {
  const c = useTable();
  const finale = useStage((s) => s.finale);
  const locked = useApp((s) => s.locked);
  const [phase, setPhase] = useState<0 | 1 | 2>(finale && !isFast() ? 0 : 2);
  useEffect(() => {
    if (phase === 2) return;
    const t = setTimeout(() => setPhase(phase === 0 ? 1 : 2), phase === 0 ? 1200 : 1000);
    if (phase === 1) vibrate(60);
    return () => clearTimeout(t);
  }, [phase]);
  if (!c || !v.result) return null;
  const r = v.result;
  const hot = c.hot;
  const left: Seat = hot ? 0 : v.you;
  const right: Seat = left === 0 ? 1 : 0;
  const win = r.winner;
  const headline = r.decidedBy === 'draw' || win === null ? UK.resultDraw : !hot && win === v.you ? UK.resultWinYou : fmt(UK.resultWin, { name: c.name(win) });
  const sub = r.decidedBy === 'coins' && win !== null ? fmt(UK.resultByCoins, { a: v.coins[win], b: v.coins[win === 0 ? 1 : 0] }) : r.decidedBy === 'star' ? UK.resultByStar : '';
  const rows: { label: string; val: (s: Seat) => number; sub?: boolean }[] = [
    { label: UK.stats.marks, val: (s) => r.marks[s] },
    { label: UK.stats.fromBank, val: (s) => r.stats[s].fromBank },
    { label: UK.stats.tips, val: (s) => r.stats[s].tips, sub: true },
    { label: UK.stats.fromThem, val: (s) => r.stats[s].fromThem },
    { label: UK.stats.best, val: (s) => r.stats[s].best },
    { label: UK.stats.spent, val: (s) => r.stats[s].spent },
    { label: UK.stats.extraTurns, val: (s) => r.stats[s].extraTurns },
    { label: UK.stats.rethrows, val: (s) => r.stats[s].rethrows },
  ];
  const me = v.you;
  const voted = v.again[hot ? 0 : me];
  const partnerVoted = !hot && v.again[me === 0 ? 1 : 0] && !voted;
  const done = phase === 2;
  const seatBlock = (s: Seat): ReactElement => (
    <div className="res-seat" key={s}>
      <div className="res-head"><SeatChip seat={s} name={c.name(s)} /><b>{c.name(s)}</b>{phase >= 1 && v.marks[s].includes('star') ? <span className={'rosette' + (win === s ? ' win' : '')} data-testid={`rosette-${s}`}><MarkArt art="star" size={30} /></span> : null}</div>
      <Rail seat={s} t={v} mine={false} label={c.name(s)} />
    </div>
  );
  return (
    <main className="screen result" data-testid="result-screen">
      {seatBlock(right)}
      {seatBlock(left)}
      {!done ? (
        <div className="reveal" data-testid="reveal">
          <p className="reveal-text">{phase === 0 ? UK.revealCritic : UK.revealStar}</p>
          <div className={'cloche-wrap' + (phase === 1 ? ' lifted' : '')}><Cloche /></div>
          <button type="button" className="btn" data-testid="btn-skip" onClick={() => setPhase(2)}>{UK.revealSkip}</button>
        </div>
      ) : (
        <section className="result-body" data-testid="final-table">
          <h1 className="result-title" data-testid="winner-banner">{headline}</h1>
          {sub ? <p className="result-sub">{sub}</p> : null}
          <table className="stats">
            <thead><tr><th scope="col"><span className="vh">{UK.statsTitle}</span></th><th scope="col">{c.name(left)}</th><th scope="col">{c.name(right)}</th></tr></thead>
            <tbody>
              {rows.map((row) => <tr key={row.label} className={row.sub ? 'sub' : ''}><th scope="row">{row.label}</th><td>{row.val(left)}</td><td>{row.val(right)}</td></tr>)}
            </tbody>
          </table>
          <p className="result-min">{fmt(UK.resultMinutes, { n: r.minutes, turns: r.turns })}</p>
          {partnerVoted ? <p className="note" data-testid="again-partner">{fmt(UK.againPartner, { name: c.name(me === 0 ? 1 : 0) })}</p> : null}
          <button type="button" className="btn primary" data-testid="btn-again" disabled={voted || locked} onClick={() => send({ t: 'again', on: true })}>{voted ? UK.btnAgainWait : UK.btnAgain}</button>
          <p className="note soft">{UK.againNote}</p>
          <button type="button" className="btn" data-testid="btn-title" onClick={() => leaveGame()}>{UK.btnToTitle}</button>
        </section>
      )}
    </main>
  );
}
