// Pure drawing geometry of «Нічний рейс» (PLAN-V2 7.3): `glyphPaths(kind, rot, flip)` turns a piece into strokes and station
// plates. The board, the mini board, the dice, the specials row and the how-to demos all draw from it. No DOM, no engine calls.
import { exitsOf2 } from '../../engine2/pieces';
import type { Dir, Rot } from '../../shared/types';
import type { Exit2, Kind2, Wire } from '../../shared/types2';
import { CELL, MID, traversal, vec } from '../../ui/board/geometry';

export { CELL, MID, vec };

// The night board is always 7x7. It does not follow the GRID of «Пасажири» (v1 is 8x8): these are its own cell helpers.
const GRID2 = 7;
export const BOARD_SIZE = GRID2 * CELL;
export const cellX = (cell: number): number => (cell % GRID2) * CELL;
export const cellY = (cell: number): number => Math.floor(cell / GRID2) * CELL;
export const cellCentre = (cell: number): { x: number; y: number } => ({ x: cellX(cell) + 50, y: cellY(cell) + 50 });
/** Cell under a point in board units, or null outside. */
export function cellAtPoint(x: number, y: number): number | null {
  if (x < 0 || y < 0 || x >= BOARD_SIZE || y >= BOARD_SIZE) return null;
  return Math.floor(y / CELL) * GRID2 + Math.floor(x / CELL);
}

/** The 800-unit view box of Board2: the 7x7 grid is 0..700, the 50-unit margin holds the exit signs. */
export const VIEW_MARGIN = 50;
export const VIEW_BOX = `${-VIEW_MARGIN} ${-VIEW_MARGIN} ${700 + 2 * VIEW_MARGIN} ${700 + 2 * VIEW_MARGIN}`;

export interface GlyphStroke {
  net: Wire;
  /** SVG path data in cell units (0..100). */
  d: string;
  /** Edge the stroke starts on (its start point is exactly `MID[from]`). */
  from: Dir;
  /** Edge the stroke ends on (its end point is exactly `MID[to]`), or null when it ends inside the cell (a stem or a half). */
  to: Dir | null;
  /** Index of the group of `exitsOf2` the stroke belongs to. */
  group: number;
  role: 'through' | 'curve' | 'stem' | 'half';
  /** True for the rail of a `via` and for the road or rail of a river bridge: it runs on the bridge over the other group. */
  over: boolean;
}

/** A station: a lantern on the middle of the group's segment and a small roofed platform beside it. */
export interface GlyphStation {
  /** The middle of the segment (a vehicle stops here). */
  x: number;
  y: number;
  /** Heading of the track at the middle, degrees (0 = east). */
  angle: number;
  /** Centre of the platform plate, same angle. */
  px: number;
  py: number;
  group: number;
}

export interface GlyphPaths {
  strokes: GlyphStroke[];
  stations: GlyphStation[];
  /** Set for `via` and the river bridges: heading in degrees of the route on the bridge (90 = north-south, 0 = east-west). */
  bridge: { angle: number; water: boolean } | null;
  /** Expansion lakes: the sides of the cell that are water (a lake shape, a pier or a filled cell), or null. */
  water: Dir[] | null;
}

const DEPTH = 30;
const ROUND = 26;
const CORNERS: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100]];
const INWARD: [number, number][] = [[0, 1], [-1, 0], [0, -1], [1, 0]];
const ALONG: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/**
 * The water of one cell as a rounded square: a water side is a straight edge of the cell (so two water sides that face each other
 * meet without a seam), a side without water is a shore curving into the cell, and two shores that meet round their corner. `shore`
 * holds just the shore curves, for the coastline.
 */
