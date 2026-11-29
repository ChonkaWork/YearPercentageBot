// Pure motion maths for trains (PLAN 5.4). No DOM, no engine calls in the hot path.
import type { PathSeg, TrainPath } from '../../engine/path';

/** Distance over which a run eases in and out. */
export const EASE_UNITS = 120;
/** Speed multiplier at an intermediate station or halt. */
export const STOP_DIP = 0.4;
/** Half-width of the slow-down around an intermediate stop. */
export const STOP_ZONE = 70;
/** The multiplier never drops below this between the ends, so a train never stands still mid-route. */
export const MIN_FRAC = 0.16;
/** Ambient trains ride at this share of the cruise speed. */
export const AMBIENT_FACTOR = 0.3;
/** Ends of a route at a station stop this far from the station centre so the train does not hide the icon. */
export const STATION_MARGIN = 32;

export interface Profile { length: number; stops: { at: number }[] }

const smooth = (t: number): number => {
  const x = t <= 0 ? 0 : t >= 1 ? 1 : t;
  return x * x * (3 - 2 * x);
};

/** Target riding time in seconds for a route of this length (ease-in and ease-out included). */
export function targetTime(length: number): number {
  return Math.min(4.6, Math.max(2.6, 2.4 + length / 600));
}

/**
 * Cruise speed in units per second. PLAN 5.4 gives `clamp(length / 3.2, 180, 420)`, which makes short routes flash by in under a
 * second and very long ones last 6 s. Instead the speed is calibrated so that the whole ride (ramps and stop dips included)
 * takes `targetTime(length)`, i.e. 2.6-4.6 s; see docs/requests/ws4-deviations.md.
 */
export function cruiseSpeed(length: number, stops: { at: number }[] = []): number {
  if (!(length > 0)) return 100;
  const prof: Profile = { length, stops };
  const n = 240;
  let unit = 0; // seconds to ride at cruise 1
  for (let i = 0; i < n; i++) unit += (length / n) / speedAt(((i + 0.5) * length) / n, prof, 1);
  return unit / targetTime(length);
}

/** Speed in units per second at `dist` along a profile (a TrainPath fits). Ease in, cruise, ease out, dip at stops. */
export function speedAt(dist: number, path: Profile, cruise: number): number {
  const L = path.length;
  if (!(L > 0)) return cruise * MIN_FRAC;
  const d = Math.max(0, Math.min(L, dist));
  let f = Math.min(
    MIN_FRAC + (1 - MIN_FRAC) * smooth(d / EASE_UNITS),
    MIN_FRAC + (1 - MIN_FRAC) * smooth((L - d) / EASE_UNITS),
  );
  for (let i = 0; i < path.stops.length; i++) {
    const at = path.stops[i].at;
    if (at <= 1 || at >= L - 1) continue; // the ends are not intermediate
    const k = Math.abs(d - at) / STOP_ZONE;
    if (k < 1) f = Math.min(f, STOP_DIP + (1 - STOP_DIP) * smooth(k));
  }
  return cruise * f;
}

/** Seconds to ride a profile at `cruise` (numeric integration, for tests and for sizing waits). */
export function travelTime(path: Profile, cruise: number): number {
  let d = 0, t = 0;
  const dt = 1 / 240;
  while (d < path.length && t < 60) {
    d += speedAt(d, path, cruise) * dt;
    t += dt;
  }
  return t;
}

/** The part of a path a run actually rides: stations at the ends are approached but the train stops short of their centre. */
export function runWindow(path: TrainPath): { start: number; end: number } {
  if (path.length < 100) return { start: 0, end: path.length };
  const first = path.stops.find((s) => s.at <= 1);
  const last = path.stops.find((s) => s.at >= path.length - 1);
  return { start: first ? STATION_MARGIN : 0, end: path.length - (last ? STATION_MARGIN : 0) };
}

/** A profile in window-local distances (stops shifted by the window start). */
export function windowProfile(path: TrainPath, w: { start: number; end: number }): Profile {
  return { length: Math.max(0, w.end - w.start), stops: path.stops.map((s) => ({ at: s.at - w.start })) };
}

// ---- allocation-free point lookup (same geometry as engine pointAt, which allocates per call) ----

