// One patch drawn procedurally (docs/PLAN.md 8.4): the outline of its cells, a fabric, a stitch line, spiders or a decoration.
// Everything is in cell units; the caller scales the group by the cell size.
import { useMemo, type ReactElement } from 'react';
import { outlinePath } from '../../game/outline';
import { orderedCells } from '../../game/placing';
import type { Cell, PieceDef, Rot } from '../../shared/types';
import { darker, FAB, patternId } from './FabricDefs';

const hash = (s: string): number => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

export interface PatchProps {
  def: PieceDef | 'latka';
  cells: readonly Cell[];           // oriented cells in `orderedCells` order (decorations sit on the first ones)
  /** Draws with no spiders and no decoration (tiny pictures). */
  plain?: boolean;
}

function Decoration({ id, cell }: { id: string; cell: Cell }): ReactElement | null {
  const k = hash(id) % 3;
  const [x, y] = cell;
  if (k === 0) {
    return (
      <g transform={`translate(${x + 0.5} ${y + 0.5})`}>
        <circle r=".19" fill="#0b0810" fillOpacity=".35" stroke="#efe6d4" strokeWidth=".03" strokeOpacity=".8" />
        <circle cx="-.055" cy="-.055" r=".022" fill="#efe6d4" /><circle cx=".055" cy=".055" r=".022" fill="#efe6d4" />
        <path d="M-.055 .055L.055 -.055" stroke="#efe6d4" strokeWidth=".02" opacity=".8" />
      </g>
    );
  }
  if (k === 1) {
    return (
      <g transform={`translate(${x + 0.5} ${y + 0.5})`} fill="none" stroke="#efe6d4" strokeWidth=".03" strokeDasharray=".07 .05" strokeOpacity=".85">
        <path d="M-.2 0Q0 -.2 .2 0Q0 .2 -.2 0Z" /><circle r=".05" fill="#efe6d4" stroke="none" />
      </g>
    );
  }
  return null;
}

export function PatchShape({ def, cells, plain }: PatchProps): ReactElement {
  const latka = def === 'latka';
  const id = latka ? 'latka' : def.id;
  const d = useMemo(() => outlinePath(cells, 0, 0.17), [cells]);
  const inner = useMemo(() => outlinePath(cells, 0.1, 0.09), [cells]);
  const base = latka ? '#f3d27a' : FAB[def.hue];
  const fill = latka ? '#f3d27a' : `url(#${patternId(def.fabric, def.hue)})`;
  return (
    <g>
      <path d={d} fill={base} />
      <path d={d} fill={fill} />
      <path d={d} fill="none" stroke={darker(base, 0.55)} strokeWidth=".035" strokeLinejoin="round" />
      <path d={inner} fill="none" stroke={latka ? '#6b4a1a' : '#efe6d4'} strokeOpacity={latka ? 0.8 : 0.7} strokeWidth=".03" strokeDasharray=".11 .08" />
      {latka ? (
        <path d={`M${cells[0][0] + 0.3} ${cells[0][1] + 0.3}L${cells[0][0] + 0.7} ${cells[0][1] + 0.7}M${cells[0][0] + 0.7} ${cells[0][1] + 0.3}L${cells[0][0] + 0.3} ${cells[0][1] + 0.7}`}
          stroke="#6b4a1a" strokeWidth=".06" strokeLinecap="round" />
      ) : null}
      {!latka && !plain
        ? def.spiders > 0
          ? cells.slice(0, def.spiders).map(([x, y], i) => <use key={i} href="#sym-spider" x={x} y={y} />)
          : <Decoration id={id} cell={cells[cells.length - 1]} />
        : null}
    </g>
  );
}

/** A standalone patch picture (cards, preview): an <svg> exactly `cell` px per cell. */
export function PatchSvg({ def, rot = 0, flip = false, cell, plain, className }: { def: PieceDef; rot?: Rot; flip?: boolean; cell: number; plain?: boolean; className?: string }): ReactElement {
  const cells = useMemo(() => orderedCells(def.cells, rot, flip), [def, rot, flip]);
  const w = Math.max(...cells.map((c) => c[0])) + 1;
  const h = Math.max(...cells.map((c) => c[1])) + 1;
  return (
    <svg width={w * cell} height={h * cell} viewBox={`-.04 -.04 ${w + 0.08} ${h + 0.08}`} className={className} aria-hidden="true" focusable="false" style={{ overflow: 'visible' }}>
      <PatchShape def={def} cells={cells} plain={plain} />
    </svg>
  );
}
