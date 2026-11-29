import type { CSSProperties, HTMLAttributes, ReactElement } from 'react';
import { emp } from '../../content/cards';
import type { Keyword } from '../../shared/types';
import { Art } from '../art/Art';
import { IconStar, KwGlyph } from '../art/glyphs';
import { staffShort } from '../names';

export interface TileUnit { id: string; gold: boolean; atk: number; hp: number; kw: Keyword[]; temp?: Keyword[] }
export type TileSize = 'board' | 'market' | 'big';

export interface UnitTileProps extends Omit<HTMLAttributes<HTMLButtonElement>, 'onClick'> {
  unit: TileUnit;
  size: TileSize;
  floor?: boolean;                 // market: show the floor number in the corner
  badge?: '×2' | '×3' | null;      // market: copies owned / triple
  dim?: boolean;
  state?: string;                  // extra classes: selected, target, dragging, dying ...
  uid?: number;
  onClick?(): void;
  testId?: string;
}

const KW_ORDER: Keyword[] = ['taunt', 'shield', 'toxic', 'overtime', 'reborn', 'cleave'];

export function UnitTile({ unit, size, floor, badge, dim, state, uid, onClick, testId, className, style, ...rest }: UnitTileProps): ReactElement {
  const def = emp(unit.id);
  const m = unit.gold ? 2 : 1;
  const atkCls = unit.atk > def.atk * m ? 'up' : unit.atk < def.atk * m ? 'down' : '';
  const hpCls = unit.hp > def.hp * m ? 'up' : unit.hp < def.hp * m ? 'down' : '';
  const kw = KW_ORDER.filter((k) => unit.kw.includes(k) || unit.temp?.includes(k));
  const pips = kw.filter((k) => k !== 'taunt').slice(0, 3);
  const taunt = kw.includes('taunt');
  const cls = ['tile', `sz-${size}`, unit.gold ? 'gold' : '', taunt ? 'taunt' : '', dim ? 'dim' : '', state ?? '', className ?? ''].filter(Boolean).join(' ');
  return (
    <button
      type="button"
      className={cls}
      data-testid={testId}
      data-uid={uid}
      data-id={unit.id}
      data-dept={def.dept}
      aria-label={`${def.name} ${unit.atk}/${unit.hp}`}
      onClick={onClick}
      style={{ '--dc': `var(--d-${def.dept})`, ...style } as CSSProperties}
      {...rest}
    >
      <span className="t-art"><Art id={unit.id} dept={def.dept} /></span>
      {floor ? <span className="t-floor">{def.floor}</span> : null}
      {unit.gold ? <span className="t-star"><IconStar size={size === 'board' ? 11 : 14} /></span> : null}
      {pips.length > 0 ? (
        <span className="t-pips">{pips.map((k) => <span key={k} className={`pip ${unit.temp?.includes(k) && !unit.kw.includes(k) ? 'tmp' : ''}`} data-kw={k}><KwGlyph kw={k} size={size === 'board' ? 14 : 16} /></span>)}</span>
      ) : null}
      {size !== 'board' ? <span className="t-name">{size === 'big' ? def.name : staffShort(unit.id)}</span> : null}
      <span className={`t-stat t-atk ${atkCls}`} data-testid={testId ? `${testId}-atk` : undefined}>{unit.atk}</span>
      <span className={`t-stat t-hp ${hpCls}`} data-testid={testId ? `${testId}-hp` : undefined}>{unit.hp}</span>
      {badge ? <span className={`t-badge ${badge === '×3' ? 'triple' : ''}`}>{badge}</span> : null}
    </button>
  );
}

/** An empty board seat. */
export function EmptySeat({ onClick, testId, label }: { onClick?(): void; testId?: string; label?: string }): ReactElement {
  return <button type="button" className="tile sz-board empty" data-testid={testId} aria-label={label ?? ''} onClick={onClick} tabIndex={-1} />;
}
