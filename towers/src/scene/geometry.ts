// Procedural geometry only (docs/PLAN.md 5.1, 5.2). Builders have no WebGL and no DOM, so a unit test can count triangles.
import {
  BoxGeometry, BufferGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, DodecahedronGeometry, Float32BufferAttribute,
  Matrix4, PlaneGeometry, RingGeometry, SphereGeometry, Color, Euler, Quaternion, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from './textures.ts';
import { PUMPKIN_H } from './layout.ts';

const FLOOR_SPEC = [
  { rt: 0.62, rb: 0.66, h: 0.42 },
  { rt: 0.54, rb: 0.58, h: 0.36 },
  { rt: 0.44, rb: 0.50, h: 0.30 },
] as const;

/** Floor block of level 1..3: a four-sided frustum turned 45 degrees, base at y = 0, no bottom cap. */
export function floorGeometry(level: 1 | 2 | 3): BufferGeometry {
  const s = FLOOR_SPEC[level - 1];
  const g = new CylinderGeometry(s.rt, s.rb, s.h, 4, 1, false);
  g.rotateY(Math.PI / 4);
  g.translate(0, s.h / 2, 0);
  const idx = g.index!;
  const bottom = g.groups[2];
  g.setIndex(Array.from(idx.array).slice(0, bottom.start));
  g.clearGroups();
  return g;
}

/** Pumpkin body (radius 0.30, scaled 0.78 high), base at y = 0. */
export function pumpkinGeometry(): BufferGeometry {
  const g = new SphereGeometry(0.30, 10, 6);
  g.scale(1, 0.78, 1);
  g.translate(0, PUMPKIN_H / 2, 0);
  return g;
}
export function stemGeometry(): BufferGeometry {
  const g = new CylinderGeometry(0.03, 0.045, 0.1, 5);
  g.translate(0, PUMPKIN_H + 0.03, 0);
  return g;
}

function paint(g: BufferGeometry, color: string): BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g;
  out.deleteAttribute('uv');
  const c = new Color(color);
  const n = out.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  out.setAttribute('color', new Float32BufferAttribute(arr, 3));
  return out;
}
const place = (g: BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): BufferGeometry => {
  g.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(1, 1, 1)));
  return g;
};

/** A witch with a pointed hat, about 0.38 wide and 0.80 high, standing at the origin and facing +z. Colours are baked as vertex colours. */
export function witchGeometry(robe: string, band: string): BufferGeometry {
  const parts: BufferGeometry[] = [];
  parts.push(paint(place(new ConeGeometry(0.19, 0.44, 8), 0, 0.22, 0), robe));
  parts.push(paint(place(new SphereGeometry(0.10, 8, 6), 0, 0.50, 0), '#f0e6d6'));
  parts.push(paint(place(new CylinderGeometry(0.19, 0.19, 0.02, 10), 0, 0.575, 0), band));
  // hat: a cone leaning back by 12 degrees about its base
  const hat = new ConeGeometry(0.11, 0.26, 8);
  hat.translate(0, 0.13, 0);
  hat.rotateX(-(12 * Math.PI) / 180);
  parts.push(paint(place(hat, 0, 0.585, 0), robe));
  parts.push(paint(place(new CylinderGeometry(0.115, 0.115, 0.03, 8), 0, 0.605, 0), band));
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}

