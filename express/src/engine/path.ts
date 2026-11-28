import { GRID } from '../shared/constants';
import type { BoardState, Dir, MapDef } from '../shared/types';
import { mapIndex, pieceGrid } from './board';
import type { RouteStep } from './routes';
import { isTunnel } from './pieces';

export interface PathSeg {
  kind: 'line' | 'arc' | 'jump' | 'hidden-line' | 'hidden-arc';
  x0: number; y0: number; x1: number; y1: number;
  cx?: number; cy?: number; cw?: boolean;
  len: number;
  cell: number;
}
export interface TrainPath { segs: PathSeg[]; length: number; stops: { at: number; cell: number }[] }

const MID: [number, number][] = [[50, 0], [100, 50], [50, 100], [0, 50]];
const CORNER: Record<string, [number, number]> = { '0,1': [100, 0], '1,2': [100, 100], '2,3': [0, 100], '0,3': [0, 0] };
const ARC_LEN = 25 * Math.PI;

function seg(
  hidden: boolean, cell: number, a: Dir | 'c', b: Dir | 'c',
): PathSeg {
  const ox = (cell % GRID) * 100, oy = Math.floor(cell / GRID) * 100;
  const pt = (s: Dir | 'c'): [number, number] => (s === 'c' ? [50, 50] : MID[s]);
  const [x0, y0] = pt(a), [x1, y1] = pt(b);
  if (a === 'c' || b === 'c' || (a + 2) % 4 === b) {
    return { kind: hidden ? 'hidden-line' : 'line', x0: ox + x0, y0: oy + y0, x1: ox + x1, y1: oy + y1,
      len: a === 'c' || b === 'c' ? 50 : 100, cell };
  }
  const key = [a, b].sort((p, q) => p - q).join(',');
  const [cx, cy] = CORNER[key];
  const cross = (x0 - cx) * (y1 - cy) - (y0 - cy) * (x1 - cx);
  return { kind: hidden ? 'hidden-arc' : 'arc', x0: ox + x0, y0: oy + y0, x1: ox + x1, y1: oy + y1,
    cx: ox + cx, cy: oy + cy, cw: cross > 0, len: ARC_LEN, cell };
}

export function buildPath(map: MapDef, board: BoardState, steps: RouteStep[]): TrainPath {
  const mi = mapIndex(map);
  const grid = pieceGrid(board);
  const segs: PathSeg[] = [];
  const stops: { at: number; cell: number }[] = [];
  let dist = 0;
  const push = (s: PathSeg): void => { segs.push(s); dist += s.len; };
  steps.forEach((st, i) => {
    const piece = grid[st.cell];
    const isStation = !!mi.station[st.cell] || mi.depot === st.cell;
    const hidden = !!piece && isTunnel(piece.kind);
    const halt = !!piece && piece.kind === 'halt';
    if (isStation || (!piece)) {
      if (st.enter !== null) push(seg(false, st.cell, st.enter, 'c'));
      if (isStation) stops.push({ at: dist, cell: st.cell });
      if (st.exit !== null) push(seg(false, st.cell, 'c', st.exit));
    } else if (st.enter !== null && st.exit !== null) {
      const s = seg(hidden, st.cell, st.enter, st.exit);
      if (halt) stops.push({ at: dist + s.len / 2, cell: st.cell });
      push(s);
    } else if (st.enter !== null) {
      push(seg(hidden, st.cell, st.enter, 'c'));
      if (halt) stops.push({ at: dist, cell: st.cell });
    } else if (st.exit !== null) {
      if (halt) stops.push({ at: dist, cell: st.cell });
      push(seg(hidden, st.cell, 'c', st.exit));
    } else if (halt) stops.push({ at: dist, cell: st.cell });
    if (st.floo && i + 1 < steps.length) {
      const nx = steps[i + 1].cell;
      segs.push({
        kind: 'jump', x0: (st.cell % GRID) * 100 + 50, y0: Math.floor(st.cell / GRID) * 100 + 50,
        x1: (nx % GRID) * 100 + 50, y1: Math.floor(nx / GRID) * 100 + 50, len: 0, cell: st.cell,
      });
    }
  });
  return { segs, length: dist, stops };
}

export function pointAt(path: TrainPath, dist: number): { x: number; y: number; angle: number; hidden: boolean } {
  const segs = path.segs;
  if (segs.length === 0) return { x: 0, y: 0, angle: 0, hidden: false };
  const d = Math.max(0, Math.min(path.length, Number.isFinite(dist) ? dist : 0));
  let acc = 0;
  let pick = -1;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (s.len > 0 && d <= acc + s.len) { pick = i; break; }
    acc += s.len;
  }
  if (pick < 0) {
    pick = segs.length - 1;
    while (pick > 0 && segs[pick].len === 0) pick--;
    acc = path.length - segs[pick].len;
  }
  const s = segs[pick];
  if (s.kind === 'jump') {
    return { x: s.x1, y: s.y1, angle: lastAngle(segs, pick), hidden: true };
  }
  const t = s.len === 0 ? 0 : Math.max(0, Math.min(1, (d - acc) / s.len));
  const hidden = s.kind === 'hidden-line' || s.kind === 'hidden-arc';
  if (s.kind === 'line' || s.kind === 'hidden-line') {
    return { x: s.x0 + (s.x1 - s.x0) * t, y: s.y0 + (s.y1 - s.y0) * t,
      angle: Math.atan2(s.y1 - s.y0, s.x1 - s.x0), hidden };
  }
  const cx = s.cx as number, cy = s.cy as number;
  const th0 = Math.atan2(s.y0 - cy, s.x0 - cx);
  const sweep = (s.cw ? 1 : -1) * (Math.PI / 2) * t;
  const th = th0 + sweep;
  return { x: cx + 50 * Math.cos(th), y: cy + 50 * Math.sin(th), angle: th + (s.cw ? Math.PI / 2 : -Math.PI / 2), hidden };
}

function lastAngle(segs: PathSeg[], i: number): number {
  for (let j = i - 1; j >= 0; j--) {
    const s = segs[j];
    if (s.kind === 'line' || s.kind === 'hidden-line') return Math.atan2(s.y1 - s.y0, s.x1 - s.x0);
    if (s.kind === 'arc' || s.kind === 'hidden-arc') {
      const th = Math.atan2(s.y1 - (s.cy as number), s.x1 - (s.cx as number));
      return th + (s.cw ? Math.PI / 2 : -Math.PI / 2);
    }
  }
  return 0;
}
