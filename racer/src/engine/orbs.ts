import { LANE_X, SEG_LEN } from '../shared/constants';
import { mulberry32, hashString } from '../shared/rng';
import type { OrbDef, Track } from '../shared/types';

/** Deterministic orb layout for one lap of a track (PLAN 1.4). Sorted by s. */
export function placeOrbs(track: Track): OrbDef[] {
  const rng = mulberry32(hashString(track.id));
  const out: OrbDef[] = [];
  const n = track.segCount;
  for (let seg = 40; ; seg += 70) {
    const last = seg + 4 * 3;
    if (last >= n - 30) break;
    let sum = 0;
    for (let k = 0; k < 5; k++) sum += track.curve[seg + k * 3];
    const mean = sum / 5;
    const lane = mean > 1 ? 2 : mean < -1 ? 0 : rng.int(3);
    for (let k = 0; k < 5; k++) out.push({ s: (seg + k * 3) * SEG_LEN, x: LANE_X[lane], kind: 0 });
  }
  const c = track.curve[track.maxCurveSeg];
  out.push({ s: track.maxCurveSeg * SEG_LEN, x: c >= 0 ? -0.85 : 0.85, kind: 1 });
  out.sort((a, b) => a.s - b.s);
  return out;
}
