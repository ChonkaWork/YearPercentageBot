// The board renderer (PLAN 5.2, 5.3): an SVG with viewBox 0 0 BOARD_SIZE (GRID x GRID cells of 100 units), one parchment sheet drawn as ink.
// The same component draws the own board, the live mini board, the expanded opponent board and the final boards.
import { memo, useEffect, useMemo, useRef, type PointerEvent as RPE, type ReactNode, type Ref } from 'react';
import { analyze } from '../../engine';
import { PLACES } from '../../content/places';
import type { BoardState, MapDef, PlacedPiece } from '../../shared/types';
import { Fireplace, Forest, Lake, Willow } from './terrain';
import { PieceGlyph } from './PieceGlyph';
import { cellX, cellY, MID, stationStub, vec, BOARD_SIZE } from './geometry';
import { GRID, ROUNDS } from '../../shared/constants';
import type { Ghost } from './ghost';
import { depotIcon, stationIcon } from './stationIcons';
import { ColorSymbol, COLOR_VAR } from './symbols';
import { exitDirs } from './geometry';

export type BoardVariant = 'own' | 'mini' | 'full' | 'final';

export interface BoardProps {
  map: MapDef;
  board: BoardState;
  round: number;
  variant: BoardVariant;
  testId?: string;
  testPrefix?: 'cell' | 'opp-cell';
  marks?: ReadonlySet<number>;
  floo?: ReadonlySet<number>;
  ghost?: Ghost | null;
  picked?: number | null;
  labelCell?: number | null;
  names?: boolean;
  animateNew?: boolean;
  /** Loose ends flashing one by one at the end of the game, with the "-1" pops. */
  looseFlash?: { cell: number; dir: number }[] | null;
  sprouting?: ReadonlySet<number>;
  onCell?: (cell: number) => void;
  onCellDown?: (cell: number, e: RPE) => void;
  svgRef?: Ref<SVGSVGElement>;
  playArea?: boolean;
  className?: string;
  children?: ReactNode;
}

const pieceKey = (p: PlacedPiece): string => `${p.cell}:${p.kind}:${p.rot}:${p.round}`;

function Station({ map, cell, connected, delivering, mini, name, hasFloo }: {
  map: MapDef; cell: number; connected: boolean; delivering: boolean; mini: boolean; name: boolean; hasFloo: boolean;
}) {
  const st = map.stations.find((s) => s.cell === cell);
  if (!st) return null;
  const cx = cellX(cell), cy = cellY(cell);
  const place = PLACES[st.place];
  const glow = delivering ? 'glow-strong' : connected ? 'glow-soft' : '';
  return (
    <g transform={`translate(${cx} ${cy})`} className={`station st-${st.color}`}>
      {glow && <circle cx={50} cy={50} r={delivering ? 50 : 42} fill={`url(#glow-${st.color})`} className={glow} />}
      {mini ? (
        <g transform="translate(50 50)">
          <circle r={36} fill={COLOR_VAR[st.color]} stroke="var(--ink)" strokeWidth={6} />
          <g transform="scale(2.4)"><ColorSymbol color={st.color} fill="#fff7e0" ink="var(--ink)" /></g>
        </g>
      ) : (
        <>
          <g transform="translate(48 56) scale(.8)">{stationIcon(place.icon)}</g>
          <g transform="translate(79 27)">
            <circle r={13.5} fill={COLOR_VAR[st.color]} stroke="var(--ink)" strokeWidth={2.2} />
            <g transform="scale(.9)"><ColorSymbol color={st.color} fill="#fff7e0" ink="var(--ink)" /></g>
          </g>
          {(connected || delivering) && (
            <g className="lamps"><circle cx={25} cy={82} r={2.6} className="lamp" /><circle cx={72} cy={82} r={2.6} className="lamp" /></g>
          )}
          {hasFloo && <g transform="translate(24 80) scale(.9)"><Fireplace /></g>}
          {name && <text x={50} y={98} textAnchor="middle" className="st-name">{place.name}</text>}
        </>
      )}
      {mini && hasFloo && <circle cx={50} cy={50} r={44} fill="none" stroke="var(--floo)" strokeWidth={7} />}
    </g>
  );
}

