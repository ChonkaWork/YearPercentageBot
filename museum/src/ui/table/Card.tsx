// An inventory card (docs/PLAN.md 9.3): the name, a drawing where there is room for one, the line that says what it does.
import type { CSSProperties, ReactElement } from 'react';
import { CardArt } from '../../art/index.ts';
import { textWidth, wrap } from '../../content/fit.ts';
import { PLACES } from '../../content/places.ts';
import { cardLine, cardName } from '../../content/uk.ts';
import type { CardId } from '../../shared/types.ts';
import { font } from './places.ts';
import { Words } from './Words.tsx';

/** `free` = how much of the card its neighbour leaves uncovered (a full hand): the text keeps to that part. */
export function CardFace({ c, w, h, kind, free }: { c: CardId; w: number; h: number; kind: 'hand' | 'store'; free?: number }): ReactElement {
  const name = PLACES[kind === 'hand' ? 'handName' : 'storeName']; const line = PLACES[kind === 'hand' ? 'handLine' : 'storeLine'];
  // in a very narrow strip (eight cards on a small phone) the words go nearly to its edges and may get smaller still
  const tight = free !== undefined && free < Math.min(w, 46);
  const room = free === undefined || free >= w ? w - 6 : free - (tight ? 2 : 4);
  const least = tight ? 6.8 : 7.6;
  // side by side a number and its noun never part; in a narrow strip a line may break anywhere
  const text = room < 55 && kind === 'hand' ? cardLine(c).replace(/\u00A0/g, ' ') : cardLine(c);
  // a word that is wider than the strip («бадьорість» in a full hand) makes the line smaller, as with the name
  const longest = Math.max(...text.split(' ').map((x) => textWidth(x, line.size, line.face)));
  const lineSize = kind === 'hand' && longest > room ? Math.max(least, (line.size * room) / longest) : line.size;
  const lines = wrap(text, kind === 'hand' ? room : line.w, lineSize, line.face).length;
  const nameLines = kind === 'hand' ? Math.max(2, wrap(cardName(c), room, name.size, name.face).length) : 2;
  // what is left between the name and the line belongs to the drawing
  const free_h = h - 10 - nameLines * name.size * 1.16 - lines * lineSize * 1.16;
  const art = kind === 'hand' && free_h >= 24 ? Math.min(room, 60, Math.floor(free_h / 0.7)) : 0;
  const word = Math.max(...cardName(c).split(/ |(?<=-)/).map((x) => textWidth(x, name.size, name.face)));
  const nameSize = kind === 'hand' && word > room ? Math.max(least, (name.size * room) / word) : name.size;
  const text_w: CSSProperties = { width: room };
  return (
    <span className={'card-face ' + kind + (art ? '' : ' stamped')} style={{ width: w, height: h, ...(tight ? { paddingInline: 1, alignItems: 'flex-start' } : {}) }}>
      {art ? null : <span className="card-stamp"><CardArt id={c} w={Math.round(w * (kind === 'hand' ? 0.9 : 0.82))} /></span>}
      <span className="card-name" style={{ ...font(kind === 'hand' ? 'handName' : 'storeName', nameSize), ...(kind === 'hand' ? text_w : {}) }}>{cardName(c)}</span>
      {art ? <span className="card-art" style={text_w}><CardArt id={c} w={art} /></span> : <i className="card-gap" />}
      <span className="card-line" style={{ ...font(kind === 'hand' ? 'handLine' : 'storeLine', lineSize), ...(kind === 'hand' ? text_w : {}) }}><Words text={text} /></span>
    </span>
  );
}
