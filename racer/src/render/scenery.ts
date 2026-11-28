// Deterministic roadside placement, stored in typed arrays indexed by segment.
import { ROAD_HALF_WIDTH } from '../shared/constants';
import { hashString, mulberry32 } from '../shared/rng';
import type { OrbDef, Track } from '../shared/types';
import type { Theme } from './themes';

export interface Scenery {
  count: number;
  first: Int32Array; // segCount + 1
  sprite: Uint16Array; // props-atlas sprite index
  alt: Int16Array; // blink "off" sprite, -1 if none
  x: Float32Array; // lateral metres from the road centre
  scale: Float32Array;
  phase: Uint8Array;
}

export interface SpriteLookup {
  index(id: string): number;
  alt(id: string): number;
  gantry: number;
}

export function buildScenery(track: Track, th: Theme, look: SpriteLookup): Scenery {
  const n = track.segCount;
  const rules = th.scenery;
  const rng = mulberry32(hashString('scenery-' + track.id));
  const sprite: number[] = [];
  const alt: number[] = [];
  const xs: number[] = [];
  const sc: number[] = [];
  const ph: number[] = [];
  const first = new Int32Array(n + 1);
  const last = [-99, -99];
  const bySide = [rules.props.filter((p) => p.side !== 'R'), rules.props.filter((p) => p.side !== 'L')];
  const totals = [bySide[0].reduce((a, p) => a + p.weight, 0), bySide[1].reduce((a, p) => a + p.weight, 0)];
  const push = (id: string, x: number, scale: number): void => {
    sprite.push(look.index(id));
    alt.push(look.alt(id));
    xs.push(x);
    sc.push(scale);
    ph.push(Math.floor(rng.next() * 4));
  };
  const lmOffset = Math.floor(rng.next() * rules.landmarkEvery * 0.5) + 30;
  for (let i = 0; i < n; i++) {
    first[i] = sprite.length;
    if (i === 0) {
      sprite.push(look.gantry);
      alt.push(-1);
      xs.push(0);
      sc.push(1);
      ph.push(0);
    }
    if (i < 4 || i > n - 5) continue;
    if (rules.markerEvery > 0 && i % rules.markerEvery === 0) {
      push(rules.marker, -2.35 * ROAD_HALF_WIDTH, 1);
      push(rules.marker, 2.35 * ROAD_HALF_WIDTH, 1);
    }
    if (i >= lmOffset && (i - lmOffset) % rules.landmarkEvery === 0) {
      const side = ((i - lmOffset) / rules.landmarkEvery) % 2 === 0 ? 1 : -1;
      push(rules.landmark, side * (rng.range(6.5, 9) * ROAD_HALF_WIDTH), 1);
      last[side > 0 ? 1 : 0] = i + 6;
      continue;
    }
    for (let s = 0; s < 2; s++) {
      if (i - last[s] < rules.minGap) continue;
      if (rng.next() > rules.density) continue;
      const list = bySide[s];
      if (list.length === 0) continue;
      let pick = rng.next() * totals[s];
      let chosen = list[list.length - 1];
      for (const p of list) {
        pick -= p.weight;
        if (pick <= 0) { chosen = p; break; }
      }
      const xm = rng.range(chosen.xMin, chosen.xMax) * ROAD_HALF_WIDTH;
      push(chosen.id, (s === 0 ? -1 : 1) * xm, 0.88 + rng.next() * 0.34);
      last[s] = i;
    }
  }
  first[n] = sprite.length;
  return {
    count: sprite.length,
    first,
    sprite: Uint16Array.from(sprite),
    alt: Int16Array.from(alt),
    x: Float32Array.from(xs),
    scale: Float32Array.from(sc),
    phase: Uint8Array.from(ph),
  };
}

export interface OrbBuckets {
  first: Int32Array; // segCount + 1
  idx: Int32Array; // orb indices grouped by segment
}

export function bucketOrbs(track: Track, orbs: readonly OrbDef[], segLen: number): OrbBuckets {
  const n = track.segCount;
  const first = new Int32Array(n + 1);
  const seg = new Int32Array(orbs.length);
  for (let i = 0; i < orbs.length; i++) {
    const s = Math.min(n - 1, Math.max(0, Math.floor(orbs[i].s / segLen)));
    seg[i] = s;
    first[s + 1]++;
  }
  for (let i = 0; i < n; i++) first[i + 1] += first[i];
  const fill = first.slice(0, n);
  const idx = new Int32Array(orbs.length);
  for (let i = 0; i < orbs.length; i++) idx[fill[seg[i]]++] = i;
  return { first, idx };
}
