// Procedural geometry of the clock (docs/PLAN.md 5.2). Units: 1 = 10 cm. Everything is baked into the clock's own space and merged by material,
// so the whole clock stays far under the budget of 70 draw calls and 20 000 triangles.
import {
  BoxGeometry, BufferGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, PlaneGeometry,
  Shape, SphereGeometry, TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DIAL, DOOR, DRAWER, ROSETTE_R, ROSETTE_X, ROSETTE_Y, ROSETTE_Z } from './layout';

/** Box centred at (x, y, z). */
export const box = (w: number, h: number, d: number, x: number, y: number, z: number): BufferGeometry => new BoxGeometry(w, h, d).translate(x, y, z);
export const merge = (gs: BufferGeometry[]): BufferGeometry => mergeGeometries(gs, false);

/** UVs from the position in the clock's space, so that the grain runs along x and carries on across every part (a closed drawer has no outline). */
export function woodUV(g: BufferGeometry, scale = 0.42): BufferGeometry {
  const p = g.getAttribute('position'), n = g.getAttribute('normal');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u: number, v: number;
    if (az >= ax && az >= ay) { u = p.getX(i); v = p.getY(i); }
    else if (ax >= ay) { u = p.getZ(i); v = p.getY(i); }
    else { u = p.getX(i); v = p.getZ(i); }
    uv[2 * i] = u * scale; uv[2 * i + 1] = v * scale;
  }
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return g;
}

/** The standing body: foot, plinth, frieze, the case with its open back frame, the arch and the raven's pedestal. One mesh, one wood. */
export function bodyGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [
    box(3.4, 0.18, 1.9, 0, 0.09, 0), box(3.3, 0.05, 1.8, 0, 0.205, 0),
    box(3.2, 0.72, 1.7, 0, 0.54, 0), box(3.3, 0.05, 1.8, 0, 0.925, 0),
    box(3.0, 0.4, 1.6, 0, 1.1, 0), box(3.1, 0.04, 1.7, 0, 1.28, 0),
    box(2.4, 2.6, 0.08, 0, 2.6, 0.61),
    box(0.08, 2.6, 1.3, -1.16, 2.6, 0), box(0.08, 2.6, 1.3, 1.16, 2.6, 0), box(2.4, 0.08, 1.3, 0, 3.86, 0),
    box(0.2, 2.6, 0.08, -1.1, 2.6, -0.61), box(0.2, 2.6, 0.08, 1.1, 2.6, -0.61), box(2.0, 0.2, 0.08, 0, 1.4, -0.61), box(2.0, 0.2, 0.08, 0, 3.8, -0.61),
    // the arch: a half cylinder with its axis along z, flat side down
    new CylinderGeometry(1.2, 1.2, 1.3, 40, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, 3.9, 0),
    box(0.5, 0.12, 0.5, 0, 5.16, 0),
  ];
  return woodUV(merge(parts));
}

export function drawerWoodGeometry(): BufferGeometry {
  const f = DRAWER.front;
  return woodUV(merge([
    box(DRAWER.w, DRAWER.h, 0.04, 0, DRAWER.y, f - 0.02),
    box(1.5, 0.03, 1.2, 0, 0.355, f - 0.04 - 0.6),
    box(0.03, 0.36, 1.2, -0.735, 0.52, f - 0.04 - 0.6), box(0.03, 0.36, 1.2, 0.735, 0.52, f - 0.04 - 0.6),
    box(1.5, 0.36, 0.03, 0, 0.52, f - 0.04 - 1.185),
  ]));
}
export const drawerLining = (): BufferGeometry => new BoxGeometry(1.42, 0.3, 1.14).translate(0, 0.55, DRAWER.front - 0.04 - 0.6);
export const drawerHole = (): BufferGeometry => new PlaneGeometry(DRAWER.w, DRAWER.h).translate(0, DRAWER.y, 0.8512);