/** Contact blob under a witch. */
export function blobGeometry(): BufferGeometry {
  const g = new CircleGeometry(0.26, 16);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Flat discs for the marks, lying in the XZ plane. */
export function ringGeometry(inner = 0.22, outer = 0.36): BufferGeometry { const g = new RingGeometry(inner, outer, 24); g.rotateX(-Math.PI / 2); return g; }
export function discGeometry(r = 0.30): BufferGeometry { const g = new CircleGeometry(r, 24); g.rotateX(-Math.PI / 2); return g; }
export function charmGeometry(): BufferGeometry {
  const a = ringGeometry(0.24, 0.36), b = discGeometry(0.1);
  const g = mergeGeometries([a, b])!;
  a.dispose(); b.dispose();
  return g;
}
export function digitGeometry(): BufferGeometry { const g = new PlaneGeometry(0.4, 0.4); g.rotateX(-Math.PI / 2); return g; }
export function webGeometry(): BufferGeometry { const g = new CircleGeometry(0.44, 8); g.rotateX(-Math.PI / 2); return g; }

/** The board plate; its side faces sample the dark border of the texture. */
export function plateGeometry(): BufferGeometry {
  const g = new BoxGeometry(5.24, 0.12, 5.24);
  g.translate(0, -0.06, 0);
  const uv = g.getAttribute('uv');
  // faces: px nx py ny pz nz, 4 vertices each; py (index 2) keeps its mapping
  for (let f = 0; f < 6; f++) if (f !== 2) for (let v = 0; v < 4; v++) uv.setXY(f * 4 + v, 0.004, 0.5);
  return g;
}

/** The hewn hill, rocks, dead trees and the logs of the witch fire as one vertex-coloured, flat-shaded mesh. */
export const FIRE_POS = new Vector3(2.95, -0.06, -2.95);
export function terrainGeometry(): BufferGeometry {
  const r = rng(5);
  const parts: BufferGeometry[] = [];
  const hill = new CylinderGeometry(4.3, 5.6, 1.6, 9);
  hill.translate(0, -0.06 - 0.8, 0);
  const pos = hill.getAttribute('position');
  const seen = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (Math.hypot(x, z) < 3.7) continue;
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    let j = seen.get(key);
    if (!j) { j = [(r() - 0.5) * 0.24, (r() - 0.5) * 0.24, (r() - 0.5) * 0.24]; seen.set(key, j); }
    // keep the top face at or under the plate: only push the rim down
    pos.setXYZ(i, x + j[0], y + (y > -0.1 ? -Math.abs(j[1]) : j[1]), z + j[2]);
  }
  parts.push(paint(hill, '#23263a'));
  const rocks: [number, number, number, number][] = [[4.5, 0.6, 0.45, 0.6], [4.7, 2.4, 0.3, 0.9], [4.4, 3.6, 0.5, 0.4], [4.9, 4.5, 0.35, 1.3], [4.6, 5.7, 0.4, 2.0]];
  for (const [rad, ang, size, tilt] of rocks) {
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    const y = -0.06 - Math.max(0, rad - 4.3) / 1.3 * 1.6 + size * 0.2;
    parts.push(paint(place(new DodecahedronGeometry(size, 0), x, y, z, tilt, ang, tilt * 0.5), '#2d3148'));
  }
  const trees: [number, number, number][] = [[4.2, 1.5, 1.5], [4.4, 4.0, 1.2], [4.0, 5.2, 1.7]];
  for (const [rad, ang, h] of trees) {
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    const base = -0.06 - Math.max(0, rad - 4.3) / 1.3 * 1.6;
    parts.push(paint(place(new CylinderGeometry(0.03, 0.07, h, 5), x, base + h / 2, z), '#0c0d19'));
    for (const [bh, bt, ba] of [[0.55, 0.9, 0.3], [0.78, -0.8, 2.0], [0.9, 0.7, 4.0]] as const) {
      const bl = 0.5;
      parts.push(paint(place(new CylinderGeometry(0.012, 0.03, bl, 4), x + Math.cos(ba) * bl * 0.35, base + h * bh, z + Math.sin(ba) * bl * 0.35, Math.sin(ba) * bt, 0, -Math.cos(ba) * bt), '#0c0d19'));
    }
  }
  for (let i = 0; i < 3; i++) {
    const log = new CylinderGeometry(0.05, 0.05, 0.62, 5);
    log.rotateZ(Math.PI / 2 - 0.35);
    log.rotateY((i / 3) * Math.PI);
    place(log, FIRE_POS.x, FIRE_POS.y + 0.08, FIRE_POS.z);
    parts.push(paint(log, '#3b2416'));
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}

export function flameGeometry(): BufferGeometry {
  const g = new ConeGeometry(0.17, 0.52, 5);
  g.translate(FIRE_POS.x, FIRE_POS.y + 0.36, FIRE_POS.z);
  return g;
}

/** Six static fog billboards around the foot of the hill, merged. */
export function fogGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const p = new PlaneGeometry(4.2, 1.5);
    const rad = 5.2;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    p.rotateY(Math.atan2(-x, -z));
    p.translate(x, -0.25, z);
    parts.push(p);
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}

export function skyGeometry(): BufferGeometry { return new SphereGeometry(40, 16, 10); }

export function triangleCount(g: BufferGeometry): number {
  return (g.index ? g.index.count : g.getAttribute('position').count) / 3;
}
