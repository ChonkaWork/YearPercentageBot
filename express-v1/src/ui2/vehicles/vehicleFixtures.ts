// Small local fixtures of `VehiclePath` objects (PLAN-V2 8.4) so the vehicle run, its tests and the gallery work before V1's
// `buildPath2` lands. Same geometry rules as PLAN-V2 6.1: cell 100 units, lines between opposite edge midpoints, quarter-circle
// arcs of radius 50 between adjacent ones, a stop at the middle of a station segment, 45-unit lead-ins outside the board.
import type { PathSeg } from '../../engine/path';
import type { VehiclePath } from '../../engine2';
import type { Dir } from '../../shared/types';
import type { Net } from '../../shared/types2';
import { MID } from '../../ui/board/geometry';

const CORNER: Record<string, [number, number]> = { '0,1': [100, 0], '1,2': [100, 100], '2,3': [0, 100], '0,3': [0, 0] };
const ARC = 25 * Math.PI;
const OUT: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export interface FixtureStep {
  cell: number;
  enter: Dir | null;
  exit: Dir | null;
  /** The net the vehicle runs on in this cell (for a station: the net it arrives on). */
  net: Net;
  /** Net after a station stop here, when the vehicle changes. */
  to?: Net;
  /** A stop at the middle of this segment. */
  station?: boolean;
  /** The step starts at a board exit: a 45-unit lead-in is added before it. */
  edgeIn?: boolean;
  /** The step ends at a board exit: a 45-unit lead-out is added after it. */
  edgeOut?: boolean;
}

function seg(cell: number, a: Dir, b: Dir): PathSeg {
  const ox = (cell % 7) * 100, oy = Math.floor(cell / 7) * 100;
  const [x0, y0] = MID[a], [x1, y1] = MID[b];
  if ((a + 2) % 4 === b) return { kind: 'line', x0: ox + x0, y0: oy + y0, x1: ox + x1, y1: oy + y1, len: 100, cell };
  const [cx, cy] = CORNER[[a, b].sort((p, q) => p - q).join(',')];
  const cross = (x0 - cx) * (y1 - cy) - (y0 - cy) * (x1 - cx);
  return { kind: 'arc', x0: ox + x0, y0: oy + y0, x1: ox + x1, y1: oy + y1, cx: ox + cx, cy: oy + cy, cw: cross > 0, len: ARC, cell };
}

/** Builds a continuous path from route steps. Every step except the first and last enters and exits through an edge. */
export function fixturePath(steps: FixtureStep[]): VehiclePath {
  const segs: PathSeg[] = [];
  const stops: { at: number; cell: number }[] = [];
  const switches: VehiclePath['switches'] = [];
  const cellAt: VehiclePath['cellAt'] = [];
  let dist = 0;
  let net: Net = steps[0].net;
  const startNet = net;
  const push = (s: PathSeg): void => { segs.push(s); dist += s.len; };
  steps.forEach((st) => {
    cellAt.push({ at: dist, cell: st.cell });
    if (st.edgeIn && st.enter !== null) {
      const ox = (st.cell % 7) * 100 + MID[st.enter][0], oy = Math.floor(st.cell / 7) * 100 + MID[st.enter][1];
      const [vx, vy] = OUT[st.enter];
      push({ kind: 'line', x0: ox + vx * 45, y0: oy + vy * 45, x1: ox, y1: oy, len: 45, cell: st.cell });
      stops.push({ at: 0, cell: st.cell });
    }
    if (st.enter !== null && st.exit !== null) {
      const s = seg(st.cell, st.enter, st.exit);
      if (st.station) {
        stops.push({ at: dist + s.len / 2, cell: st.cell });
        if (st.to && st.to !== net) { switches.push({ at: dist + s.len / 2, cell: st.cell, from: net, to: st.to }); net = st.to; }
      }
      push(s);
    }
    if (st.edgeOut && st.exit !== null) {
      const ox = (st.cell % 7) * 100 + MID[st.exit][0], oy = Math.floor(st.cell / 7) * 100 + MID[st.exit][1];
      const [vx, vy] = OUT[st.exit];
      push({ kind: 'line', x0: ox, y0: oy, x1: ox + vx * 45, y1: oy + vy * 45, len: 45, cell: st.cell });
      stops.push({ at: dist, cell: st.cell });
    }
  });
  return { path: { segs, length: dist, stops }, switches, startNet, cellAt };
}

/**
 * Shack (rail, south side of cell 46) to Diagon Alley (road, east side of cell 41) over the transfer `stC` on cell 47, on the
 * fixture board: rail, a stop and a change to the road in the middle, road to the end. 5 cells, one switch.
 */
export function fixtureTransferPath(): VehiclePath {
  return fixturePath([
    { cell: 46, enter: 2, exit: 1, net: 'rail', edgeIn: true },
    { cell: 47, enter: 3, exit: 0, net: 'rail', to: 'road', station: true },
    { cell: 40, enter: 2, exit: 1, net: 'road' },
    { cell: 41, enter: 3, exit: 1, net: 'road', edgeOut: true },
  ]);
}

/** The same route driven in the other direction: road to rail. */
export function fixtureTransferPathBack(): VehiclePath {
  return fixturePath([
    { cell: 41, enter: 1, exit: 3, net: 'road', edgeIn: true },
    { cell: 40, enter: 1, exit: 2, net: 'road' },
    { cell: 47, enter: 0, exit: 3, net: 'road', to: 'rail', station: true },
    { cell: 46, enter: 1, exit: 2, net: 'rail', edgeOut: true },
  ]);
}

/** A straight rail run along row 6 with no transfer. */
export function fixtureRailPath(): VehiclePath {
  return fixturePath([
    { cell: 42, enter: 3, exit: 1, net: 'rail' },
    { cell: 43, enter: 3, exit: 1, net: 'rail' },
    { cell: 44, enter: 3, exit: 1, net: 'rail' },
    { cell: 45, enter: 3, exit: 1, net: 'rail' },
  ]);
}

/** A straight road run along row 6 with no transfer. */
export function fixtureRoadPath(): VehiclePath {
  return fixturePath([
    { cell: 42, enter: 3, exit: 1, net: 'road' },
    { cell: 43, enter: 3, exit: 1, net: 'road' },
    { cell: 44, enter: 3, exit: 1, net: 'road' },
    { cell: 45, enter: 3, exit: 1, net: 'road' },
  ]);
}