export function waterPath(sides: readonly Dir[]): { fill: string; shore: string } {
  const wet = [0, 1, 2, 3].map((d) => sides.includes(d as Dir));
  const pt = (c: [number, number], v: [number, number], k: number): [number, number] => [c[0] + v[0] * k, c[1] + v[1] * k];
  const a0 = (d: number): [number, number] => (wet[d] || wet[(d + 3) % 4] ? CORNERS[d] : pt(CORNERS[d], ALONG[d], ROUND));
  const a1 = (d: number): [number, number] => (wet[d] || wet[(d + 1) % 4] ? CORNERS[(d + 1) % 4] : pt(CORNERS[(d + 1) % 4], ALONG[d], -ROUND));
  const same = (p: [number, number], q: [number, number]): boolean => p[0] === q[0] && p[1] === q[1];
  const n = (p: [number, number]): string => `${p[0]} ${p[1]}`;
  let fill = `M${n(a0(0))}`, shore = '';
  let at = a0(0);
  for (let d = 0; d < 4; d++) {
    const start = a0(d), end = a1(d);
    if (!same(at, start)) { fill += `Q${n(CORNERS[d])} ${n(start)}`; shore += `M${n(at)}Q${n(CORNERS[d])} ${n(start)}`; }
    if (wet[d]) fill += `L${n(end)}`;
    else {
      const mid = pt([(start[0] + end[0]) / 2, (start[1] + end[1]) / 2], INWARD[d], 2 * DEPTH);
      fill += `Q${n(mid)} ${n(end)}`;
      shore += `M${n(start)}Q${n(mid)} ${n(end)}`;
    }
    at = end;
  }
  if (!same(at, a0(0))) { fill += `Q${n(CORNERS[0])} ${n(a0(0))}`; shore += `M${n(at)}Q${n(CORNERS[0])} ${n(a0(0))}`; }
  return { fill: `${fill}Z`, shore };
}

const centre: readonly [number, number] = [50, 50];
const f = (n: number): string => String(Math.round(n * 100) / 100);
const lineD = (x0: number, y0: number, x1: number, y1: number): string => `M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}`;

/** The two halves of the traversal between two edge midpoints, split at its middle: `a`-side and `b`-side, both ending at the middle. */
export function splitTraversal(a: Dir, b: Dir): { mid: [number, number]; first: string; second: string; angle: number; corner: [number, number] | null } {
  const [x0, y0] = MID[a], [x1, y1] = MID[b];
  if ((a + 2) % 4 === b) {
    return { mid: [50, 50], first: lineD(x0, y0, 50, 50), second: lineD(x1, y1, 50, 50), angle: (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI, corner: null };
  }
  const t = traversal(a, b).d;
  const sweep = Number(/A50 50 0 0 (\d)/.exec(t)?.[1] ?? 1);
  // corner = the corner shared by the two sides: it is the point at distance 50 from both midpoints that is not the cell centre
  const corners: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100]];
  const c = corners.find(([cx, cy]) => Math.hypot(cx - x0, cy - y0) === 50 && Math.hypot(cx - x1, cy - y1) === 50) ?? [0, 0];
  const ux = x0 - c[0] + (x1 - c[0]), uy = y0 - c[1] + (y1 - c[1]);
  const n = Math.hypot(ux, uy) || 1;
  const mx = c[0] + (ux / n) * 50, my = c[1] + (uy / n) * 50;
  // tangent at the middle, in the travel direction a -> b
  const rx = mx - c[0], ry = my - c[1];
  const tx = sweep === 1 ? -ry : ry, ty = sweep === 1 ? rx : -rx;
  return {
    mid: [mx, my],
    first: `M${f(x0)} ${f(y0)}A50 50 0 0 ${sweep} ${f(mx)} ${f(my)}`,
    second: `M${f(x1)} ${f(y1)}A50 50 0 0 ${1 - sweep} ${f(mx)} ${f(my)}`,
    angle: (Math.atan2(ty, tx) * 180) / Math.PI,
    corner: [c[0], c[1]],
  };
}

function stemD(d: Dir): string {
  const [x, y] = MID[d];
  return lineD(x, y, centre[0], centre[1]);
}

const PLATE_OFFSET_LINE = 21;
const PLATE_OFFSET_ARC = 17;

/**
 * What to draw for a piece. Per group: two exits of one net are one `curve` or `through` stroke; two exits of two nets are two `half`
 * strokes meeting at the station plate; a group of three or four exits draws each net on its own (opposite exits as a `through` line,
 * a leftover adjacent pair as a `curve`, a single exit as a `stem`), with the station plate in the middle when both nets meet.
 */
