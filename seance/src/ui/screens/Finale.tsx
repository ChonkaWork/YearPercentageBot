// The finale (docs/PLAN.md 11): the candle, the photographs of the night with their dreams, the stars, the ghost's one line.
// A tap anywhere or `btn-skip` jumps to the result; `__seance.reveal.skip()` does the same.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { MemoryCard, VisionCard } from '../../art/Cards';
import { fmt, UK } from '../../content/uk';
import { debugHooks } from '../../game/debugHooks';
import { finaleScript, frameAt } from '../../game/finale';
import { vibrate } from '../../platform';
import type { GameView } from '../../shared/types';
import { Frame } from '../common/Frame';
import { NotchBar, Stars } from './parts';

export function Finale({ v, onDone }: { v: GameView; onDone: () => void }): ReactElement {
  const script = useMemo(() => finaleScript(v), [v]);
  const [t, setT] = useState(0);
  const finished = useRef(false);
  const finish = (): void => { if (finished.current) return; finished.current = true; onDone(); };

  useEffect(() => {
    vibrate(60);
    const t0 = performance.now();
    const id = setInterval(() => {
      const el = performance.now() - t0;
      setT(el);
      if (el >= script.totalMs) finish();
    }, 40);
    // the debug API's `reveal.skip()` runs whatever hook was there before (WS-A's pick reveal), then ends the finale
    const prev = debugHooks.revealSkip;
    const mine = (): void => { prev(); finish(); };
    debugHooks.revealSkip = mine;
    return () => { clearInterval(id); if (debugHooks.revealSkip === mine) debugHooks.revealSkip = prev; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script]);

  const f = frameAt(script, t);
  const won = script.won;
  const buzzed = useRef(false);
  useEffect(() => { if (f.letters >= script.line.length && f.wordsTitle && won && !buzzed.current) { buzzed.current = true; vibrate([40, 60, 40]); } }, [f.letters, f.wordsTitle, won, script.line.length]);

  const photos = script.photos.slice(0, f.photos);
  return (
    <Frame testId="finale" className={'finale ' + (won ? 'won' : 'lost') + ' step-' + f.step}>
      <div className="finale-tap" onClick={finish} data-testid="finale-tap">
        <button type="button" className="btn btn-ghost finale-skip" data-testid="btn-skip" onClick={(e) => { e.stopPropagation(); finish(); }}>{UK.revealSkip}</button>
        <div className={'finale-candle' + (f.smoke ? ' out' : '')} data-testid="finale-candle">
          <NotchBar lit={won ? f.lit : 0} max={v.candleMax} dying={!won && t < 1000} />
          {f.smoke ? <span className="smoke" aria-hidden="true" /> : null}
        </div>
        <ol className="finale-photos" data-testid="finale-photos">
          {photos.map((p, i) => {
            const r = v.rounds[p.round];
            const faceDown = !p.found && !f.turned;
            return (
              <li key={p.round} className={'fp' + (i === photos.length - 1 ? ' landing' : '') + (p.found ? '' : ' unfound')} style={{ ['--tilt' as string]: i % 2 ? '1.6deg' : '-1.6deg' }} data-testid={`finale-photo-${p.round + 1}`}>
                <div className="fp-dreams">
                  {r.visions.map((id, k) => <div key={id} className="fp-dream"><VisionCard id={id} label={fmt(UK.dreamAria, { n: k + 1 })} /></div>)}
                </div>
                <div className={'fp-photo' + (!p.found && f.turned ? ' turn' : '')}>
                  <MemoryCard id={r.cards[r.target ?? 0]} label={fmt(UK.memoryAria, { n: p.round + 1 })} back={faceDown} />
                </div>
              </li>
            );
          })}
        </ol>
        <div className="finale-verdict" aria-live="polite">
          {f.verdict ? (won
            ? <><Stars n={script.stars} shown={f.stars} testId="finale-stars" /><p className="verdict-title">{UK.resultStarTitles[script.stars]}</p></>
            : <p className="verdict-title lost-line">{UK.resultLost}</p>) : <p className="verdict-title"> </p>}
        </div>
        <div className="finale-words" data-testid="finale-words">
          {f.wordsTitle ? <p className="words-title">{UK.lastWordsTitle}</p> : <p className="words-title"> </p>}
          <p className="words-line" aria-label={script.line}>
            <span>{script.line.slice(0, f.letters)}</span><span className="rest" aria-hidden="true">{script.line.slice(f.letters)}</span>
          </p>
        </div>
      </div>
    </Frame>
  );
}
