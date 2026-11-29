// An 8x8 quilt: empty cloth, sewn patches, and (on my own quilt while placing) the floating patch with its touch handling (docs/PLAN.md 4).
import { memo, useEffect, useMemo, useRef, type PointerEvent, type ReactElement } from 'react';
import { pieceOf, RULES } from '../../content/pieces';
import { endDrag, setPlacing, tapCell } from '../../game/actions';
import { outlinePath } from '../../game/outline';
import { clashCells, dragTo, latkaDrag, orderedCells, TAP_MAX_MOVE, TAP_MAX_MS, type Placing } from '../../game/placing';
import { LATKA_CELLS } from '../../engine/geometry';
import type { Cell, Placed } from '../../shared/types';
import { reducedMotion } from '../../platform';
import { useApp } from '../../state/store';
import { PatchShape } from './Patch';

const G = RULES.grid;

export interface QuiltProps {
  rows: readonly number[];
  placed: readonly Placed[];
  cell: number;                       // px per cell
  testId?: string;
  interactive?: boolean;              // my own quilt in the game: takes the pointer for placing
  placing?: Placing | null;
  sewn?: Placed | null;               // optimistic patch
  bites?: readonly Cell[];            // cells the moth has eaten (reveal)
  className?: string;
  label?: string;
}

const Cloth = memo(function Cloth(): ReactElement {
  const grid = useMemo(() => {
    let g = '';
    for (let i = 1; i < G; i++) g += `M${i} 0V${G}M0 ${i}H${G}`;
    return g;
  }, []);
  const cross = useMemo(() => {
    let g = '';
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) g += `M${x + 0.38} ${y + 0.38}l.24 .24M${x + 0.62} ${y + 0.38}l-.24 .24`;
    return g;
  }, []);
  return (
    <g>
      <rect width={G} height={G} fill="var(--cloth)" />
      <path d={cross} stroke="var(--cloth-line)" strokeWidth=".035" strokeLinecap="round" opacity=".75" />
      <path d={grid} stroke="var(--cloth-line)" strokeWidth=".03" />
    </g>
  );
});

function PlacedPatch({ p }: { p: Placed }): ReactElement {
  const def = p.piece === 'latka' ? 'latka' : pieceOf(p.piece);
  const cells = useMemo(() => (def === 'latka' ? [...LATKA_CELLS] : orderedCells(def.cells, p.rot, p.flip)), [def, p.rot, p.flip]);
  return <g className="placed" transform={`translate(${p.x} ${p.y})`}><PatchShape def={def} cells={cells} /></g>;
}

/** A ragged bite for the moth (reveal); deterministic from the cell. */
function Bite({ cell }: { cell: Cell }): ReactElement {
  const [x, y] = cell;
  const j = (n: number): number => ((Math.sin((x * 7 + y * 13 + n) * 12.9898) * 43758.5453) % 1 + 1) % 1;
  const pts: string[] = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = (i % 2 ? 0.2 : 0.4) + j(i) * 0.1;
    pts.push(`${(x + 0.5 + Math.cos(a) * r).toFixed(3)},${(y + 0.5 + Math.sin(a) * r).toFixed(3)}`);
  }
  return <polygon className="bite" points={pts.join(' ')} fill="#07050b" stroke="#2a1f3a" strokeWidth=".03" />;
}

function Ghost({ placing, rows }: { placing: Placing; rows: readonly number[] }): ReactElement | null {
  if (placing.kind === 'latka') {
    if (placing.x === null || placing.y === null) return null;
    const bad = ((rows[placing.y] >> placing.x) & 1) === 1;
    return (
      <g className={'ghost' + (bad ? ' bad' : ' ok')} style={{ transform: `translate(${placing.x}px, ${placing.y}px)` }} data-testid="ghost">
        <g className="ghost-body" opacity={bad ? 0.6 : 1}><PatchShape def="latka" cells={LATKA_CELLS} /></g>
        <rect x=".04" y=".04" width=".92" height=".92" rx=".14" fill="none" strokeWidth=".06" className="ghost-outline" />
        {bad ? <path d="M.1 .9L.9 .1" stroke="var(--bad)" strokeWidth=".1" /> : null}
      </g>
    );
  }
  const def = pieceOf(placing.piece);
  const { o, x, y } = placing.spot;
  const cells = orderedCells(def.cells, o.rot, o.flip);
  const clash = placing.legal ? [] : clashCells(rows, o, x, y);
  const outline = outlinePath(o.cells, -0.02, 0.2);
  return (
    <g className={'ghost' + (placing.legal ? ' ok' : ' bad')} style={{ transform: `translate(${x}px, ${y}px)` }} data-testid="ghost" data-legal={placing.legal ? '1' : '0'}>
      <g key={`${o.rot}-${o.flip}`} className="ghost-body turn" style={{ transformOrigin: `${o.w / 2}px ${o.h / 2}px` }} opacity={placing.legal ? 1 : 0.55} filter={placing.legal ? 'url(#lift)' : undefined}>
        <PatchShape def={def} cells={cells} />
      </g>
      {clash.map(([cx, cy]) => <rect key={`${cx}-${cy}`} x={cx} y={cy} width="1" height="1" fill="url(#hatch)" className="clash" />)}
      <path d={outline} fill="none" strokeWidth=".07" className="ghost-outline" />
    </g>
  );
}

