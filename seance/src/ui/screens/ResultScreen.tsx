// The result (docs/PLAN.md 3.9): the finale once per game and device, then the stars, the ghost's line, the album of the night and the rematch.
import { useState, type ReactElement } from 'react';
import { fmt, NOUNS, plural, UK } from '../../content/uk';
import { finaleDue, lastWordsLine } from '../../game/finale';
import { forgetLocal, leaveGame, send } from '../../game/sessionHost';
import { reducedMotion } from '../../platform';
import type { GameView, Seat } from '../../shared/types';
import { useApp } from '../../state/store';
import { Frame } from '../common/Frame';
import { Finale } from './Finale';
import { Album, albumRounds, NotchBar, Stars } from './parts';

/** «Снів наслано: 7 · з першого сну: 3 · 18 хв» breaks only at the dots. */
function Stats({ line }: { line: string }): ReactElement {
  const parts = line.split(' · ');
  return <>{parts.map((p, i) => <span key={i}><span className="nobr">{p}</span>{i < parts.length - 1 ? ' · ' : ''}</span>)}</>;
}

export function ResultScreen({ v }: { v: GameView }): ReactElement {
  const snap = useApp((s) => s.snap);
  const [playing, setPlaying] = useState(() => finaleDue(snap.code, v.game, reducedMotion()));
  const r = v.result!;
  if (playing) return <Finale v={v} onDone={() => setPlaying(false)} />;

  const won = r.outcome === 'won';
  const hot = snap.mode === 'hotseat';
  const solo = snap.mode === 'solo';
  const other: Seat = v.you === 0 ? 1 : 0;
  const mineAgain = v.again[v.you];
  const partnerAgain = v.again[other] && !mineAgain && !hot;
  const wait = mineAgain && !hot;
  const nextGhost = snap.names[(1 - v.ghost) as Seat] ?? '';
  const total = v.memories;
  return (
    <Frame testId="result-screen" className={'result ' + (won ? 'won' : 'lost')}>
      <div className="result-scroll">
        <header className="result-head">
          <h1 className="result-title" data-testid="result-title">{won ? UK.resultWon : UK.resultLost}</h1>
          <Stars n={r.stars} />
          {won ? <p className="star-title" data-testid="star-title">{UK.resultStarTitles[r.stars]}</p> : null}
          <p className="result-text">
            {won ? (r.candleLeft > 0 ? fmt(UK.resultWonText, { notches: plural(r.candleLeft, NOUNS.notch) }) : UK.resultWonTextNone) : fmt(UK.resultLostText, { n: r.found, total })}
          </p>
          <div className="result-candle"><NotchBar lit={r.candleLeft} max={v.candleMax} testId="result-candle" /></div>
        </header>
        <section className="ghost-says" data-testid="ghost-says" aria-label={UK.lastWordsTitle}>
          <p className="words-title">{UK.lastWordsTitle}</p>
          <p className="words-line" data-testid="ghost-line">{lastWordsLine(v)}</p>
        </section>
        <p className="result-stats" data-testid="result-stats"><Stats line={fmt(UK.resultStats, { dreams: r.visions, first: r.firstTry, minutes: r.minutes })} /></p>
        <h2 className="album-title">{UK.albumTitle}</h2>
        <Album rounds={albumRounds(v)} />
      </div>
      <footer className="result-bar">
        {partnerAgain ? <p className="note center again-partner" data-testid="again-partner">{fmt(UK.againPartner, { name: snap.names[other] ?? '' })}</p> : null}
        <p className="note soft center" data-testid="again-note">{solo ? UK.againNoteSolo : fmt(UK.againNote, { name: nextGhost })}</p>
        <div className="result-btns">
          <button type="button" className="btn primary" data-testid="btn-again" disabled={wait} onClick={() => send({ t: 'again', on: true })}>{wait ? UK.btnAgainWait : UK.btnAgain}</button>
          <button type="button" className="btn" data-testid="btn-title" onClick={() => { forgetLocal(); leaveGame(); }}>{UK.btnToTitle}</button>
        </div>
      </footer>
    </Frame>
  );
}
