// Small pieces shared by the shell screens: the candle bar, the stars, the album of a night.
import type { ReactElement } from 'react';
import { MemoryCard, VisionCard } from '../../art/Cards';
import { fmt, UK } from '../../content/uk';
import type { GameView } from '../../shared/types';

/** A candle lying down: `max` notches of wax, `lit` of them still there. Decoration; the numbers are in the aria-label. */
export function NotchBar({ lit, max, className, testId, dying }: { lit: number; max: number; className?: string; testId?: string; dying?: boolean }): ReactElement {
  return (
    <span className={'notch-bar' + (className ? ' ' + className : '')} data-testid={testId} role="img" aria-label={fmt(UK.candleAria, { n: lit, max })}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className="nb-cell">{i === lit && (lit > 0 || dying) ? <b className={'flame' + (lit === 0 ? ' dying' : '')} aria-hidden="true" /> : null}<i className={i < lit ? 'on' : ''} /></span>
      ))}
      {lit >= max ? <span className="nb-cell"><b className="flame" aria-hidden="true" /></span> : null}
    </span>
  );
}

function StarShape({ on }: { on: boolean }): ReactElement {
  return (
    <svg viewBox="-24 -24 48 48" className={'star' + (on ? ' on' : '')} aria-hidden="true" focusable="false">
      <path d="M0 -21 L6.2 -7 L21 -6.4 L9.6 3.2 L13.2 18 L0 10 L-13.2 18 L-9.6 3.2 L-21 -6.4 L-6.2 -7 Z" strokeLinejoin="round" />
    </svg>
  );
}

/** Three stars, `n` of them lit; `shown` pops them one by one in the finale. */
export function Stars({ n, shown = n, testId = 'stars' }: { n: number; shown?: number; testId?: string }): ReactElement {
  return (
    <span className="stars" data-testid={testId} data-stars={n} role="img" aria-label={fmt(UK.resultStarsAria, { n })}>
      {[0, 1, 2].map((i) => <span key={i} className={'star-slot' + (i < shown ? ' pop' : '')}><StarShape on={i < n && i < shown} /></span>)}
    </span>
  );
}

/** Everything the album of a night shows for one memory. The game is finished, so every target is known to both phones. */
export interface AlbumRound { n: number; photo: string; found: boolean; dreams: string[]; wrong: string[] }

export function albumRounds(v: GameView): AlbumRound[] {
  return v.rounds.flatMap((r, i) => {
    if (r.target === null) return [];
    return [{ n: i + 1, photo: r.cards[r.target], found: r.found, dreams: r.visions, wrong: r.out.map((c) => r.cards[c]) }];
  });
}

/** The album of the night: one block per memory with its photograph, the dreams that led to it and the wrong guesses. */
export function Album({ rounds }: { rounds: AlbumRound[] }): ReactElement {
  if (rounds.length === 0) return <p className="note" data-testid="album-empty">{UK.albumEmpty}</p>;
  return (
    <ol className="album" data-testid="album">
      {rounds.map((r) => (
        <li key={r.n} className={'album-block' + (r.found ? '' : ' lost')} data-testid={`album-${r.n}`}>
          <h3 className="album-h">{fmt(UK.albumMemory, { n: r.n })}</h3>
          <div className="album-row">
            <figure className="album-photo">
              <MemoryCard id={r.photo} label={fmt(UK.memoryAria, { n: r.n })} />
              <figcaption className={r.found ? 'badge' : 'badge off'}>{r.found ? UK.albumTarget : UK.albumLost}</figcaption>
            </figure>
            <div className="album-side">
              <div className="album-dreams">
                {r.dreams.map((id, i) => <div key={id} className="album-dream"><VisionCard id={id} label={fmt(UK.dreamAria, { n: i + 1 })} /></div>)}
              </div>
              {r.wrong.length > 0 ? (
                <div className="album-wrong" aria-label={UK.albumWrong}>
                  {r.wrong.map((id) => (
                    <figure key={id} className="album-miss"><MemoryCard id={id} label={UK.albumWrong} /><span className="cross" aria-hidden="true" /></figure>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
          <p className="album-line">{fmt(UK.albumFound, { dreams: r.dreams.length, wrong: r.wrong.length })}</p>
        </li>
      ))}
    </ol>
  );
}
