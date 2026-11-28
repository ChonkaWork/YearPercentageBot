import type { OrderId } from '../../shared/types';
import { UK } from '../../content/uk';
import { PieceIcon } from '../board/PieceGlyph';
import { stationIcon } from '../board/stationIcons';
import { ColorSymbol, COLOR_VAR } from '../board/symbols';
import { Rosette } from './Icons';

const ink = { stroke: 'var(--ink)', strokeWidth: 5, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/** A small icon per order, drawn in code. */
export function OrderIcon({ id, size = 24 }: { id: OrderId; size?: number }) {
  let inner;
  switch (id) {
    case 'twoLines':
      inner = (
        <g>
          <path d="M10 30 H90" {...ink} stroke="var(--c-r)" strokeWidth={9} />
          <path d="M10 66 H90" {...ink} stroke="var(--c-b)" strokeWidth={9} />
          <circle cx={10} cy={30} r={9} fill="var(--c-r)" stroke="var(--ink)" strokeWidth={4} />
          <circle cx={90} cy={66} r={9} fill="var(--c-b)" stroke="var(--ink)" strokeWidth={4} />
        </g>
      );
      break;
    case 'fourColours':
      inner = (
        <g>
          {(['r', 'g', 'b', 'y'] as const).map((c, i) => (
            <g key={c} transform={`translate(${28 + (i % 2) * 44} ${28 + Math.floor(i / 2) * 44}) scale(1.7)`}>
              <ColorSymbol color={c} fill={COLOR_VAR[c]} ink="var(--ink)" />
            </g>
          ))}
        </g>
      );
      break;
    case 'sixStations':
      inner = (
        <g>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <circle key={i} cx={22 + (i % 3) * 28} cy={32 + Math.floor(i / 3) * 36} r={9} fill="#f6ead0" stroke="var(--ink)" strokeWidth={5} />
          ))}
          <path d="M22 32 H78 M22 68 H78" {...ink} strokeWidth={3} strokeDasharray="1 7" />
        </g>
      );
      break;
    case 'directHogwarts':
      inner = <g transform="translate(50 54) scale(1.5)">{stationIcon('castle')}</g>;
      break;
    case 'hogwartsLoop':
      inner = (
        <g>
          <path d="M30 70 A26 26 0 1 1 70 70" {...ink} strokeWidth={8} />
          <path d="M70 48 V72 H48" {...ink} strokeWidth={8} />
        </g>
      );
      break;
    case 'twoBridges': return <PieceIcon kind="bridge" size={size} />;
    case 'twoTunnels': return <PieceIcon kind="tunnelS" size={size} />;
    case 'junctions': return <PieceIcon kind="switch" size={size} />;
    case 'threeHalts': return <PieceIcon kind="halt" size={size} />;
    case 'longLine':
      inner = (
        <g>
          <path d="M8 60 H30 L50 30 H92" {...ink} strokeWidth={9} />
          <path d="M8 60 H30 L50 30 H92" {...ink} strokeWidth={4} stroke="#f6ead0" />
          <text x={50} y={92} textAnchor="middle" fontFamily="var(--font-display)" fontWeight={700} fontSize={30} fill="var(--ink)">14</text>
        </g>
      );
      break;
    case 'tidy':
      inner = (
        <g>
          <path d="M20 54 L42 76 L82 26" {...ink} strokeWidth={11} stroke="var(--c-g)" />
        </g>
      );
      break;
    case 'square':
      inner = (
        <g>
          <rect x={30} y={30} width={40} height={40} rx={6} fill="#f6ead0" stroke="var(--ink)" strokeWidth={5} />
          <path d="M50 30 V4 M30 50 H4 M70 50 H96" {...ink} strokeWidth={9} />
        </g>
      );
      break;
  }
  return <svg className="ic" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">{inner}</svg>;
}

export interface OrderView { id: OrderId; progress: number; own: boolean; opp: boolean; flip: number | null }

export function OrdersStrip({ orders, onOpen }: { orders: OrderView[]; onOpen(id: OrderId): void }) {
  return (
    <div className="orders" data-testid="orders">
      {orders.map((o) => {
        const pips = o.own ? 3 : Math.min(3, Math.floor(o.progress * 3.2));
        return (
          <button
            key={o.id}
            type="button"
            className={`chip${o.own ? ' done' : ''}${o.flip !== null ? ' flip' : ''}`}
            data-testid={`order-${o.id}`}
            data-own={o.own ? '1' : '0'}
            data-opp={o.opp ? '1' : '0'}
            onClick={() => onOpen(o.id)}
          >
            <OrderIcon id={o.id} />
            <span className="ttl">{UK.orderTitles[o.id]}</span>
            <span className="pips">{[0, 1, 2].map((i) => <i key={i} className={i < pips ? 'on' : ''} />)}</span>
            {(o.own || o.opp) && (
              <span className="rosettes">
                {o.own && <Rosette own />}
                {o.opp && <Rosette own={false} />}
              </span>
            )}
            {o.flip !== null && <span className="gain">+{o.flip}</span>}
          </button>
        );
      })}
    </div>
  );
}