function BoardImpl(p: BoardProps) {
  const { map, board, round, variant } = p;
  const mini = variant === 'mini';
  const analysis = useMemo(() => analyze(map, board), [map, board]);
  const known = useRef<Set<string> | null>(null);
  const everNew = useRef<Set<string>>(new Set());
  const keys = board.pieces.map(pieceKey);
  if (known.current && p.animateNew) for (const k of keys) if (!known.current.has(k)) everNew.current.add(k);
  useEffect(() => { known.current = new Set(keys); });

  const terrain = (c: number): 'plain' | 'lake' | 'forest' => {
    const ch = map.rows[Math.floor(c / GRID)][c % GRID];
    return ch === '~' ? 'lake' : ch === '^' ? 'forest' : 'plain';
  };
  const stationCells = new Set(map.stations.map((s) => s.cell));
  const pieceAt = new Map(board.pieces.map((pc) => [pc.cell, pc]));
  const delivering = new Set(analysis.delivering);
  const showName = (c: number): boolean => !mini && (p.names === true || p.labelCell === c);
  const cells = Array.from({ length: GRID * GRID }, (_, i) => i);

  const stubs: { cell: number; d: number }[] = [];
  for (const pc of board.pieces) {
    for (const d of exitDirs(pc.kind, pc.rot)) {
      const [vx, vy] = vec(d);
      const nx = (pc.cell % GRID) + vx, ny = Math.floor(pc.cell / GRID) + vy;
      if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) continue;
      const n = ny * GRID + nx;
      if (stationCells.has(n) || n === map.depot) stubs.push({ cell: n, d: (d + 2) % 4 });
    }
  }

  const looseMarks = round >= ROUNDS - 2 || p.variant === 'final' ? analysis.looseEnds : [];

  return (
    <svg
      ref={p.svgRef}
      className={`board board-${variant}${p.className ? ` ${p.className}` : ''}`}
      viewBox={`0 0 ${BOARD_SIZE} ${BOARD_SIZE}`}
      data-testid={p.testId}
      data-play-area={p.playArea ? '' : undefined}
      role="img"
    >
      <rect x={7} y={7} width={BOARD_SIZE - 14} height={BOARD_SIZE - 14} rx={mini ? 36 : 6} fill="url(#paper-grad)" filter={mini ? undefined : 'url(#deckle)'} className="paper" />
      <g className="terrain">
        {cells.map((c) => {
          const t = terrain(c);
          const willow = board.willows.includes(c);
          if (t === 'plain' && !willow) return null;
          return (
            <g key={c} transform={`translate(${cellX(c)} ${cellY(c)})`}>
              {willow ? <Willow sprout={p.sprouting?.has(c)} /> : t === 'lake' ? <Lake /> : <Forest />}
            </g>
          );
        })}
      </g>
      {!mini && (
        <g className="grid">
          {Array.from({ length: GRID - 1 }, (_, k) => k + 1).map((i) => (
            <g key={i}><path d={`M${i * 100} 14 V${BOARD_SIZE - 14}`} /><path d={`M14 ${i * 100} H${BOARD_SIZE - 14}`} /></g>
          ))}
        </g>
      )}
      <g className="stubs">
        {stubs.map((s, i) => (
          <path key={i} d={stationStub(s.d as 0 | 1 | 2 | 3)} className="rail-o stub" transform={`translate(${cellX(s.cell)} ${cellY(s.cell)})`} />
        ))}
        {stubs.map((s, i) => (
          <path key={`i${i}`} d={stationStub(s.d as 0 | 1 | 2 | 3)} className="rail-i stub" style={{ stroke: 'var(--parchment)' }} transform={`translate(${cellX(s.cell)} ${cellY(s.cell)})`} />
        ))}
      </g>
      <g className="pieces">
        {board.pieces.map((pc) => {
          const t = terrain(pc.cell);
          const willow = board.willows.includes(pc.cell);
          const bg = t === 'lake' ? 'var(--lake-wash)' : t === 'forest' || willow ? 'var(--forest-wash)' : 'var(--parchment)';
          const k = pieceKey(pc);
          return (
            <g key={k} transform={`translate(${cellX(pc.cell)} ${cellY(pc.cell)})`} data-piece={pc.cell}>
              <PieceGlyph kind={pc.kind} rot={pc.rot} tone={pc.round === round ? 'cur' : 'old'} bg={bg} draw={everNew.current.has(k)} />
              {everNew.current.has(k) && p.animateNew && (
                <circle r={5} className="quill" cx={50} cy={50} />
              )}
            </g>
          );
        })}
      </g>
      <g className="stations">
        {map.stations.map((st) => (
          <Station
            key={st.cell} map={map} cell={st.cell} mini={mini} name={showName(st.cell)}
            connected={analysis.stationsInN.includes(st.cell)} delivering={delivering.has(st.color)}
            hasFloo={board.floo.includes(st.cell)}
          />
        ))}
        <g transform={`translate(${cellX(map.depot)} ${cellY(map.depot)})`} className="depot">
          {mini ? (
            <g transform="translate(50 50)">
              <rect x={-34} y={-34} width={68} height={68} rx={14} fill="#b8553f" stroke="var(--ink)" strokeWidth={6} />
              <text y={14} textAnchor="middle" className="depot-mini">9¾</text>
            </g>
          ) : (
            <g transform="translate(50 56) scale(.8)">{depotIcon()}</g>
          )}
        </g>
      </g>
      {looseMarks.length > 0 && !mini && (
        <g className="loose">
          {looseMarks.map((le, i) => {
            const [x, y] = MID[le.dir], [vx, vy] = vec(le.dir as 0 | 1 | 2 | 3);
            const ang = (Math.atan2(vy, vx) * 180) / Math.PI + 90;
            return (
              <g key={i} transform={`translate(${cellX(le.cell) + x - vx * 8} ${cellY(le.cell) + y - vy * 8}) rotate(${ang})`}>
                <rect x={-9} y={-2.5} width={18} height={5} rx={2} className="buffer" />
                <rect x={-7} y={2} width={3} height={7} className="buffer" /><rect x={4} y={2} width={3} height={7} className="buffer" />
              </g>
            );
          })}
        </g>
      )}
      {p.looseFlash && (
        <g className="loose-flash">
          {p.looseFlash.map((le, i) => {
            const [x, y] = MID[le.dir];
            const gx = cellX(le.cell) + x, gy = cellY(le.cell) + y;
            const delay = Math.min(300, 1400 / Math.max(1, p.looseFlash?.length ?? 1)) * i;
            return (
              <g key={i} transform={`translate(${gx} ${gy})`}>
                <g className="flash" style={{ animationDelay: `${delay}ms` }}>
                  <circle r={20} className="flash-ring" />
                  <text y={-26} textAnchor="middle" className="flash-text">-1</text>
                </g>
              </g>
            );
          })}
        </g>
      )}
      <rect x={7} y={7} width={BOARD_SIZE - 14} height={BOARD_SIZE - 14} rx={6} fill="url(#vignette)" pointerEvents="none" className="vignette" />
      {p.floo && p.floo.size > 0 && (
        <g className="floo-marks" pointerEvents="none">
          {[...p.floo].map((c) => (
            <circle key={c} cx={cellX(c) + 50} cy={cellY(c) + 50} r={44} fill="url(#glow-floo)" className="floo-pulse" />
          ))}
        </g>
      )}
      {p.marks && p.marks.size > 0 && !mini && (
        <g className="marks" pointerEvents="none">
          {[...p.marks].map((c) => <circle key={c} cx={cellX(c) + 50} cy={cellY(c) + 50} r={7} className="mark" />)}
        </g>
      )}
      {p.picked != null && p.picked >= 0 && (
        <g transform={`translate(${cellX(p.picked)} ${cellY(p.picked)})`} className="picked" pointerEvents="none">
          <rect x={6} y={6} width={88} height={88} rx={12} className="picked-ring" />
        </g>
      )}
      {p.ghost && (
        <g transform={`translate(${cellX(p.ghost.cell)} ${cellY(p.ghost.cell)})`} pointerEvents="none" data-testid="ghost" data-legal={p.ghost.legal ? '1' : '0'}>
          <g className={`ghost ${p.ghost.legal ? 'ok' : 'bad'}`} key={`${p.ghost.cell}${p.ghost.rot}${p.ghost.legal}`}>
            <rect x={5} y={5} width={90} height={90} rx={10} className="ghost-plate" />
            <PieceGlyph kind={p.ghost.kind} rot={p.ghost.rot} tone={p.ghost.legal ? 'ghost' : 'bad'} bg="#fbf1d6" />
          </g>
        </g>
      )}
      {p.onCell && (
        <g className="hits">
          {cells.map((c) => (
            <rect
              key={c} x={cellX(c)} y={cellY(c)} width={100} height={100} fill="transparent"
              data-testid={p.testPrefix ? `${p.testPrefix}-${c}` : undefined}
              data-occupied={pieceAt.has(c) || stationCells.has(c) || c === map.depot ? '1' : undefined}
              onClick={() => p.onCell?.(c)}
              onPointerDown={p.onCellDown ? (e) => p.onCellDown?.(c, e) : undefined}
            />
          ))}
        </g>
      )}
      {p.children}
    </svg>
  );
}

export const Board = memo(BoardImpl);
