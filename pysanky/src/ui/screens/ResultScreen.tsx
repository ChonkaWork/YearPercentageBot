// The Result (docs/PLAN.md 3.4): the staged reveal once, then the final table and the rematch.
import { useState, type ReactElement } from 'react';
import { fmt, NOUNS, plural, UK } from '../../content/uk';
import { leaveGame, send } from '../../game/sessionHost';
import { reducedMotion } from '../../platform';
import type { GameView, Seat } from '../../shared/types';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';
import { Reveal } from './Reveal';
import { EggGrid, loserLine, Visitors, winnerLine } from './parts';

const revealKey = (code: string | null, game: number): string => `pysanky.revealed.${code ?? 'local'}.${game}`;

/** The reveal plays once per game and device; a reload or reduced motion goes straight to the table. */
function due(code: string | null, game: number): boolean {
  if (reducedMotion()) return false;
  try {
    if (sessionStorage.getItem(revealKey(code, game))) return false;
    sessionStorage.setItem(revealKey(code, game), '1');
    return true;
  } catch { return true; }
}

/** «12 писанок · гостей: 2 · 25 ходів»: it breaks only at the dots */
function statsOf(line: string): ReactElement {
  const parts = line.split(' · ');
  return <>{parts.map((p, i) => <span key={i}><span className="nobr">{p}</span>{i < parts.length - 1 ? ' · ' : ''}</span>)}</>;
}

export function ResultScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const hot = snap.mode === 'hotseat';
  const [reveal, setReveal] = useState(() => due(snap.code, v.game));
  const r = v.result!;
  const names = snap.names;
  if (reveal) return <Frame testId="result-screen" className="result reveal-on"><Reveal v={v} names={names} hotseat={hot} onDone={() => setReveal(false)} /></Frame>;

  const other: Seat = v.you === 0 ? 1 : 0;
  const mineAgain = v.again[v.you];
  const partnerAgain = v.again[other] && !mineAgain;
  const wait = mineAgain && !hot;
  const lose = loserLine(v, hot);
  const rows: { key: string; label: string; of: (s: Seat) => number; total?: boolean }[] = [
    { key: 'cards', label: UK.resultRowCards, of: (s) => r.scores[s].cardPoints },
    { key: 'patrons', label: UK.resultRowPatrons, of: (s) => r.scores[s].patronPoints },
    { key: 'total', label: UK.resultRowTotal, of: (s) => r.scores[s].points, total: true },
  ];
  return (
    <Frame testId="result-screen" className="result">
      <h1 className="result-title" data-testid="winner-banner">{winnerLine(v, names, hot)}</h1>
      {lose ? <p className="note center">{lose}</p> : null}
      <div className="result-cols" data-testid="final-table">
        {([0, 1] as Seat[]).map((s) => {
          const sc = r.scores[s];
          return (
            <section key={s} className={'result-col' + (r.winner === s ? ' win' : '')} data-testid={`result-col-${s}`}>
              <h2 className="rc-name">{names[s]}</h2>
              <p className="rc-title">{UK.masterTitles[r.titles[s]]}</p>
              <EggGrid cards={[...v.players[s].cards]} size={22} />
              <div className="rc-visitors">{sc.patrons > 0 ? <Visitors ids={v.players[s].patrons} size={34} /> : <p className="rc-none">{UK.revealNoPatrons}</p>}</div>
              <p className="rc-stats">{statsOf(fmt(UK.resultStats, { cards: plural(sc.cards, NOUNS.card), patrons: sc.patrons, turns: plural(sc.turns, NOUNS.turn) }))}</p>
            </section>
          );
        })}
      </div>
      <div className="result-table" role="table">
        {rows.map((row) => (
          <div key={row.key} className={'rt-row' + (row.total ? ' tot' : '')} role="row">
            <span className="rt-label" role="cell">{row.label}</span>
            <b role="cell" data-testid={row.total ? 'total-0' : undefined}>{row.of(0)}</b>
            <b role="cell" data-testid={row.total ? 'total-1' : undefined}>{row.of(1)}</b>
          </div>
        ))}
      </div>
      <p className="note center">{fmt(UK.resultMinutes, { n: r.minutes })}</p>
      {partnerAgain ? <p className="note center again-partner" data-testid="again-partner">{fmt(UK.againPartner, { name: names[other] ?? '' })}</p> : null}
      <p className="note soft center">{UK.againNote}</p>
      <div className="result-btns">
        <button type="button" className="btn primary big" data-testid="btn-again" disabled={wait} onClick={() => send({ t: 'again', on: true })}>{wait ? UK.btnAgainWait : UK.btnAgain}</button>
        <button type="button" className="btn" data-testid="btn-title" onClick={() => leaveGame()}>{UK.btnToTitle}</button>
      </div>
    </Frame>
  );
}
