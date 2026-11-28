// A piece as ink on a 100x100 cell: two rails with sleepers, plus bridge, tunnel portals and halt platform (PLAN 5.3).
// One component serves the board, the ghost, the dice and the picker.
import { exitsOf } from '../../engine/pieces';
import type { Dir, PieceKind, Rot } from '../../shared/types';
import { MID, trackPaths, vec } from './geometry';

export type Tone = 'old' | 'cur' | 'ghost' | 'bad' | 'die';

interface Props {
  kind: PieceKind;
  rot: Rot;
  tone?: Tone;
  /** Colour of the channel between the rails (the terrain behind the piece). */
  bg?: string;
  /** Draw-on animation (a freshly placed piece). */
  draw?: boolean;
}

function Portal({ d }: { d: Dir }) {
  // a stone arch standing at the edge, opening toward the cell centre
  const [x, y] = MID[d];
  const [vx, vy] = vec(d);
  const ang = Math.atan2(vy, vx) * (180 / Math.PI) + 90; // 0 deg = portal on the north edge
  return (
    <g transform={`translate(${x - vx * 6} ${y - vy * 6}) rotate(${ang - 180})`}>
      <path d="M-17 7 V-4 A17 15 0 0 1 17 -4 V7 Z" className="portal-stone" />
      <path d="M-10 7 V-2 A10 9 0 0 1 10 -2 V7 Z" className="portal-hole" />
    </g>
  );
}

export function PieceGlyph({ kind, rot, tone = 'cur', bg: bgIn = 'var(--parchment)', draw = false }: Props) {
  let bg = bgIn;
  const { rails, branch, hidden } = trackPaths(kind, rot);
  const exits = exitsOf(kind, rot).flat();
  const tunnel = kind === 'tunnelS' || kind === 'tunnelC';
  const pl = draw ? { pathLength: 100 } : {};
  if (kind === 'bridge') bg = '#b99262';
  return (
    <g className={`piece tone-${tone}${draw ? ' drawing' : ''}`}>
      {kind === 'bridge' && (
        <g transform={`rotate(${rot * 90} 50 50)`}>
          <rect x={30} y={-2} width={40} height={104} className="bridge-deck" />
          <path d="M30 -2 V102 M70 -2 V102" className="bridge-edge" />
          <path d="M30 14 H70 M30 30 H70 M30 46 H70 M30 62 H70 M30 78 H70 M30 94 H70" className="bridge-plank" />
          <path d="M20 22 q10 -10 10 0 M20 56 q10 -10 10 0 M20 90 q10 -10 10 0 M80 22 q-10 -10 -10 0 M80 56 q-10 -10 -10 0 M80 90 q-10 -10 -10 0" className="bridge-arch" />
        </g>
      )}
      {tunnel && hidden.map((d, i) => <path key={`h${i}`} d={d} className="tunnel-hint" />)}
      {kind === 'halt' && (
        <g transform={`rotate(${rot * 90} 50 50)`} className="halt-deco">
          <rect x={64} y={26} width={17} height={48} rx={2} className="halt-platform" />
          <path d="M66 36 H79 M66 46 H79 M66 56 H79 M66 66 H79" className="halt-board" />
          <path d="M72 24 V34" className="halt-post" />
          <circle cx={72} cy={22} r={3.6} className="halt-lamp" />
        </g>
      )}
      {branch.map((d, i) => <path key={`bo${i}`} d={d} className="rail-o branch" {...pl} />)}
      {branch.map((d, i) => <path key={`bi${i}`} d={d} className="rail-i branch" style={{ stroke: bg }} {...pl} />)}
      <g className="sleepers">
        {rails.map((d, i) => <path key={i} d={d} className="rail-sleeper" />)}
      </g>
      {rails.map((d, i) => <path key={`o${i}`} d={d} className="rail-o" {...pl} />)}
      {rails.map((d, i) => <path key={`i${i}`} d={d} className="rail-i" style={{ stroke: bg }} {...pl} />)}
      {tunnel && (exits as Dir[]).map((d) => <Portal key={d} d={d} />)}
    </g>
  );
}

/** A piece on its own square tile, for dice and pickers. */
export function PieceIcon({ kind, rot = 0, size = 40, bg = 'var(--parchment)' }: { kind: PieceKind; rot?: Rot; size?: number; bg?: string }) {
  const lake = kind === 'bridge';
  const forest = kind === 'tunnelS' || kind === 'tunnelC';
  const ground = lake ? 'var(--lake-wash)' : forest ? 'var(--forest-wash)' : bg;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="piece-icon">
      {(lake || forest) && <rect x={4} y={4} width={92} height={92} rx={12} fill={ground} />}
      <PieceGlyph kind={kind} rot={rot} tone="die" bg={ground} />
    </svg>
  );
}
