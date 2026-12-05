// The night-map board renderer: one SVG with viewBox "-50 -50 800 800", a deep-blue sheet with a dotted silver grid,
// the castle watermark, pieces as silver rails and amber roads, exit signs in the margin. The same component draws the own board,
// the mini board, the enlarged opponent board, the reveal stage and the final boards. V5 and V6 build on this contract.
import { memo, useMemo, type PointerEvent as RPE, type ReactNode, type Ref } from 'react';
import { exitsOf2 } from '../../engine2/pieces';
import type { Dir, Rot } from '../../shared/types';
import type { Kind2, Layout2, Placed2 } from '../../shared/types2';
import { CastleMark, CastleWindows } from './castle';
import { ExitName, ExitSign } from './exits';
import { cellX, cellY, MID, VIEW_BOX, vec } from './geometry2';
import { Glyph2 } from './Glyph2';
import { filledCentreCells } from './litWindows';

export type Board2Variant = 'own' | 'mini' | 'full' | 'stage' | 'final';

export interface Board2Props {
  layout: Layout2;
  pieces: Placed2[];
  round: number;
  variant: Board2Variant;
  ghost?: { cell: number; kind: Kind2; rot: Rot; flip: boolean; legal: boolean } | null;
  /** Legal-cell dots. */
  dots?: ReadonlySet<number>;
  highlight?: { cells: number[]; tone: 'rail' | 'road' | 'gold' | 'castle' | 'water' } | null;
  /** Castle windows drawn glowing (default: the filled centre cells of the pieces). */
  litWindows?: number[];
  /** Route ends that count as errors (little buffer stops). */
  looseMarks?: { cell: number; dir: Dir }[];
  /** Slots drawn lit. */
  litExits?: number[];
  /** Cells whose pieces animate drawing in. */
  drawIn?: number[];
  onCell?(cell: number): void;
  /** `'c2-'` on the own board: the test ids are `c2-<cell>`. */
  testIdPrefix?: string;
  /** Overlay layers (VehicleLayer). */
  children?: ReactNode;
  // ---- additions (not in the plan's contract) ----
  testId?: string;
  /** Show every place name (default: only on `full`, `stage` and `final`). */
  names?: boolean;
  /** One exit whose name is shown (the tap of the own board). */
  labelSlot?: number | null;
  onExit?(slot: number): void;
  onCellDown?(cell: number, e: RPE): void;
  svgRef?: Ref<SVGSVGElement>;
  className?: string;
  /** Marks `data-play-area` for the drag hit test. */
  playArea?: boolean;
}

const pieceKey = (p: Placed2): string => `${p.cell}:${p.kind}:${p.rot}:${p.flip ? 1 : 0}:${p.round}`;
const CELLS = Array.from({ length: 49 }, (_, i) => i);

/** A faint wisp of fog where an exit of a piece points at the plain map edge (free, it costs nothing). */
function Wisp({ cell, dir }: { cell: number; dir: Dir }) {
  const [vx, vy] = vec(dir);
  const x = cellX(cell) + MID[dir][0], y = cellY(cell) + MID[dir][1];
  const px = -vy, py = vx;
  const q = (a: number, b: number): string => `${x + vx * a + px * b} ${y + vy * a + py * b}`;
  return (
    <g className="wisp-g" pointerEvents="none">
      <path d={`M${q(2, -14)}Q${q(10, -7)} ${q(16, 0)}T${q(28, 12)}`} className="wisp" />
      <path d={`M${q(2, 4)}Q${q(10, 10)} ${q(14, 16)}`} className="wisp" opacity={0.6} />
    </g>
  );
}

function Buffer({ cell, dir }: { cell: number; dir: Dir }) {
  const [vx, vy] = vec(dir);
  const x = cellX(cell) + MID[dir][0] - vx * 8, y = cellY(cell) + MID[dir][1] - vy * 8;
  const ang = (Math.atan2(vy, vx) * 180) / Math.PI + 90;
  return (
    <g transform={`translate(${x} ${y}) rotate(${ang})`} data-testid={`loose-${cell}-${dir}`}>
      <rect x={-10} y={-3} width={20} height={6} rx={2} className="buffer2" />
      <rect x={-8} y={2} width={3.4} height={8} className="buffer2" />
      <rect x={4.6} y={2} width={3.4} height={8} className="buffer2" />
    </g>
  );
}

