// The castle zone of the night map (PLAN-V2 7.3): a faint castle silhouette across the central 3x3, a thin dotted frame, and nine
// windows (one per castle cell, in the cell's top-left corner where no piece strokes run) that glow when their cell is lit.
import { CASTLE_CELLS } from '../../shared/constants2';
import { cellX, cellY } from './geometry2';

/** Origin (board units) and side of the zone. */
export const ZONE = { x: 200, y: 200, size: 300 } as const;

const CRENELS = Array.from({ length: 9 }, (_, i) => 36 + i * 28);

/** Behind the pieces: the silhouette and the dotted frame. */
export function CastleMark() {
  return (
    <g pointerEvents="none" className="castle-wm">
      <rect x={ZONE.x + 3} y={ZONE.y + 3} width={ZONE.size - 6} height={ZONE.size - 6} rx={10} className="zone" />
      <g transform={`translate(${ZONE.x} ${ZONE.y})`}>
        <g className="castle-mark">
          <rect x={30} y={172} width={240} height={118} />
          {CRENELS.map((x) => <rect key={x} x={x} y={160} width={14} height={14} />)}
          <rect x={8} y={112} width={62} height={178} />
          <rect x={230} y={112} width={62} height={178} />
          <rect x={108} y={72} width={84} height={218} />
          <rect x={76} y={130} width={30} height={44} />
          <rect x={194} y={130} width={30} height={44} />
          <path d="M3 112 L39 50 L75 112 Z" />
          <path d="M225 112 L261 50 L297 112 Z" />
          <path d="M99 72 L150 6 L201 72 Z" />
          <path d="M74 130 L91 100 L108 130 Z" />
          <path d="M192 130 L209 100 L226 130 Z" />
        </g>
        <g className="castle-mark-edge">
          <path d="M8 290 V112 M70 290 V112 M3 112 L39 50 L75 112 M230 290 V112 M292 290 V112 M225 112 L261 50 L297 112 M108 290 V72 M192 290 V72 M99 72 L150 6 L201 72" />
          <path d="M30 172 H270" />
        </g>
        <path d="M128 290 V252 A22 22 0 0 1 172 252 V290 Z" fill="var(--sheet-shade)" opacity={0.55} />
        <path d="M150 6 V-6 L166 -1 L150 3" fill="var(--silver)" opacity={0.2} />
      </g>
    </g>
  );
}

/** Above the pieces: the nine windows. A lit window glows `--castle-glow`. */
export function CastleWindows({ lit }: { lit: ReadonlySet<number> }) {
  return (
    <g pointerEvents="none" className="castle-windows">
      {CASTLE_CELLS.map((c) => {
        const on = lit.has(c);
        return (
          <g key={c} transform={`translate(${cellX(c)} ${cellY(c)})`} data-window={c} data-lit={on ? '1' : '0'}>
            {on && <circle cx={14} cy={17} r={26} className="win-glow" />}
            <path d="M8 27 V14 A6 6 0 0 1 20 14 V27 Z" className={`win${on ? ' lit' : ''}`} />
            {on && <path d="M14 9 V27 M8 18 H20" stroke="#b07a2a" strokeWidth={1} />}
          </g>
        );
      })}
    </g>
  );
}