export function glyphPaths(kind: Kind2, rot: Rot, flip: boolean): GlyphPaths {
  const groups = exitsOf2(kind, rot, flip);
  const strokes: GlyphStroke[] = [];
  const stations: GlyphStation[] = [];
  const isVia = kind === 'via';
  const isWaterBridge = kind === 'bridgeRoad' || kind === 'bridgeRail';
  let water: Dir[] | null = null;
  groups.forEach((g, gi) => {
    const wet = g.filter((e) => e.net === 'lake');
    if (wet.length > 0) {
      // a lake cell has no strokes; a pier draws its stems into a station plate in the middle, on the water
      water = [...(water ?? []), ...wet.map((e) => e.dir)];
      const stems = g.filter((e) => e.net !== 'lake');
      for (const e of stems) strokes.push({ net: e.net, d: stemD(e.dir), from: e.dir, to: null, group: gi, role: 'stem', over: false });
      if (stems.length > 0) stations.push({ x: 50, y: 50, angle: 0, px: 50, py: 50, group: gi });
      return;
    }
    const nets = new Set(g.map((e) => e.net));
    const mixed = nets.size > 1;
    const over = (isVia && g[0].net === 'rail') || (isWaterBridge && g[0].net !== 'river');
    if (g.length === 2 && !mixed) {
      const [a, b] = g;
      strokes.push({ net: a.net, d: traversal(a.dir, b.dir).d, from: a.dir, to: b.dir, group: gi, role: (a.dir + 2) % 4 === b.dir ? 'through' : 'curve', over });
      return;
    }
    if (g.length === 2 && mixed) {
      const [a, b] = g;
      const s = splitTraversal(a.dir, b.dir);
      strokes.push({ net: a.net, d: s.first, from: a.dir, to: null, group: gi, role: 'half', over: false });
      strokes.push({ net: b.net, d: s.second, from: b.dir, to: null, group: gi, role: 'half', over: false });
      const straight = (a.dir + 2) % 4 === b.dir;
      if (straight) {
        const rad = (s.angle * Math.PI) / 180;
        stations.push({ x: s.mid[0], y: s.mid[1], angle: s.angle, px: s.mid[0] - Math.sin(rad) * PLATE_OFFSET_LINE, py: s.mid[1] + Math.cos(rad) * PLATE_OFFSET_LINE, group: gi });
      } else {
        // an arc: the plate sits on the corner side, inside the loop
        const [cx, cy] = s.corner as [number, number];
        const ux = (cx - s.mid[0]) / 50, uy = (cy - s.mid[1]) / 50;
        stations.push({ x: s.mid[0], y: s.mid[1], angle: s.angle, px: s.mid[0] + ux * PLATE_OFFSET_ARC, py: s.mid[1] + uy * PLATE_OFFSET_ARC, group: gi });
      }
      return;
    }
    // three or four exits: per net, opposite pairs are straight through lines, two left-over exits (adjacent) are a curve, one is a stem
    for (const net of ['road', 'rail'] as const) {
      const arms = g.filter((e) => e.net === net);
      const used = new Set<Exit2>();
      for (let i = 0; i < arms.length; i++) {
        for (let j = i + 1; j < arms.length; j++) {
          if (used.has(arms[i]) || used.has(arms[j]) || (arms[i].dir + 2) % 4 !== arms[j].dir) continue;
          strokes.push({ net, d: traversal(arms[i].dir, arms[j].dir).d, from: arms[i].dir, to: arms[j].dir, group: gi, role: 'through', over: false });
          used.add(arms[i]); used.add(arms[j]);
        }
      }
      const rest = arms.filter((e) => !used.has(e));
      // a mixed group (a station joins both nets) draws its adjacent arms as stems into the central plate, so they visibly meet there
      if (rest.length === 2 && !mixed) strokes.push({ net, d: traversal(rest[0].dir, rest[1].dir).d, from: rest[0].dir, to: rest[1].dir, group: gi, role: 'curve', over: false });
      else for (const e of rest) strokes.push({ net, d: stemD(e.dir), from: e.dir, to: null, group: gi, role: 'stem', over: false });
    }
    if (mixed) {
      // the station sits in the middle of the tile, where all the arms of the group meet
      stations.push({ x: 50, y: 50, angle: 0, px: 50, py: 50, group: gi });
    }
  });
  const bridgeRail = isVia || isWaterBridge ? strokes.find((s) => s.over) : undefined;
  const bridge = bridgeRail ? { angle: bridgeRail.from === 0 || bridgeRail.from === 2 ? 90 : 0, water: isWaterBridge } : null;
  return { strokes, stations, bridge, water };
}

/** Edge midpoints of the exits of one net, as `x,y` keys; what the strokes of that net must reach (tests, ghost plates). */
export function edgeEnds(p: GlyphPaths, net: Wire): Set<string> {
  const out = new Set<string>();
  for (const s of p.strokes) {
    if (s.net !== net) continue;
    out.add(MID[s.from].join(','));
    if (s.to !== null) out.add(MID[s.to].join(','));
  }
  return out;
}

export const CELL_SIZE = CELL;
