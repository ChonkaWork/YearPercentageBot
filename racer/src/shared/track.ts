import { SEG_LEN } from './constants';
import { easeInOut, wrap } from './math';
import type { Track, TrackDef } from './types';

export function buildTrack(def: TrackDef): Track {
  let segCount = 0;
  let dySum = 0;
  for (const sec of def.sections) {
    if (!Number.isInteger(sec.len) || sec.len < 4) throw new Error(`track ${def.id}: section shorter than 4 segments`);
    segCount += sec.len;
    dySum += sec.dy;
  }
  if (Math.abs(dySum) > 1e-9) throw new Error(`track ${def.id}: sum(dy) must be 0, got ${dySum}`);

  const curve = new Float32Array(segCount);
  const y = new Float32Array(segCount + 1);
  let i = 0;
  let y0 = 0;
  let maxAbs = -1;
  let maxSeg = 0;
  for (const sec of def.sections) {
    const n = sec.len;
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const m = t < 0.25 ? easeInOut(t / 0.25) : t > 0.75 ? easeInOut((1 - t) / 0.25) : 1;
      const c = sec.curve * m;
      curve[i] = c;
      y[i] = y0 + sec.dy * easeInOut(t);
      const a = Math.abs(curve[i]);
      if (a > maxAbs + 1e-6) {
        maxAbs = a;
        maxSeg = i;
      }
      i++;
    }
    y0 += sec.dy;
  }
  y[0] = 0;
  y[segCount] = 0;
  return { id: def.id, segCount, length: segCount * SEG_LEN, curve, y, maxCurveSeg: maxSeg };
}

/** Segment index for distance s (metres). Wraps; works for negative s. */
export function segIndex(track: Track, s: number): number {
  return Math.floor(wrap(s, track.length) / SEG_LEN) % track.segCount;
}

export function curveAt(track: Track, s: number): number {
  return track.curve[segIndex(track, s)];
}

/** Height at s, linear inside a segment, continuous across the lap seam. */
export function heightAt(track: Track, s: number): number {
  const w = wrap(s, track.length);
  const i = Math.floor(w / SEG_LEN) % track.segCount;
  const f = w / SEG_LEN - i;
  return track.y[i] + (track.y[i + 1] - track.y[i]) * f;
}

/** Largest abs(curve) over [s, s + metres]. */
export function maxCurveAhead(track: Track, s: number, metres: number): number {
  const n = Math.max(1, Math.ceil(metres / SEG_LEN));
  const start = segIndex(track, s);
  let m = 0;
  for (let k = 0; k <= n; k++) {
    const a = Math.abs(track.curve[(start + k) % track.segCount]);
    if (a > m) m = a;
  }
  return m;
}