export function Quilt({ rows, placed, cell, testId, interactive, placing, sewn, bites, className, label }: QuiltProps): ReactElement {
  const quiltShake = useApp((s) => s.quiltShake);
  const svgRef = useRef<SVGSVGElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!interactive || quiltShake === 0 || reducedMotion()) return;
    boxRef.current?.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 300 });
  }, [quiltShake, interactive]);
  const drag = useRef<{ id: number; px: number; py: number; t: number; moved: boolean; start: Placing } | null>(null);
  const live = interactive && placing ? placing : null;

  const cellAt = (e: PointerEvent): { cx: number; cy: number } => {
    const r = svgRef.current!.getBoundingClientRect();
    const k = r.width / G;
    return { cx: Math.max(0, Math.min(G - 1, Math.floor((e.clientX - r.left) / k))), cy: Math.max(0, Math.min(G - 1, Math.floor((e.clientY - r.top) / k))) };
  };

  const down = (e: PointerEvent): void => {
    if (!live) return;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    drag.current = { id: e.pointerId, px: e.clientX, py: e.clientY, t: performance.now(), moved: false, start: live };
  };
  const move = (e: PointerEvent): void => {
    const d = drag.current;
    const cur = useApp.getState().placing;
    if (!d || d.id !== e.pointerId || !cur) return;
    const dx = e.clientX - d.px, dy = e.clientY - d.py;
    if (!d.moved && Math.hypot(dx, dy) < TAP_MAX_MOVE) return;
    d.moved = true;
    const k = svgRef.current!.getBoundingClientRect().width / G;
    const cx = Math.round(dx / k), cy = Math.round(dy / k);
    const rows0 = rows;
    if (d.start.kind === 'piece' && cur.kind === 'piece') setPlacing(dragTo(rows0, cur, d.start.spot, cx, cy));
    else if (d.start.kind === 'latka' && cur.kind === 'latka' && d.start.x !== null && d.start.y !== null) setPlacing(latkaDrag(cur, { x: d.start.x, y: d.start.y }, cx, cy));
  };
  const up = (e: PointerEvent): void => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    const cur = useApp.getState().placing;
    if (!cur) return;
    if (!d.moved) {
      if (performance.now() - d.t < TAP_MAX_MS) { const { cx, cy } = cellAt(e); tapCell(cx, cy); }
      return;
    }
    endDrag(cur);
  };
  const cancel = (e: PointerEvent): void => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved) { const cur = useApp.getState().placing; if (cur) endDrag(cur); }
    void e;
  };

  const empties = useMemo(() => {
    if (placing?.kind !== 'latka') return [];
    const out: Cell[] = [];
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) if (((rows[y] >> x) & 1) === 0) out.push([x, y]);
    return out;
  }, [placing?.kind, rows]);

  const size = G * cell;
  return (
    <div ref={boxRef} className={'quilt' + (className ? ' ' + className : '') + (live ? ' placing' : '')} data-testid={testId} data-play-area={interactive ? '' : undefined}>
      <svg ref={svgRef} width={size} height={size} viewBox={`0 0 ${G} ${G}`} role="img" aria-label={label} focusable="false"
        onPointerDown={interactive ? down : undefined} onPointerMove={interactive ? move : undefined} onPointerUp={interactive ? up : undefined} onPointerCancel={interactive ? cancel : undefined}>
        <Cloth />
        {empties.length > 0 ? <g className="glow">{empties.map(([x, y]) => <rect key={`${x}-${y}`} x={x + 0.06} y={y + 0.06} width=".88" height=".88" rx=".12" />)}</g> : null}
        {placed.map((p) => <PlacedPatch key={p.seq + p.piece + p.x + '-' + p.y} p={p} />)}
        {sewn ? <PlacedPatch p={sewn} /> : null}
        {bites?.map((c) => <Bite key={c.join('-')} cell={c} />)}
        {live ? <Ghost placing={live} rows={rows} /> : null}
        {interactive ? Array.from({ length: G * G }, (_, i) => <rect key={i} data-testid={`cell-${i % G}-${Math.floor(i / G)}`} x={i % G} y={Math.floor(i / G)} width="1" height="1" fill="transparent" />) : null}
      </svg>
    </div>
  );
}

/** The 8x8 picture of a quilt at 4.5 px per cell: only filled cells, in the colour of their patch. */
export function MiniQuilt({ placed, cell = 4.5 }: { placed: readonly Placed[]; cell?: number }): ReactElement {
  const rects = useMemo(() => placed.flatMap((p) => {
    const def = p.piece === 'latka' ? null : pieceOf(p.piece);
    const cells = def ? orderedCells(def.cells, p.rot, p.flip) : [...LATKA_CELLS];
    const color = def ? `var(--fab-${def.hue})` : 'var(--moon)';
    return cells.map(([cx, cy]) => <rect key={`${p.x + cx}-${p.y + cy}`} x={p.x + cx} y={p.y + cy} width="1" height="1" fill={color} />);
  }), [placed]);
  const s = G * cell;
  return (
    <svg width={s} height={s} viewBox={`0 0 ${G} ${G}`} aria-hidden="true" focusable="false" className="mini-quilt" shapeRendering="crispEdges">
      <rect width={G} height={G} fill="var(--cloth)" />
      {rects}
    </svg>
  );
}