function Board2Impl(p: Board2Props) {
  const { layout, pieces, round, variant } = p;
  const mini = variant === 'mini';
  const lit = useMemo(() => new Set(p.litWindows ?? filledCentreCells(pieces)), [p.litWindows, pieces]);
  const drawIn = useMemo(() => new Set(p.drawIn ?? []), [p.drawIn]);
  const litExits = useMemo(() => new Set(p.litExits ?? []), [p.litExits]);
  const occupied = useMemo(() => new Set(pieces.map((pc) => pc.cell)), [pieces]);
  const showNames = !mini && (p.names ?? (variant === 'full' || variant === 'stage' || variant === 'final'));
  const exitKey = useMemo(() => new Set(layout.exits.map((e) => `${e.cell}:${e.side}`)), [layout]);

  // piece exits that point off the board where no board exit sits: fog wisps
  const wisps = useMemo(() => {
    if (mini) return [];
    const out: { cell: number; dir: Dir }[] = [];
    for (const pc of pieces) {
      const seen = new Set<number>();
      for (const e of exitsOf2(pc.kind, pc.rot, pc.flip).flat()) {
        if (e.net === 'lake' || seen.has(e.dir)) continue;
        seen.add(e.dir);
        const x = (pc.cell % 7) + vec(e.dir)[0], y = Math.floor(pc.cell / 7) + vec(e.dir)[1];
        if (x >= 0 && y >= 0 && x <= 6 && y <= 6) continue;
        if (!exitKey.has(`${pc.cell}:${e.dir}`)) out.push({ cell: pc.cell, dir: e.dir });
      }
    }
    return out;
  }, [pieces, exitKey, mini]);

  const showLoose = !mini && (round >= 5 || variant === 'final' || variant === 'stage');
  const g = p.ghost;
  return (
    <svg
      ref={p.svgRef}
      className={`board2 board2-${variant}${p.className ? ` ${p.className}` : ''}`}
      viewBox={VIEW_BOX}
      data-testid={p.testId}
      data-play-area={p.playArea ? '' : undefined}
      role="img"
    >
      <defs>
        <radialGradient id="night-sheet-grad" cx="50%" cy="46%" r="75%">
          <stop offset="0%" stopColor="#2a3464" />
          <stop offset="70%" stopColor="#212a50" />
          <stop offset="100%" stopColor="#181e3a" />
        </radialGradient>
        <radialGradient id="night-glow-castle">
          <stop offset="0%" stopColor="#ffd98a" stopOpacity={0.75} />
          <stop offset="100%" stopColor="#ffd98a" stopOpacity={0} />
        </radialGradient>
        <radialGradient id="night-glow-lantern">
          <stop offset="0%" stopColor="#f2b65a" stopOpacity={0.8} />
          <stop offset="100%" stopColor="#f2b65a" stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect x={-4} y={-4} width={708} height={708} rx={mini ? 30 : 14} fill="none" stroke="var(--fog)" strokeWidth={12} opacity={0.1} />
      <rect x={0} y={0} width={700} height={700} rx={mini ? 26 : 10} className="sheet2" />
      <rect x={0} y={0} width={700} height={700} rx={mini ? 26 : 10} className="sheet2-glow" />
      {!mini && (
        <g className="grid2">
          {[1, 2, 3, 4, 5, 6].map((i) => <g key={i}><path d={`M${i * 100} 12 V688`} /><path d={`M12 ${i * 100} H688`} /></g>)}
        </g>
      )}
      {!mini && <CastleMark />}
      <g className="exits">
        {layout.exits.map((e) => <ExitSign key={e.slot} exit={e} mini={mini} lit={litExits.has(e.slot)} onTap={p.onExit} />)}
      </g>
      <g className="wisps">{wisps.map((w, i) => <Wisp key={i} cell={w.cell} dir={w.dir} />)}</g>
      <g className="pieces2">
        {pieces.map((pc) => {
          const draw = drawIn.has(pc.cell);
          return (
            <g key={pieceKey(pc)} transform={`translate(${cellX(pc.cell)} ${cellY(pc.cell)})`} data-piece={pc.cell} data-kind={pc.kind}>
              <Glyph2 kind={pc.kind} rot={pc.rot} flip={pc.flip} tone={pc.round === round ? 'cur' : 'old'} draw={draw} />
            </g>
          );
        })}
      </g>
      {!mini && <CastleWindows lit={lit} />}
      {mini && (
        <g pointerEvents="none">
          {[...lit].map((c) => <circle key={c} cx={cellX(c) + 50} cy={cellY(c) + 50} r={12} fill="var(--castle-glow)" opacity={0.95} />)}
        </g>
      )}
      {p.highlight && p.highlight.cells.length > 0 && (
        <g pointerEvents="none" className="highlight2" data-tone={p.highlight.tone}>
          {p.highlight.cells.map((c) => <rect key={c} x={cellX(c) + 5} y={cellY(c) + 5} width={90} height={90} rx={12} className={`hl ${p.highlight?.tone}`} />)}
        </g>
      )}
      {showLoose && p.looseMarks && p.looseMarks.length > 0 && (
        <g className="loose2" pointerEvents="none">{p.looseMarks.map((l, i) => <Buffer key={i} cell={l.cell} dir={l.dir} />)}</g>
      )}
      {p.dots && p.dots.size > 0 && !mini && (
        <g pointerEvents="none" className="dots2">
          {[...p.dots].map((c) => <circle key={c} cx={cellX(c) + 50} cy={cellY(c) + 50} r={7} className="dot" />)}
        </g>
      )}
      {g && (
        <g transform={`translate(${cellX(g.cell)} ${cellY(g.cell)})`} pointerEvents="none" data-testid="ghost2" data-legal={g.legal ? '1' : '0'}>
          <g className={`ghost ${g.legal ? 'ok' : 'bad'}`} key={`${g.cell}${g.rot}${g.flip}${g.legal}`}>
            <rect x={5} y={5} width={90} height={90} rx={10} className="ghost-plate" />
            <Glyph2 kind={g.kind} rot={g.rot} flip={g.flip} tone={g.legal ? 'ghost' : 'bad'} />
          </g>
        </g>
      )}
      {p.onCell && (
        <g className="hits">
          {CELLS.map((c) => (
            <rect
              key={c} x={cellX(c)} y={cellY(c)} width={100} height={100} fill="transparent"
              data-testid={p.testIdPrefix ? `${p.testIdPrefix}${c}` : undefined}
              data-occupied={occupied.has(c) ? '1' : undefined}
              onClick={() => p.onCell?.(c)}
              onPointerDown={p.onCellDown ? (e) => p.onCellDown?.(c, e) : undefined}
            />
          ))}
        </g>
      )}
      {p.children}
      {!mini && (showNames || p.labelSlot != null) && (
        <g className="exit-names">
          {layout.exits.filter((e) => showNames || e.slot === p.labelSlot).map((e) => <ExitName key={e.slot} exit={e} />)}
        </g>
      )}
    </svg>
  );
}

export const Board2 = memo(Board2Impl);
