// The land board: one SVG, a window that follows the land, glowing spots, the ghost, fog at the 6x6 limit.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { DX, DY, gridOf, idx } from '../../engine/land';
import { tileOf } from '../../content/tiles';
import type { PlacedTile, Placement, TileDef, TileId } from '../../shared/types';
import { CellView, TileSvg, tileRect } from './Cell';
import { sym } from './sprites';
import { otherDir } from './placing';
import { cellKey, inRange, type Range, type Win } from './window';
import type { Edge } from '../reveal/revealFrame';

export const reducedMotion = (): boolean => {
  try { return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

/** Eases the window towards its target (250 ms); instant under reduced motion and on the first render. */
function useAnimatedWin(target: Win, ms = 250): Win {
  const [cur, setCur] = useState<Win>(target);
  const ref = useRef<Win>(target);
  useEffect(() => {
    const from = ref.current;
    if (from.x === target.x && from.y === target.y && from.side === target.side) return;
    if (reducedMotion()) { ref.current = target; setCur(target); return; }
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number): void => {
      const k = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      const w = { x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e, side: from.side + (target.side - from.side) * e };
      ref.current = w; setCur(w);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target.x, target.y, target.side]);   // eslint-disable-line react-hooks/exhaustive-deps
  return cur;
}

export interface Ghost { tile: TileDef; p: Placement; anchor: { x: number; y: number } }

export interface BoardProps {
  placed: readonly PlacedTile[];
  win: Win;
  allowed?: Range | null;                  // null/undefined: no fog
  glow?: ReadonlySet<string>;
  ghost?: Ghost | null;
  gain?: number | null;
  onCell?(x: number, y: number): void;
  onGhost?(): void;
  settle?: TileId | null;
  shake?: { x: number; y: number; n: number } | null;
  lit?: ReadonlySet<string> | null;        // reveal: only these cells stay bright
  outline?: { edges: Edge[]; color: string } | null;
  hutGlow?: boolean;
  landGlow?: string | null;
  label?: string;
  testId?: string;
  className?: string;
  gainText?: (n: number) => string;
}

const range = (a: number, b: number): number[] => { const o: number[] = []; for (let i = a; i <= b; i++) o.push(i); return o; };

function GhostShape({ g }: { g: Ghost }): ReactElement {
  const { p, anchor, tile } = g;
  const od = otherDir(p, anchor);
  const angle = useRef(od * 90);
  const last = useRef(od);
  if (last.current !== od) {
    let delta = ((od * 90 - (angle.current % 360)) + 540) % 360 - 180;
    if (delta === -180) delta = 180;
    angle.current += delta;
    last.current = od;
  }
  const aHere = p.x === anchor.x && p.y === anchor.y;
  const own = aHere ? tile.a : tile.b, other = aHere ? tile.b : tile.a;
  const ownHalf = aHere ? 0 : 1, otherHalf = aHere ? 1 : 0;
  const ax = anchor.x * 100 + 50, cy = anchor.y * 100 + 50;      // rotate around the anchor cell's centre
  const deg = angle.current;
  return (
    <g className="ghost-rot" data-testid="ghost" data-dir={od} data-cells={`${p.x},${p.y},${p.dir}`} style={{ transform: `rotate(${deg}deg)`, transformOrigin: `${ax}px ${cy}px` }} opacity={0.88}>
      <CellView tileId={tile.id} half={ownHalf} terrain={own.t} wisps={own.w} x={anchor.x} y={anchor.y} counter={deg} />
      <CellView tileId={tile.id} half={otherHalf} terrain={other.t} wisps={other.w} x={anchor.x + 1} y={anchor.y} counter={deg} />
      <rect x={anchor.x * 100 + 2} y={anchor.y * 100 + 2} width="196" height="96" rx="10" fill="none" stroke="#e3ef6b" strokeWidth="4.5" className="ghost-outline" />
    </g>
  );
}

export function Board(p: BoardProps): ReactElement {
  const uid = `b${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const cur = useAnimatedWin(p.win);
  const grid = useMemo(() => gridOf(p.placed, tileOf), [p.placed]);
  const x0 = Math.floor(Math.min(cur.x, p.win.x)), y0 = Math.floor(Math.min(cur.y, p.win.y));
  const x1 = Math.ceil(Math.max(cur.x + cur.side, p.win.x + p.win.side)) - 1;
  const y1 = Math.ceil(Math.max(cur.y + cur.side, p.win.y + p.win.side)) - 1;
  const xs = range(x0, x1), ys = range(y0, y1);
  const viewBox = `${cur.x * 100} ${cur.y * 100} ${cur.side * 100} ${cur.side * 100}`;
  const filled = (x: number, y: number): boolean => x >= -6 && x <= 6 && y >= -6 && y <= 6 && grid.t[idx(x, y)] !== 0;
  const inTarget = (x: number, y: number): boolean => x >= p.win.x && x < p.win.x + p.win.side && y >= p.win.y && y < p.win.y + p.win.side;

  const ghostRects = p.ghost ? tileRect(p.ghost.p) : null;
  // the hint chip: HTML over the board, positioned in percent of the target window
  let chip: { left: number; top: number; below: boolean } | null = null;
  if (p.ghost && ghostRects && p.gain !== null && p.gain !== undefined) {
    const side = p.win.side;
    const cxp = ((ghostRects.x + ghostRects.w / 2 - p.win.x) / side) * 100;
    const topCell = ghostRects.y - p.win.y;
    const below = topCell < 1.3;
    const top = below ? ((ghostRects.y + ghostRects.h - p.win.y) / side) * 100 : (topCell / side) * 100;
    chip = { left: Math.min(80, Math.max(20, cxp)), top, below };
  }

  const bbox = grid;
  return (
    <div className={`board ${p.className ?? ''}`} data-testid={p.testId ?? 'board'} data-play-area="">
      <svg viewBox={viewBox} role="img" aria-label={p.label} className="board-svg" preserveAspectRatio="xMidYMid meet">
        <rect x={cur.x * 100 - 50} y={cur.y * 100 - 50} width={cur.side * 100 + 100} height={cur.side * 100 + 100} fill="url(#sw-night)" />
        {/* empty cells and fog */}
        {ys.flatMap((y) => xs.map((x) => {
          if (filled(x, y)) return null;
          const fog = (p.allowed && !inRange(p.allowed, x, y)) || x < -6 || x > 6 || y < -6 || y > 6;
          const glowing = p.glow?.has(cellKey(x, y));
          return (
            <g key={`${x},${y}`} transform={`translate(${x * 100} ${y * 100})`}>
              {fog
                ? <><rect width="100" height="100" fill="#0b100f" opacity=".8" /><ellipse cx="30" cy="34" rx="48" ry="26" fill="url(#sw-fog)" /><ellipse cx="72" cy="66" rx="50" ry="28" fill="url(#sw-fog)" /><ellipse cx="50" cy="50" rx="40" ry="16" fill="url(#sw-fog)" /></>
                : <rect x="2" y="2" width="96" height="96" rx="8" fill="#58422f" fillOpacity={glowing ? 0.24 : 0.16} stroke="#7a5d42" strokeOpacity=".4" strokeWidth="1.5" />}
              {glowing ? <rect x="5" y="5" width="90" height="90" rx="10" className="glowcell" fill="#e3ef6b" stroke="#e3ef6b" strokeWidth="3" /> : null}
            </g>
          );
        }))}
        {/* the hut */}
        <g data-testid="hut" transform="translate(0 0)">
          <rect x="2" y="2" width="96" height="96" rx="12" fill="#2a211a" stroke="#0b100f" strokeWidth="2.5" />
          <g className={p.hutGlow ? 'hut hut-glow' : 'hut'}><use href={sym('hut')} x="0" y="0" width="100" height="100" /></g>
        </g>
        {/* placed tiles */}
        {p.placed.map((pt) => {
          const t = tileOf(pt.tile);
          return <TileSvg key={pt.tile} tile={t} p={pt} clipId={`${uid}-${pt.tile}`} settle={p.settle === pt.tile} pulse={!!p.lit && cellsLit(p.lit, pt)} />;
        })}
        {/* the reveal: everything that is not lit is dimmed */}
        {p.lit ? ys.flatMap((y) => xs.map((x) => {
          if (!filled(x, y) || p.lit?.has(cellKey(x, y))) return null;
          return <rect key={`d${x},${y}`} x={x * 100} y={y * 100} width="100" height="100" fill="#0b100f" opacity=".66" className="dim" />;
        })) : null}
        {p.landGlow ? (
          <rect className="landglow" x={bbox.minX * 100 + 3} y={bbox.minY * 100 + 3} width={(bbox.maxX - bbox.minX + 1) * 100 - 6} height={(bbox.maxY - bbox.minY + 1) * 100 - 6} rx="14" fill="none" stroke={p.landGlow} strokeWidth="7" />
        ) : null}
        {p.outline ? (
          <g className="outline" fill="none" stroke={p.outline.color} strokeLinecap="round" strokeWidth="9">
            <path d={p.outline.edges.map(([a, b, c, d]) => `M${a * 100} ${b * 100}L${c * 100} ${d * 100}`).join('')} strokeOpacity=".28" strokeWidth="16" />
            <path d={p.outline.edges.map(([a, b, c, d]) => `M${a * 100} ${b * 100}L${c * 100} ${d * 100}`).join('')} />
          </g>
        ) : null}
        {/* the ghost */}
        {p.ghost ? <GhostShape key={cellKey(p.ghost.anchor.x, p.ghost.anchor.y)} g={p.ghost} /> : null}
        {p.shake ? <rect key={p.shake.n} x={p.shake.x * 100 + 4} y={p.shake.y * 100 + 4} width="92" height="92" rx="10" fill="#e0705a" className="shakecell" /> : null}
        {/* touch targets */}
        {p.onCell ? ys.flatMap((y) => xs.map((x) => {
          if (!inTarget(x, y)) return null;
          const onGhost = p.ghost && (cellKey(x, y) === cellKey(p.ghost.p.x, p.ghost.p.y) || cellKey(x, y) === cellKey(p.ghost.p.x + DX[p.ghost.p.dir], p.ghost.p.y + DY[p.ghost.p.dir]));
          return (
            <rect key={`h${x},${y}`} data-testid={`cell-${x}-${y}`} data-glow={p.glow?.has(cellKey(x, y)) ? '1' : '0'} data-filled={filled(x, y) ? '1' : '0'}
              x={x * 100} y={y * 100} width="100" height="100" fill="transparent" style={{ cursor: 'pointer' }}
              onClick={() => (onGhost && p.onGhost ? p.onGhost() : p.onCell?.(x, y))} />
          );
        })) : null}
      </svg>
      {chip ? (
        <div className={`gain-chip${chip.below ? ' below' : ''}`} style={{ left: `${chip.left}%`, top: `${chip.top}%` }} data-testid="gain-chip">{p.gainText && p.gain !== null && p.gain !== undefined ? p.gainText(p.gain) : ''}</div>
      ) : null}
    </div>
  );
}

function cellsLit(lit: ReadonlySet<string>, pt: PlacedTile): boolean {
  return lit.has(cellKey(pt.x, pt.y)) || lit.has(cellKey(pt.x + DX[pt.dir], pt.y + DY[pt.dir]));
}

