// The top bar (docs/PLAN.md 3.4): the candle, the five memories, the album and the how-to.
import type { ReactElement } from 'react';
import { fmt, UK } from '../../content/uk.ts';
import type { GameView } from '../../shared/types.ts';
import { Candle } from './Candle.tsx';

export function TopBar({ view, onAlbum, onHelp }: { view: GameView; onAlbum: () => void; onHelp: () => void }): ReactElement {
  const found = view.rounds.filter((r) => r.found).length;
  const dots: ReactElement[] = [];
  for (let k = 0; k < view.memories; k++) {
    const state = k < found ? 'found' : k === view.round && view.phase !== 'done' ? 'now' : 'todo';
    dots.push(<span key={k} className={'dot ' + state} data-state={state} />);
  }
  return (
    <header className="top-bar" data-testid="top-bar">
      <Candle left={view.candle} max={view.candleMax} />
      <div className="memories" data-testid="memories" role="img" aria-label={fmt(UK.memoriesAria, { n: found, total: view.memories })}>{dots}</div>
      <button type="button" className="icon-btn" data-testid="btn-album" aria-label={UK.btnAlbum} onClick={onAlbum}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="7" width="12" height="14" rx="1.6" fill="none" stroke="currentColor" strokeWidth="2" transform="rotate(-8 10 14)" /><rect x="8" y="3" width="12" height="15" rx="1.6" fill="#17131c" stroke="currentColor" strokeWidth="2" /><path d="M10.5 15L13.5 11L15.5 13.5L17.5 11.5L18 15Z" fill="currentColor" /></svg>
      </button>
      <button type="button" className="icon-btn" data-testid="btn-help" aria-label={UK.btnHelp} onClick={onHelp}>
        <span className="qm" aria-hidden="true">?</span>
      </button>
    </header>
  );
}
