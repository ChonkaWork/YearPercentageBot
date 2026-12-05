// Continuous vehicle path from route steps (PLAN-V2 6.1 "Path geometry"). Pure; board units, cell = 100.
import type { PathSeg, TrainPath } from '../engine/path';
import type { Dir } from '../shared/types';
import type { Layout2, Net, Placed2 } from '../shared/types2';
import type { EdgeStep2 } from './routes';

export interface VehiclePath {
  path: TrainPath;                                  // v1 type from engine/path.ts; one continuous path
  switches: { at: number; cell: number; from: Net; to: Net }[];   // distances where the vehicle changes (always at a station stop)
  startNet: Net;
  cellAt: { at: number; cell: number }[];           // distance at which each cell of the route is entered
}

const MID: [number, number][] = [[50, 0], [100, 50], [50, 100], [0, 50]];
const NORMAL: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const CORNER: Record<string, [number, number]> = { '0,1': [100, 0], '1,2': [100, 100], '2,3': [0, 100], '0,3': [0, 0] };
const ARC_LEN = 25 * Math.PI;
export const OUTSIDE = 45;

/** One traversal inside a cell between two sides, or between a side and the centre. */
function seg(cell: number, a: Dir | 'c', b: Dir | 'c'): PathSeg {
  const ox = (cell % 7) * 100, oy = Math.floor(cell / 7) * 100;
  const pt = (s: Dir | 'c'): [number, number] => (s === 'c' ? [50, 50] : MID[s]);
  const [x0, y0] = pt(a), [x1, y1] = pt(b);
  if (a === 'c' || b === 'c' || (a + 2) % 4 === b) {
    return { kind: 'line', x0: ox + x0, y0: oy + y0, x1: ox + x1, y1: oy + y1, len: a === 'c' || b === 'c' ? 50 : 100, cell };
  }
  const [cx, cy] = CORNER[[a, b].sort((p, q) => p - q).join(',')];
  const cross = (x0 - cx) * (y1 - cy) - (y0 - cy) * (x1 - cx);
  return { kind: 'arc', x0: ox + x0, y0: oy + y0, x1: ox + x1, y1: oy + y1, cx: ox + cx, cy: oy + cy, cw: cross > 0, len: ARC_LEN, cell };
}

function outside(cell: number, side: Dir, inward: boolean): PathSeg {
  const ox = (cell % 7) * 100, oy = Math.floor(cell / 7) * 100;
  const mx = ox + MID[side][0], my = oy + MID[side][1];
  const ox2 = mx + NORMAL[side][0] * OUTSIDE, oy2 = my + NORMAL[side][1] * OUTSIDE;
  return inward
    ? { kind: 'line', x0: ox2, y0: oy2, x1: mx, y1: my, len: OUTSIDE, cell }
    : { kind: 'line', x0: mx, y0: my, x1: ox2, y1: oy2, len: OUTSIDE, cell };
}

export function buildPath2(_layout: Layout2, _pieces: Placed2[], steps: EdgeStep2[]): VehiclePath {
  const segs: PathSeg[] = [];
  const stops: { at: number; cell: number }[] = [];
  const switches: VehiclePath['switches'] = [];
  const cellAt: VehiclePath['cellAt'] = [];
  let dist = 0;
  const push = (s: PathSeg): void => { segs.push(s); dist += s.len; };
  for (const st of steps) {
    if (st.edge === 'in' && st.enter !== null) {
      push(outside(st.cell, st.enter, true));
      stops.push({ at: 0, cell: st.cell });
    }
    cellAt.push({ at: dist, cell: st.cell });
    let stopAt: number | null = null;
    if (st.enter !== null && st.exit !== null) {
      const s = seg(st.cell, st.enter, st.exit);
      if (st.station) stopAt = dist + s.len / 2;
      push(s);
    } else if (st.enter !== null) {
      push(seg(st.cell, st.enter, 'c'));
      if (st.station) stopAt = dist;
    } else if (st.exit !== null) {
      if (st.station) stopAt = dist;
      push(seg(st.cell, 'c', st.exit));
    } else if (st.station) stopAt = dist;
    if (stopAt !== null) {
      stops.push({ at: stopAt, cell: st.cell });
      if (st.netIn !== null && st.netOut !== null && st.netIn !== st.netOut) {
        switches.push({ at: stopAt, cell: st.cell, from: st.netIn as Net, to: st.netOut as Net });
      }
    }
    if (st.edge === 'out' && st.exit !== null) {
      push(outside(st.cell, st.exit, false));
      stops.push({ at: dist, cell: st.cell });
    }
  }
  const first = steps[0];
  return { path: { segs, length: dist, stops }, switches, startNet: first ? ((first.netIn ?? first.netOut ?? 'rail') as Net) : 'rail', cellAt };
}
