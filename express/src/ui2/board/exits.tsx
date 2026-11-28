// Exit signs in the 50-unit margin of Board2 (PLAN-V2 7.3): a signpost plate with the place icon (36 units), a stub of rail or road
// reaching the board edge, and a tiny rail or road mark on the plate so the net reads by form as well as by colour.
import { PLACES2 } from '../../content2/places2';
import type { BoardExit } from '../../shared/types2';
import { depotIcon, stationIcon } from '../../ui/board/stationIcons';
import { cellX, cellY, MID, vec } from './geometry2';

/** Where the edge midpoint of an exit is, in board units (on the board edge). */
export function exitEdgePoint(e: BoardExit): { x: number; y: number } {
  return { x: cellX(e.cell) + MID[e.side][0], y: cellY(e.cell) + MID[e.side][1] };
}

/** Distance from the board edge to the centre of the plate (a vehicle's lead-in is 45 units, PLAN-V2 6.1). */
export const SIGN_DISTANCE = 33;

/** Centre of the plate in board units. */
export function exitSignCentre(e: BoardExit): { x: number; y: number } {
  const p = exitEdgePoint(e);
  const [vx, vy] = vec(e.side);
  return { x: p.x + vx * SIGN_DISTANCE, y: p.y + vy * SIGN_DISTANCE };
}

function PlaceIcon({ place }: { place: BoardExit['place'] }) {
  const icon = PLACES2[place].icon;
  return icon === 'depot' ? depotIcon() : stationIcon(icon);
}

/** The signpost of one exit. `mini` draws a bare net-coloured dot with a stub. */
export function ExitSign({ exit, lit = false, mini = false, onTap }: { exit: BoardExit; lit?: boolean; mini?: boolean; onTap?: (slot: number) => void }) {
  const p = exitEdgePoint(exit);
  const [vx, vy] = vec(exit.side);
  const c = exitSignCentre(exit);
  const rail = exit.net === 'rail';
  const stub = `M${p.x} ${p.y}L${p.x + vx * 20} ${p.y + vy * 20}`;
  return (
    <g className={`exit${lit ? ' lit' : ''}`} data-testid={`exit-${exit.slot}`} data-place={exit.place} data-net={exit.net} onClick={onTap ? () => onTap(exit.slot) : undefined}>
      {lit && <circle cx={c.x} cy={c.y} r={40} className="sign-glow" />}
      {rail ? (
        <g className="sign-post">
          <path d={stub} className="sign-rail-o" />
          <path d={stub} className="sign-rail-i" />
        </g>
      ) : (
        <g className="sign-post">
          <path d={stub} className="sign-road-edge" />
          <path d={stub} className="sign-road" />
        </g>
      )}
      {mini ? (
        <circle cx={c.x} cy={c.y} r={17} fill={rail ? 'var(--silver)' : 'var(--lantern)'} stroke="var(--sheet-line)" strokeWidth={3} />
      ) : (
        <g transform={`translate(${c.x} ${c.y})`}>
          <rect x={-17} y={-17} width={34} height={34} rx={6} className="sign-plate" />
          <g transform="translate(0 -3.5) scale(.4)"><PlaceIcon place={exit.place} /></g>
          {rail ? (
            <g>
              <rect x={-13} y={9} width={26} height={6} rx={2} className="sign-badge-rail" />
              <path d="M-12 11 H12 M-12 13.4 H12" stroke="#dfe6ff" strokeWidth={1.1} />
              <path d="M-9 9.6 V14.4 M-3 9.6 V14.4 M3 9.6 V14.4 M9 9.6 V14.4" stroke="#9aa6d6" strokeWidth={1} />
            </g>
          ) : (
            <g>
              <rect x={-13} y={9} width={26} height={6} rx={2} className="sign-badge-road" />
              <rect x={-12} y={9.8} width={24} height={4.4} rx={1.6} fill="#f2b65a" />
              <path d="M-9 12 H9" stroke="#6b4a1f" strokeWidth={1} strokeDasharray="3 2.4" />
            </g>
          )}
        </g>
      )}
    </g>
  );
}

/** The name pill of an exit, drawn inward from the edge (enlarged views and on tap). */
export function ExitName({ exit }: { exit: BoardExit }) {
  const name = PLACES2[exit.place].name;
  const p = exitEdgePoint(exit);
  const w = name.length * 10.6 + 22;
  const [vx, vy] = vec(exit.side);
  let x = p.x - vx * 16, y = p.y - vy * 16;
  let anchor = 'middle';
  // side signs: the pill starts at the edge; top and bottom: centred on the exit
  if (exit.side === 1) { x = p.x - 10; anchor = 'end'; y = p.y; }
  if (exit.side === 3) { x = p.x + 10; anchor = 'start'; y = p.y; }
  if (exit.side === 0) y = 22;
  if (exit.side === 2) y = 678;
  const rx = anchor === 'middle' ? x - w / 2 : anchor === 'start' ? x - 11 : x - w + 11;
  return (
    <g className="exit-label" pointerEvents="none" data-testid={`exit-name-${exit.slot}`}>
      <rect x={rx} y={y - 18} width={w} height={34} rx={11} className="exit-name-bg" />
      <text x={x} y={y + 7} textAnchor={anchor as 'middle' | 'start' | 'end'} className="exit-name">{name}</text>
    </g>
  );
}
