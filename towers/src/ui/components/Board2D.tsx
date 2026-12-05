// The flat board (docs/PLAN.md 5.10): a DOM grid of 25 buttons. The fallback without WebGL, `?flat`, and the test tool.
// It implements BoardProps and BoardHandle like Board3D and knows no rules: the model says what to draw.
import { useEffect, useMemo, useRef, type ReactElement } from 'react';
import { fmt, UK, cellName } from '../../content/uk.ts';
import type { BoardHandle, BoardProps, CameraState, Mark, MarkKind } from '../../scene/api.ts';
import type { Cell, Seat } from '../../shared/types.ts';
import { WitchGlyph } from './Icons.tsx';

const SIZE = 5;

/** The cells in reading order for the viewer: the viewer's own row at the bottom (seat 1 sees the mountain turned round). */
export function cellOrder(viewer: Seat): Cell[] {
  const out: Cell[] = [];
  for (let r = 0; r < SIZE; r++) {
    const y = viewer === 0 ? SIZE - 1 - r : r;
    for (let k = 0; k < SIZE; k++) out.push((viewer === 0 ? k : SIZE - 1 - k) + SIZE * y);
  }
  return out;
}

function whatOf(p: BoardProps, cell: Cell, viewerSeat: Seat): string {
  const m = p.model;
  const parts: string[] = [];
  const lv = m.board[cell];
  parts.push(lv >= 4 ? UK.cellPumpkin : lv === 0 ? UK.cellGround : UK.cellFloors[lv - 1]);
  for (const s of [0, 1] as Seat[]) if (m.witches[s].includes(cell)) parts.push(s === viewerSeat ? UK.cellWitchMine : UK.cellWitchTheirs);
  if (m.web.includes(cell)) parts.push(UK.cellWeb);
  return fmt(UK.cellAria, { cell: cellName(cell), what: parts.join(', ') });
}

export function Board2D(p: BoardProps): ReactElement {
  const { model, camera, onTap, onHandle } = p;
  const root = useRef<HTMLDivElement>(null);
  const order = useMemo(() => cellOrder(model.viewer), [model.viewer]);
  const marks = useMemo(() => {
    const m = new Map<Cell, MarkKind>();
    for (const x of model.marks as Mark[]) m.set(x.cell, x.kind);
    return m;
  }, [model.marks]);
  const camRef = useRef<CameraMode0>({ mode: camera });
  camRef.current.mode = camera;

  useEffect(() => {
    const handle: BoardHandle = {
      kind: 'flat',
      resetView: () => {},
      cellPoint: (cell) => {
        const el = root.current?.querySelector<HTMLElement>(`[data-cell="${cell}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) return null;
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      },
      pick: (x, y) => {
        const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-cell]');
        return el ? { cell: Number(el.dataset.cell), exact: true } : null;
      },
      camera: (): CameraState => ({ azimuth: 0, polar: 0, distance: 1, mode: camRef.current.mode }),
      setCamera: () => {},
      stats: () => ({ kind: 'flat', frames: 0, drawCalls: 0, triangles: 0, lastFrameMs: 0, idle: true, shadows: false, pixelRatio: 1 }),
    };
    onHandle?.(handle);
    return () => onHandle?.(null);
    // the handle reads the DOM and a ref only: it is created once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ghostsAt = (cell: Cell) => model.ghosts.filter((g) => g.cell === cell);
  const witchAt = (cell: Cell): { seat: Seat; w: number } | null => {
    for (const s of [0, 1] as Seat[]) for (const w of [0, 1]) if (model.witches[s][w] === cell) return { seat: s, w };
    return null;
  };

  return (
    <div className="board2d" ref={root} data-testid="board" data-board-kind="flat" role="group" aria-label={UK.boardAria}>
      {order.map((cell) => {
        const lv = model.board[cell];
        const w = witchAt(cell);
        const kind = marks.get(cell);
        const gs = ghostsAt(cell);
        const ghostBuild = gs.find((g) => g.kind === 'build');
        const raze = gs.find((g) => g.kind === 'raze');
        const ghostWitch = gs.find((g) => g.kind === 'witch');
        const flown = !!w && !!model.winner && model.winner.seat === w.seat && model.winner.w === w.w;
        const floors = lv >= 4 ? 3 : lv;
        const shown = ghostBuild && ghostBuild.level <= 3 ? Math.max(floors, ghostBuild.level) : floors;
        return (
          <button key={cell} type="button" data-testid={`cell-${cell}`} data-cell={cell} aria-label={whatOf(p, cell, model.viewer)}
            className={'cell' + (kind ? ' m-' + kind : '')} onClick={() => onTap(cell, true)}>
            <span className="coord" aria-hidden="true">{cellName(cell)}</span>
            {shown > 0 ? (
              <span className="tower" aria-hidden="true">
                {Array.from({ length: shown }, (_, i) => {
                  const isGhost = ghostBuild !== undefined && ghostBuild.level <= 3 && i === ghostBuild.level - 1 && i >= floors;
                  const isRaze = raze !== undefined && i === raze.level - 1;
                  return <span key={i} className={`floor f${i + 1}${isGhost ? ' ghost' : ''}${isRaze ? ' raze' : ''}`} />;
                })}
              </span>
            ) : null}
            {lv > 0 && lv < 4 ? <span className="digit" aria-hidden="true">{lv}</span> : null}
            {lv >= 4 || (ghostBuild && ghostBuild.level === 4) ? <span className="pumpkin" aria-hidden="true" style={lv >= 4 ? undefined : { opacity: 0.5 }} /> : null}
            {model.web.includes(cell) || gs.some((g) => g.kind === 'web') ? <span className="web" aria-hidden="true" style={gs.some((g) => g.kind === 'web') ? { opacity: 0.35 } : undefined} /> : null}
            {w ? (
              <span className={`witch s${w.seat}${model.selected && model.selected.seat === w.seat && model.selected.w === w.w ? ' selected' : ''}${flown ? ' flown' : ''}`} aria-hidden="true">
                <WitchGlyph />
              </span>
            ) : null}
            {ghostWitch ? <span className={`witch ghost s${ghostWitch.seat}`} aria-hidden="true"><WitchGlyph /></span> : null}
            {kind ? <span className="mark" aria-hidden="true" /> : null}
          </button>
        );
      })}
    </div>
  );
}

interface CameraMode0 { mode: BoardProps['camera'] }
