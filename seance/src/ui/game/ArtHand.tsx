// The ghost's hand in the art deck («Гравюри»): a swipeable row of engravings, a row of tints, a caption.
// A tap chooses an engraving; the magnifier on the chosen one opens the zoom. The tint shows on every engraving at once,
// so the row is also the preview of what will be sent.
import { useEffect, useRef, type ReactElement } from 'react';
import { ArtCard, preloadArt } from '../../art/Cards.tsx';
import { fmt, PALETTE_UK, UK } from '../../content/uk.ts';
import type { Row } from '../../game/compose.ts';
import type { Hand, PaletteId } from '../../shared/types.ts';
import { Tile } from './Tile.tsx';

export function ArtHand({ hand, art, palette, locked, onArt, onZoom, onTint }: {
  hand: Hand; art: string | null; palette: PaletteId | null; locked: boolean;
  onArt: (id: string) => void; onZoom: (i: number) => void; onTint: (row: Row, id: string, el: HTMLElement) => void;
}): ReactElement {
  const cards = hand.art ?? [];
  const key = cards.join(',');
  const rowRef = useRef<HTMLDivElement>(null);
  // every engraving of the hand is fetched at once: sending (and the zoom) must not wait for the network
  useEffect(() => { preloadArt(cards); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  // a new hand starts at its left end
  useEffect(() => { rowRef.current?.scrollTo({ left: 0 }); }, [key]);
  const caption = palette ? fmt(UK.artCaptionTint, { palette: PALETTE_UK[palette] }) : UK.artCaptionNone;
  return (
    <div className={'arthand' + (locked ? ' locked' : '')} data-testid="art-hand">
      <div className="art-row" data-testid="art-row" ref={rowRef} role="listbox" aria-label={UK.artHandAria}>
        {cards.map((id, k) => {
          const on = art === id;
          return (
            <div className={'art-slot' + (on ? ' on' : '')} key={id}>
              <button type="button" className="art-pick" data-testid={`art-${id}`} role="option" aria-selected={on} aria-label={fmt(UK.artCardAria, { n: k + 1, total: cards.length })}
                style={{ animationDelay: `${k * 35}ms` }} onClick={() => onArt(id)}>
                <ArtCard art={id} palette={palette ?? 'none'} eager />
              </button>
              {on ? (
                <button type="button" className="art-zoom" data-testid="btn-art-zoom" aria-label={UK.artZoomBtn} onClick={() => onZoom(k)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6" fill="none" stroke="currentColor" strokeWidth="2.4" /><path d="M15 15L21 21" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg>
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="art-bottom">
        <div className="row art-tints" data-testid="row-palette">
          <span className="row-label">{UK.rowPalette}</span>
          <div className="row-tiles">
            {hand.palettes.map((id, k) => <Tile key={id} row="palette" id={id} index={k} on={palette === id} onTap={onTint} />)}
          </div>
        </div>
        <p className="caption" data-testid="caption" aria-live="polite">{caption}</p>
      </div>
    </div>
  );
}
