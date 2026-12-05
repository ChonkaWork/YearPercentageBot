// A piece of «Нічний рейс» as ink on a 100x100 cell (PLAN-V2 7.3): silver rails with sleepers, a wide lantern-amber road with a
// dashed centre line, small roofed station platforms, a stone arch for the viaduct. One component serves the board, the ghost,
// the dice, the specials row and the pickers. All shapes come from `glyphPaths`.
import { memo } from 'react';
import type { Rot } from '../../shared/types';
import type { Kind2 } from '../../shared/types2';
import type { Dir } from '../../shared/types';
import { glyphPaths, waterPath, type GlyphStroke, type GlyphStation } from './geometry2';

export type Tone2 = 'old' | 'cur' | 'ghost' | 'bad' | 'die';

interface Props {
  kind: Kind2;
  rot: Rot;
  flip: boolean;
  tone?: Tone2;
  /** Colour behind the piece (the channel between the two rails). */
  bg?: string;
  /** Draw-on animation (a freshly placed piece). */
  draw?: boolean;
}

const BRIDGE_STONE = '#3b4678';
const BRIDGE_PLANK = '#6b5a3c';

function Road({ s, pl }: { s: GlyphStroke; pl: object }) {
  return (
    <>
      <path d={s.d} className="road-edge" {...pl} />
      <path d={s.d} className="road-band" {...pl} />
      <path d={s.d} className="road-dash" />
    </>
  );
}

function Rail({ s, bg, pl, sleepers = true }: { s: GlyphStroke; bg: string; pl: object; sleepers?: boolean }) {
  return (
    <>
      {sleepers && <path d={s.d} className="rail-sleeper" />}
      <path d={s.d} className="rail-o" {...pl} />
      <path d={s.d} className="rail-i" style={{ stroke: bg }} {...pl} />
    </>
  );
}

function River({ s, pl }: { s: GlyphStroke; pl: object }) {
  return (
    <>
      <path d={s.d} className="river-edge" {...pl} />
      <path d={s.d} className="river-band" {...pl} />
      <path d={s.d} className="river-wave" />
    </>
  );
}

const RIPPLES = ['M16 26q5-5 10 0t10 0', 'M56 20q5-5 10 0t10 0', 'M24 66q5-5 10 0t10 0', 'M58 74q5-5 10 0t10 0', 'M40 48q5-5 10 0t10 0'];
/** The water of a lake cell: a scalloped square (straight where the water goes on, a curved shore elsewhere) with ripples and a foam coast. */
function Water({ sides }: { sides: Dir[] }) {
  const { fill, shore } = waterPath(sides);
  const id = `wclip${sides.slice().sort().join('')}`;
  return (
    <g className="water2" data-water={sides.join('')}>
      <clipPath id={id}><path d={fill} /></clipPath>
      <path d={fill} className="water-fill" />
      <g clipPath={`url(#${id})`}>{RIPPLES.map((d, i) => <path key={i} d={d} className="water-ripple" />)}</g>
      {shore && <path d={shore} className="water-shore" />}
    </g>
  );
}

const WATER_STEM: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** A short plank from the station plate of a pier toward the water. */
function Plank({ dir }: { dir: Dir }) {
  const [vx, vy] = WATER_STEM[dir];
  const x1 = 50 + vx * 30, y1 = 50 + vy * 30;
  return <path d={`M50 50L${x1} ${y1}`} className="pier-plank" />;
}

function Station({ st }: { st: GlyphStation }) {
  return (
    <g className="station2">
      <g transform={`translate(${st.px} ${st.py}) rotate(${st.angle})`}>
        <rect x={-15} y={-8} width={30} height={16} rx={4} className="plat" />
        <rect x={-13} y={-6} width={26} height={12} rx={3} className="plat-roof" />
        <path d="M-12 0 H12" className="plat-ridge" />
      </g>
      <circle cx={st.x} cy={st.y} r={9} className="lamp-halo" />
      <circle cx={st.x} cy={st.y} r={3.8} className="lamp2" />
    </g>
  );
}

function GlyphImpl({ kind, rot, flip, tone = 'cur', bg = 'var(--sheet)', draw = false }: Props) {
  const p = glyphPaths(kind, rot, flip);
  const pl = draw ? { pathLength: 100 } : {};
  const roads = p.strokes.filter((s) => s.net === 'road' && !s.over);
  const rails = p.strokes.filter((s) => s.net === 'rail' && !s.over);
  const rivers = p.strokes.filter((s) => s.net === 'river');
  const over = p.strokes.filter((s) => s.over);
  return (
    <g className={`g2 tone-${tone}${draw ? ' drawing' : ''}`}>
      {p.water && <Water sides={p.water} />}
      {p.water && p.stations.length > 0 && <Plank dir={p.water[0]} />}
      {rivers.map((s, i) => <River key={`v${i}`} s={s} pl={pl} />)}
      {roads.map((s, i) => <Road key={`r${i}`} s={s} pl={pl} />)}
      {rails.map((s, i) => <Rail key={`l${i}`} s={s} bg={bg} pl={pl} />)}
      {p.bridge && p.bridge.water && (
        <g transform={`rotate(${p.bridge.angle - 90} 50 50)`} className="bridge2 bridge-w">
          <rect x={26} y={25} width={48} height={50} rx={3} className="bridge-deck-w" />
          <path d="M26 25V75M74 25V75" className="bridge-rail-w" />
        </g>
      )}
      {p.bridge && !p.bridge.water && (
        <g transform={`rotate(${p.bridge.angle - 90} 50 50)`} className="bridge2">
          <rect x={31} y={20} width={38} height={60} rx={3} fill={BRIDGE_STONE} className="bridge-deck2" />
          <path d="M31 20 V80 M69 20 V80" className="bridge-edge2" />
          <rect x={31} y={41} width={9} height={18} rx={4} className="bridge-arch2" />
          <rect x={60} y={41} width={9} height={18} rx={4} className="bridge-arch2" />
          <path d="M31 26 H69 M31 74 H69" className="bridge-lip2" />
        </g>
      )}
      {over.map((s, i) => (s.net === 'road'
        ? <Road key={`o${i}`} s={s} pl={pl} />
        : <Rail key={`o${i}`} s={s} bg={p.bridge?.water ? BRIDGE_PLANK : BRIDGE_STONE} pl={pl} sleepers={false} />))}
      {p.stations.map((st, i) => <Station key={`s${i}`} st={st} />)}
    </g>
  );
}

export const Glyph2 = memo(GlyphImpl);

/** A piece on its own night-blue tile, for dice, pickers, specials and the how-to. */
export function PieceIcon2({ kind, rot = 0, flip = false, size = 40, tile = true }: { kind: Kind2; rot?: Rot; flip?: boolean; size?: number; tile?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="piece-icon2">
      {tile && <rect x={3} y={3} width={94} height={94} rx={14} className="tile2" />}
      <Glyph2 kind={kind} rot={rot} flip={flip} tone="die" bg="var(--tile)" />
    </svg>
  );
}
