// The end of the game (docs/PLAN.md 3.4): the last round's tiling, the staged reveal, then the table. Keeps `btn-again` and `btn-title`.
import { useState, type ReactElement } from 'react';
import { useViewport } from '../../platform/useViewport';
import { UK, fmt } from '../../content/uk';
import { revealScript } from '../../game/reveal';
import { installReveal, markRevealed, revealDue } from '../../game/revealControl';
import { leaveGame, send } from '../../game/sessionHost';
import type { GameView, Seat } from '../../shared/types';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';
import { TilingOverlay } from '../game/TilingOverlay';
import { Reveal } from './Reveal';
import { StoveMini } from './StoveMini';

installReveal();

const minus = (n: number): string => (n > 0 ? `−${n}` : '0');
const plus = (n: number): string => (n > 0 ? `+${n}` : '0');

export function ResultScreen({ v }: { v: GameView }): ReactElement {
  const names = useApp((s) => s.snap.names);
  const mode = useApp((s) => s.snap.mode);
  const code = useApp((s) => s.snap.code);
  const tiling = useApp((s) => s.tiling);
  const revealedGame = useApp((s) => s.revealed);
  const vp = useViewport();
  const stoveCell = vp.h >= 620 ? 26 : 22;
  // decided once, when the screen first opens: a reload after the reveal goes straight to the table
  const [due] = useState(() => revealDue(code, v.game));
  const shared = mode === 'hotseat';
  const script = revealScript(v, { names, viewer: v.you, shared });
  const r = v.result!;
  const showReveal = !tiling && due && revealedGame !== v.game;

  if (tiling) {
    return <Frame testId="result-screen" className="result-wait"><TilingOverlay /></Frame>;
  }
  if (showReveal) return <Reveal v={v} onDone={() => markRevealed(code, v.game)} />;

  const order: Seat[] = [v.you, v.you === 0 ? 1 : 0];
  const other: Seat = v.you === 0 ? 1 : 0;
  const waiting = mode === 'online' && v.again[v.you];
  const partner = mode === 'online' && v.again[other] && !v.again[v.you];
  const rows: { label: string; value: (s: Seat) => string; total?: boolean }[] = [
    { label: UK.resultRowTiles, value: (s) => String(r.scores[s].gained) },
    { label: UK.resultRowFloor, value: (s) => minus(r.scores[s].lost) },
    { label: UK.resultRowBonusRows, value: (s) => plus(r.scores[s].bonus.rows * 2) },
    { label: UK.resultRowBonusCols, value: (s) => plus(r.scores[s].bonus.cols * 7) },
    { label: UK.resultRowBonusColors, value: (s) => plus(r.scores[s].bonus.colors * 10) },
    { label: UK.resultRowTotal, value: (s) => String(r.scores[s].score), total: true },
  ];
  return (
    <Frame testId="result-screen" className="result">
      <h1 className="rs-head" data-testid="result-headline">{script.headline}</h1>
      {script.sub.map((l, i) => <p key={i} className="rs-sub">{l}</p>)}
      <div className="rs-grid">
        {order.map((s) => (
          <div key={s} className={'rs-col' + (r.winner === s ? ' win' : '')} data-testid={`result-col-${s}`}>
            <p className="rs-name">{names[s]}{!shared && s === v.you ? <span className="rs-you"> · {UK.seatYou}</span> : null}</p>
            <p className="rs-master">{UK.masterTitles[r.titles[s]]}</p>
            <StoveMini wall={v.players[s].wall} free={v.free} cell={stoveCell} rows={fullRows(v, s)} cols={fullCols(v, s)} frame={r.winner === s}
              label={names[s] ?? ''} />
          </div>
        ))}
      </div>
      <table className="rs-table" data-testid="result-table">
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className={row.total ? 'tot' : ''}>
              <th scope="row">{row.label}</th>
              {order.map((s) => <td key={s} className={r.winner === s ? 'win' : ''} data-testid={row.total ? `result-total-${s}` : undefined}>{row.value(s)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="rs-stats">{fmt(UK.resultStats, { rounds: r.rounds, tiles: r.scores[0].tiles + r.scores[1].tiles })}<br />{fmt(UK.resultMinutes, { n: r.minutes })}</p>
      {partner ? <p className="note rs-note">{fmt(UK.againPartner, { name: names[other] ?? '' })} {UK.againNote}</p> : null}
      <div className="rs-buttons">
        <button type="button" className="btn primary" data-testid="btn-again" disabled={waiting} onClick={() => send({ t: 'again', on: true })}>{waiting ? UK.btnAgainWait : UK.btnAgain}</button>
        <button type="button" className="btn" data-testid="btn-title" onClick={() => leaveGame()}>{UK.btnToTitle}</button>
      </div>
    </Frame>
  );
}

function fullRows(v: GameView, s: Seat): number[] { return v.players[s].wall.map((row, i) => (row.every((t) => t !== null) ? i : -1)).filter((i) => i >= 0); }
function fullCols(v: GameView, s: Seat): number[] { return [0, 1, 2, 3, 4].filter((c) => v.players[s].wall.every((row) => row[c] !== null)); }