export function doorGeometry(): BufferGeometry {
  // baked in the clock's space for the continuous grain, then moved so that the origin is the hinge
  return woodUV(box(DOOR.w, DOOR.h, 0.06, 0, DOOR.y, DOOR.z)).translate(-DOOR.hingeX, -DOOR.y, -DOOR.z);
}
export function doorBrassGeometry(): BufferGeometry {
  const hinge = (y: number): BufferGeometry => merge([box(0.3, 0.14, 0.012, -0.15, y, -0.036), new CylinderGeometry(0.035, 0.035, 0.16, 10).translate(0, y, -0.02)]);
  return merge([hinge(0.72), hinge(-0.72), new SphereGeometry(0.05, 12, 8).translate(-1.75, 0.5, -0.06)]);
}
export const escutcheon = (): BufferGeometry => new PlaneGeometry(0.2, 0.4).rotateY(Math.PI).translate(-1.75, -0.12, -0.0345);
export const doorPlate = (): BufferGeometry => new PlaneGeometry(1.5, 0.9).translate(-1.0, 0, 0.0335);

export function rosetteBody(): BufferGeometry { return new CylinderGeometry(ROSETTE_R, ROSETTE_R * 1.04, 0.06, 24, 1, true).rotateX(Math.PI / 2); }
/** A cap disc whose UVs cover cell `i` of the four-cell atlas. */
export function rosetteCap(i: number): BufferGeometry {
  const g = new CircleGeometry(ROSETTE_R, 28).translate(0, 0, 0.0305);
  const uv = g.getAttribute('uv');
  for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / 4);
  return g;
}
export const rosettePos = (i: number): [number, number, number] => [ROSETTE_X[i], ROSETTE_Y, ROSETTE_Z];

export const dialGeometry = (): BufferGeometry => new CircleGeometry(DIAL.r, 72).translate(DIAL.x, DIAL.y, DIAL.z);
export const glassGeometry = (): BufferGeometry => new CircleGeometry(DIAL.r + 0.02, 56).translate(DIAL.x, DIAL.y, DIAL.z + 0.085);
export function trimGeometry(): BufferGeometry {
  return merge([
    new TorusGeometry(0.95, 0.045, 12, 72).translate(DIAL.x, DIAL.y, DIAL.z),
    new TorusGeometry(1.02, 0.02, 8, 72).translate(DIAL.x, DIAL.y, DIAL.z - 0.02),
    box(3.24, 0.03, 1.74, 0, 0.945, 0),                      // brass line under the frieze
    box(2.44, 0.025, 0.02, 0, 1.36, 0.66),                   // line over the rosettes
  ]);
}
export const makerPlate = (): BufferGeometry => new PlaneGeometry(0.9, 0.16).translate(0, 2.35, 0.652);

function handShape(pts: [number, number][]): Shape {
  const s = new Shape();
  const all: [number, number][] = [...pts, ...[...pts].reverse().map(([x, y]): [number, number] => [-x, y])];
  all.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  return s;
}
const hourHand = (): BufferGeometry => new ExtrudeGeometry(handShape([[0.014, -0.1], [0.016, 0.17], [0.056, 0.27], [0.022, 0.37], [0.004, 0.5]]), { depth: 0.014, bevelEnabled: false }).translate(0, 0, -0.007);
const minuteHand = (): BufferGeometry => new ExtrudeGeometry(handShape([[0.011, -0.13], [0.013, 0.46], [0.032, 0.54], [0.012, 0.64], [0.003, 0.78]]), { depth: 0.012, bevelEnabled: false }).translate(0, 0, -0.006);
export const hands = { hour: hourHand, minute: minuteHand };
export const handCap = (): BufferGeometry => merge([new CylinderGeometry(0.06, 0.06, 0.03, 20).rotateX(Math.PI / 2), new SphereGeometry(0.035, 12, 8).translate(0, 0, 0.018)]);

