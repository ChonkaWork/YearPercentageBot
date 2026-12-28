// A small paper card with its name and line, in the look of docs/PLAN.md 9.3, for the examples of the night intro. It does
// not depend on the table's components. WS-B owns this file.
import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { CardArt } from '../../art/index.ts';
import { cardLine, cardName } from '../../content/uk.ts';
import type { CardId } from '../../shared/types.ts';

export function MiniCard({ c, x, y, w = 68, h = 56, art, glow, faded, children, style }: {
  c: CardId; x: number; y: number; w?: number; h?: number; art?: boolean; glow?: boolean; faded?: boolean; children?: ReactNode; style?: CSSProperties;
}): ReactElement {
  return (
    <div className={'at mini-card' + (glow ? ' glow' : '') + (faded ? ' faded' : '')} style={{ width: w, height: h, transform: `translate(${x}px, ${y}px)`, ...style }} data-mini={c}>
      <b>{cardName(c)}</b>
      {art ? <CardArt id={c} w={Math.min(48, w - 12)} /> : null}
      <span>{cardLine(c)}</span>
      {children}
    </div>
  );
}
/** The back of a card: somebody else's hand, a deck, a discard pile. */
export function CardBack({ x, y, w = 30, h = 42, hidden }: { x: number; y: number; w?: number; h?: number; hidden?: boolean }): ReactElement {
  return <div className="at card-back" style={{ width: w, height: h, transform: `translate(${x}px, ${y}px)`, opacity: hidden ? 0 : 1 }} />;
}
