import type { CSSProperties, ReactElement } from 'react';
import { card } from '../../content/cards';
import { Art } from '../art/Art';
import { DeptGlyph, IconBolt, IconCoin, IconTarget } from '../art/glyphs';
import { X } from '../../content/ws3';
import { cardShort } from '../names';

export type CardTileSize = 'row' | 'hand' | 'big';

export interface DeckCardTileProps {
  id: string;
  size: CardTileSize;
  ally?: boolean;                  // «Свої» stripe glows
  dim?: boolean;
  badge?: string;                  // hand: "+1", "⚡", "ГРАЙ", "·"
  state?: string;
  onClick?(): void;
  testId?: string;
  showCost?: boolean;
}

const kindGlyph = (k: 'coin' | 'trick' | 'event'): ReactElement => (k === 'coin' ? <IconCoin size={11} /> : k === 'trick' ? <IconTarget size={11} /> : <IconBolt size={11} />);

export function DeckCardTile({ id, size, ally, dim, badge, state, onClick, testId, showCost }: DeckCardTileProps): ReactElement {
  const c = card(id);
  const cls = ['ctile', `cz-${size}`, c.kind, ally ? 'ally' : '', dim ? 'dim' : '', state ?? ''].filter(Boolean).join(' ');
  const style = { '--dc': c.dept ? `var(--d-${c.dept})` : 'var(--ink-2)' } as CSSProperties;
  const cost = showCost ?? size !== 'hand';
  return (
    <button type="button" className={cls} style={style} data-testid={testId} data-id={id} aria-label={c.name} onClick={onClick}>
      <span className="c-stripe" />
      {cost && c.cost > 0 ? <span className="c-cost">{c.cost}</span> : null}
      {size !== 'row' ? <span className="c-art"><Art id={id} dept={c.dept} /></span> : null}
      <span className="c-name">{size === 'hand' ? cardShort(id) : c.name}</span>
      {size === 'row' ? <span className="c-kind">{c.dept ? <DeptGlyph dept={c.dept} size={12} /> : null}{kindGlyph(c.kind)}</span> : null}
      {badge ? <span className={`c-badge ${badge === X.play ? 'play' : ''}`}>{badge}</span> : null}
    </button>
  );
}
