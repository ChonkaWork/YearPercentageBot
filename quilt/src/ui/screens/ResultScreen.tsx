import { useState, type ReactElement } from 'react';
import { fmt, NOUNS, plural, UK } from '../../content/uk';
import { leaveGame, send } from '../../game/sessionHost';
import { reducedMotion } from '../../platform';
import type { GameView, Seat } from '../../shared/types';
import { useApp } from '../../state/store';
import { Frame } from '../components/Frame';
import { Quilt } from '../components/Quilt';
import { Reveal, winnerLine } from '../components/Reveal';

function revealKey(code: string | null, game: number): string { return `quilt.revealed.${code ?? 'local'}.${game}`; }

function due(code: string | null, game: number): boolean {
  if (reducedMotion()) return false;
  try {
    if (sessionStorage.getItem(revealKey(code, game))) return false;
    sessionStorage.setItem(revealKey(code, game), '1');
    return true;
  } catch { return true; }
}

export function ResultScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const hot = snap.mode === 'hotseat';
  const [reveal, setReveal] = useState(() => due(snap.code, v.game));
  const r = v.result!;
  const names = snap.names;
  if (reveal) return <Frame testId="result-screen" className="result"><Reveal v={v} names={names} hotseat={hot} onDone={() => setReveal(false)} /></Frame>;

  const other: Seat = v.you === 0 ? 1 : 0;
  const mineAgain = v.again[v.you];
  const partnerAgain = v.again[other] && !mineAgain;
  const againLabel = mineAgain && !hot ? UK.btnAgainWait : UK.btnAgain;
  return (
    <Frame testId="result-screen" className="result">
      <h1 className="result-title" data-testid="winner-banner">{winnerLine(v, names, hot)}</h1>
      <div className="result-quilts" data-testid="final-table">
        {([0, 1] as Seat[]).map((s) => {
          const sc = r.scores[s];
          return (
            <section key={s} className={'result-col' + (r.winner === s ? ' win' : '')}>
              <Quilt rows={v.players[s].rows} placed={v.players[s].placed} cell={18} />
              <h2 className="rc-name">{names[s]}{v.cat === s ? ' · ' + UK.revealCat : ''}</h2>
              <p className="rc-title">{UK.quiltTitles[r.titles[s]]}</p>
              <dl className="rc-rows">
                <dt>{UK.revealThread}</dt><dd>{sc.thread}</dd>
                <dt>{fmt(UK.revealMothLine, { holes: sc.holes, n: sc.holePenalty }).split(' =')[0]}</dt><dd>−{sc.holePenalty}</dd>
                <dt>{UK.revealCat}</dt><dd>{sc.cat > 0 ? `+${sc.cat}` : '—'}</dd>
                <dt className="tot">{UK.revealTotal}</dt><dd className="tot" data-testid={`total-${s}`}>{sc.total}</dd>
              </dl>
              <p className="rc-stats">{fmt(UK.resultStats, { patches: plural(sc.patches, NOUNS.patch), spiders: plural(sc.spiders, NOUNS.spider), passes: plural(sc.passes, NOUNS.time) })}</p>
            </section>
          );
        })}
      </div>
      <p className="note">{fmt(UK.resultMinutes, { n: r.minutes })}</p>
      {partnerAgain ? <p className="note" data-testid="again-partner">{fmt(UK.againPartner, { name: names[other] ?? '' })}</p> : null}
      <p className="note soft">{UK.againNote}</p>
      <button type="button" className="btn primary" data-testid="btn-again" disabled={mineAgain && !hot} onClick={() => send({ t: 'again', on: true })}>{againLabel}</button>
      <button type="button" className="btn" data-testid="btn-title" onClick={() => leaveGame()}>{UK.btnToTitle}</button>
    </Frame>
  );
}
