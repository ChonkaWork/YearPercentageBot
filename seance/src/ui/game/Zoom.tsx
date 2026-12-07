// The zoom (docs/PLAN.md 3.6): one card, big. Swipe or the arrows walk through the cards of the same kind.
import { useRef, type PointerEvent, type ReactElement } from 'react';
import { MemoryCard as MemoryArt, VisionCard } from '../../art/Cards.tsx';
import { fmt, UK } from '../../content/uk.ts';

export interface ZoomItem { id: string; i: number }

export function Zoom({ kind, items, pos, arrival, thumbs, pick, ghostTarget, choose, onChoose, onPos, onClose, onPick }: {
  kind: 'memory' | 'dream';
  items: ZoomItem[];
  pos: number;                       // position inside `items`
  arrival?: boolean;                 // a dream that has just arrived: a soft entrance
  thumbs?: string[];                 // memory zoom: the dreams of this memory, to compare
  pick?: boolean;                    // memory zoom for the medium during `guess`: show btn-zoom-pick
  ghostTarget?: boolean;             // the ghost's zoom of the target card
  choose?: string;                   // the ghost's art hand: the engraving shown, offered with btn-zoom-choose
  onChoose?: (id: string) => void;
  onPos: (pos: number) => void;
  onClose: () => void;
  onPick?: (card: number) => void;
}): ReactElement | null {
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const item = items[pos];
  if (!item) return null;
  const go = (d: number): void => { const n = pos + d; if (n >= 0 && n < items.length) onPos(n); };
  const labelOf = (it: ZoomItem | undefined): string => (!it ? '' : kind === 'dream' ? fmt(UK.dreamAria, { n: it.i + 1 }) : fmt(UK.memoryAria, { n: it.i + 1 }));
  const aria = labelOf(item);
  const onDown = (e: PointerEvent): void => { down.current = { x: e.clientX, y: e.clientY, t: Date.now() }; };
  const onUp = (e: PointerEvent): void => {
    const d = down.current; down.current = null;
    if (!d) return;
    if ((e.target as HTMLElement).closest('button')) return;
    const dx = e.clientX - d.x; const dy = e.clientY - d.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1);
    else if (Math.abs(dx) < 12 && Math.abs(dy) < 12) onClose();
  };
  return (
    <div className={'zoom' + (arrival ? ' arrival' : '')} data-testid="zoom" data-kind={kind} role="dialog" aria-modal="true" aria-label={aria}
      onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { down.current = null; }}>
      <button type="button" className="zoom-close" data-testid="zoom-close" aria-label={UK.btnClose} onClick={onClose}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
      </button>
      <div className="zoom-main">
        <button type="button" className="zoom-arrow prev" data-testid="zoom-prev" aria-label={labelOf(items[pos - 1])} disabled={pos <= 0} onClick={() => go(-1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5L8 12L15 19" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <div className={'zoom-card' + (ghostTarget ? ' gold' : '')} data-testid="zoom-card" key={item.id}>
          {kind === 'dream' ? <VisionCard id={item.id} label={aria} /> : <MemoryArt id={item.id} label={aria} />}
        </div>
        <button type="button" className="zoom-arrow next" data-testid="zoom-next" aria-label={labelOf(items[pos + 1])} disabled={pos >= items.length - 1} onClick={() => go(1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5L16 12L9 19" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
      {kind === 'memory' && thumbs && thumbs.length > 0 ? (
        <div className="zoom-thumbs" aria-hidden="true">{thumbs.map((id) => <span className="zt" key={id}><VisionCard id={id} /></span>)}</div>
      ) : null}
      <p className="zoom-hint">{UK.zoomHint}</p>
      {choose && onChoose ? <button type="button" className="btn primary zoom-pick" data-testid="btn-zoom-choose" onClick={() => onChoose(choose)}>{UK.artZoomChoose}</button> : null}
      {pick && onPick ? <button type="button" className="btn primary zoom-pick" data-testid="btn-zoom-pick" onClick={() => onPick(item.i)}>{UK.zoomPick}</button> : null}
    </div>
  );
}