export interface PointOut { x: number; y: number; angle: number; hidden: boolean; cell: number }
export interface PreparedPath {
  path: TrainPath;
  cum: Float64Array;       // cumulative start distance of each segment
  jumps: { at: number; x0: number; y0: number; x1: number; y1: number }[];
  bridgeCells: ReadonlySet<number>;
}

export function preparePath(path: TrainPath, bridgeCells: ReadonlySet<number> = new Set()): PreparedPath {
  const cum = new Float64Array(path.segs.length + 1);
  const jumps: PreparedPath['jumps'] = [];
  let acc = 0;
  path.segs.forEach((s, i) => {
    cum[i] = acc;
    if (s.kind === 'jump') jumps.push({ at: acc, x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1 });
    acc += s.len;
  });
  cum[path.segs.length] = acc;
  return { path, cum, jumps, bridgeCells };
}

function headingOf(s: PathSeg, t: number): number {
  if (s.kind === 'line' || s.kind === 'hidden-line') return Math.atan2(s.y1 - s.y0, s.x1 - s.x0);
  const th0 = Math.atan2(s.y0 - (s.cy as number), s.x0 - (s.cx as number));
  const th = th0 + (s.cw ? 1 : -1) * (Math.PI / 2) * t;
  return th + (s.cw ? Math.PI / 2 : -Math.PI / 2);
}

function lastHeading(segs: PathSeg[], i: number): number {
  for (let j = i - 1; j >= 0; j--) {
    const s = segs[j];
    if (s.kind !== 'jump') return headingOf(s, 1);
  }
  return 0;
}

/** Writes the point at `dist` into `out`. Never allocates. */
export function pointInto(pp: PreparedPath, dist: number, out: PointOut): PointOut {
  const segs = pp.path.segs;
  if (segs.length === 0) { out.x = 0; out.y = 0; out.angle = 0; out.hidden = false; out.cell = -1; return out; }
  const L = pp.path.length;
  const d = dist < 0 ? 0 : dist > L ? L : dist;
  let pick = -1;
  for (let i = 0; i < segs.length; i++) {
    if (segs[i].len > 0 && d <= pp.cum[i] + segs[i].len) { pick = i; break; }
  }
  if (pick < 0) {
    pick = segs.length - 1;
    while (pick > 0 && segs[pick].len === 0) pick--;
  }
  const s = segs[pick];
  out.cell = s.cell;
  if (s.kind === 'jump') {
    out.x = s.x1; out.y = s.y1; out.angle = lastHeading(segs, pick); out.hidden = true;
    return out;
  }
  const t = s.len === 0 ? 0 : Math.max(0, Math.min(1, (d - pp.cum[pick]) / s.len));
  out.hidden = s.kind === 'hidden-line' || s.kind === 'hidden-arc';
  if (s.kind === 'line' || s.kind === 'hidden-line') {
    out.x = s.x0 + (s.x1 - s.x0) * t;
    out.y = s.y0 + (s.y1 - s.y0) * t;
  } else {
    const cx = s.cx as number, cy = s.cy as number;
    const th = Math.atan2(s.y0 - cy, s.x0 - cx) + (s.cw ? 1 : -1) * (Math.PI / 2) * t;
    out.x = cx + 50 * Math.cos(th);
    out.y = cy + 50 * Math.sin(th);
  }
  out.angle = headingOf(s, t);
  return out;
}

/** SVG path data for a whole route (hidden parts and jumps are left as gaps). */
export function pathData(path: TrainPath, includeHidden = false): string {
  const parts: string[] = [];
  let pen = false;
  let px = NaN, py = NaN;
  const f = (n: number): string => (Math.round(n * 10) / 10).toString();
  for (const s of path.segs) {
    const hidden = s.kind === 'hidden-line' || s.kind === 'hidden-arc';
    if (s.kind === 'jump' || (hidden && !includeHidden)) { pen = false; continue; }
    if (!pen || Math.abs(px - s.x0) > 0.01 || Math.abs(py - s.y0) > 0.01) parts.push(`M${f(s.x0)} ${f(s.y0)}`);
    if (s.kind === 'line' || s.kind === 'hidden-line') parts.push(`L${f(s.x1)} ${f(s.y1)}`);
    else parts.push(`A50 50 0 0 ${s.cw ? 1 : 0} ${f(s.x1)} ${f(s.y1)}`);
    pen = true; px = s.x1; py = s.y1;
  }
  return parts.join('');
}