export function movementGeometry(): BufferGeometry { return box(0.9, 0.9, 0.4, 0, 3.55, 0.25); }
export function gearsGeometry(): BufferGeometry {
  const gear = (x: number, y: number, r: number): BufferGeometry => new CylinderGeometry(r, r, 0.03, 24).rotateX(Math.PI / 2).translate(x, y, 0.035);
  return merge([gear(-0.2, 3.75, 0.22), gear(0.2, 3.5, 0.15), gear(-0.05, 3.25, 0.1), gear(0.28, 3.85, 0.08), new CylinderGeometry(0.03, 0.03, 0.06, 8).rotateX(Math.PI / 2).translate(0, 3.55, 0.03)]);
}
/** Rod and bob hang from the origin (the pivot) downwards. */
export function pendulumGeometry(): BufferGeometry {
  return merge([new CylinderGeometry(0.02, 0.02, 1.6, 8).translate(0, -0.8, 0), new CylinderGeometry(0.22, 0.22, 0.05, 32).rotateX(Math.PI / 2).translate(0, -1.6, 0), new CylinderGeometry(0.06, 0.06, 0.07, 14).rotateX(Math.PI / 2).translate(0, -1.6, 0.01)]);
}
export const flapGeometry = (): BufferGeometry => new BoxGeometry(1.3, 0.05, 0.8).translate(0, 0, -0.4);
export const letterGeometry = (): BufferGeometry => new BoxGeometry(0.8, 0.03, 0.5).translate(0, 1.32, -0.15);
export const innerGeometry = (): BufferGeometry => new BoxGeometry(2.23, 2.51, 1.13).translate(0, 2.56, 0);
export const underGeometry = (): BufferGeometry => new PlaneGeometry(3.4, 1.9).rotateX(Math.PI / 2).translate(0, -0.002, 0);

/** The raven: ivory body, head, tail and wings in one mesh; the beak and the eyes apart. */
export function ravenGeometry(): BufferGeometry {
  const body = new SphereGeometry(0.22, 18, 12).scale(1, 0.8, 1.5).rotateX(-0.25).translate(0, 5.4, 0);
  const wing = (s: number): BufferGeometry => new SphereGeometry(0.2, 12, 8).scale(0.32, 0.55, 1.15).rotateZ(s * 0.2).translate(s * 0.17, 5.42, -0.04);
  const head = new SphereGeometry(0.13, 16, 12).translate(0, 5.6, 0.27);
  const tail = new BoxGeometry(0.2, 0.035, 0.34).rotateX(0.35).translate(0, 5.36, -0.42);
  const neck = new SphereGeometry(0.12, 12, 8).scale(1, 1.1, 1).translate(0, 5.52, 0.18);
  const feet = merge([box(0.03, 0.12, 0.03, -0.07, 5.26, 0.02), box(0.03, 0.12, 0.03, 0.07, 5.26, 0.02)]);
  return merge([body, wing(1), wing(-1), head, tail, neck, feet]);
}
export const ravenBeak = (): BufferGeometry => new ConeGeometry(0.05, 0.17, 10).rotateX(Math.PI / 2).translate(0, 5.585, 0.43);
export const ravenEyes = (): BufferGeometry => merge([new SphereGeometry(0.02, 8, 6).translate(-0.085, 5.63, 0.35), new SphereGeometry(0.02, 8, 6).translate(0.085, 5.63, 0.35)]);

/** A bottle lying along x on the tray, its middle at the origin. */
export function bottleGeometry(): { glass: BufferGeometry; band: BufferGeometry; cork: BufferGeometry } {
  const body = new CylinderGeometry(0.13, 0.13, 0.4, 20).rotateZ(Math.PI / 2);
  const shoulder = new CylinderGeometry(0.06, 0.13, 0.1, 20).rotateZ(-Math.PI / 2).translate(0.24, 0, 0);
  const neck = new CylinderGeometry(0.055, 0.055, 0.1, 14).rotateZ(Math.PI / 2).translate(0.34, 0, 0);
  const band = new CylinderGeometry(0.135, 0.135, 0.22, 24, 1, true).rotateZ(Math.PI / 2).translate(-0.03, 0, 0);
  const cork = new CylinderGeometry(0.045, 0.04, 0.07, 12).rotateZ(Math.PI / 2).translate(0.42, 0, 0);
  return { glass: merge([body, shoulder, neck]), band, cork };
}
/** A small brass key lying on the tray, a bone tag on a ring. */
export function keyGeometry(): { brass: BufferGeometry; tag: BufferGeometry } {
  const bow = new TorusGeometry(0.07, 0.018, 8, 20).rotateX(Math.PI / 2).translate(-0.18, 0, 0);
  const shaft = box(0.34, 0.03, 0.03, 0.02, 0, 0);
  const teeth = merge([box(0.03, 0.03, 0.08, 0.15, 0, 0.05), box(0.03, 0.03, 0.06, 0.1, 0, 0.045)]);
  const tag = box(0.16, 0.012, 0.09, -0.34, 0, 0.02);
  return { brass: merge([bow, shaft, teeth]), tag };
}
