import { describe, expect, it } from 'vitest';
import { PerspectiveCamera } from 'three';
import type { PartId } from './api';
import { CameraRig, BACK, FRONT, TILTED } from './camera';
import { DOOR, DRAWER } from './layout';
import { hitPoint, partPoint, pickPart, type PickCtx, type PickRect } from './pick';

const RECT: PickRect = { left: 0, top: 0, width: 360, height: 480 };
const ALL: PartId[] = ['dial', 'rosette0', 'rosette1', 'rosette2', 'rosette3', 'drawer', 'backdoor', 'plate', 'bflap', 'letter', 'under'];

const base = (o: Partial<PickCtx> = {}): PickCtx => ({ tilt: 0, doorAngle: 0, drawerOff: 0, backOpen: false, tilted: false, drawerOpen: false, bFlap: 'shut', ...o });
function rig(v: { azimuth: number; polar: number; target?: [number, number, number]; distance?: number }): PerspectiveCamera {
  const r = new CameraRig();
  r.resize(RECT.width, RECT.height);
  r.set({ azimuth: v.azimuth, polar: v.polar, distance: v.distance ?? 11.5, target: v.target ?? [0, 2.6, 0] });
  return r.cam;
}
const front = (): PerspectiveCamera => rig(FRONT);
const back = (): PerspectiveCamera => rig(BACK);
const backHigh = (): PerspectiveCamera => rig({ azimuth: 205 * Math.PI / 180, polar: 50 * Math.PI / 180, distance: 7, target: [0, 2.3, 0] });
const pickAt = (cam: PerspectiveCamera, p: { x: number; y: number } | null, c: PickCtx): PartId | null => (p ? pickPart(cam, RECT, p.x, p.y, c) : null);

describe('picking, from the front', () => {
  it('every part visible from the front is picked at its own point', () => {
    const cam = front();
    const c = base();
    for (const part of ['dial', 'rosette0', 'rosette1', 'rosette2', 'rosette3', 'drawer', 'backdoor'] as PartId[]) {
      const p = partPoint(cam, RECT, part, c);
      if (part === 'backdoor') { expect(p).toBeNull(); continue; }
      expect(p, part).not.toBeNull();
      expect(pickAt(cam, p, c), part).toBe(part);
    }
  });
  it('the dial is a disc and the rosettes are told apart', () => {
    const cam = front();
    const c = base();
    const d = partPoint(cam, RECT, 'dial', c)!;
    expect(pickPart(cam, RECT, d.x, d.y, c)).toBe('dial');
    const rs = [0, 1, 2, 3].map((i) => partPoint(cam, RECT, `rosette${i}` as PartId, c)!);
    expect(rs[0].x).toBeLessThan(rs[1].x);
    expect(rs[2].x).toBeLessThan(rs[3].x);
    for (let i = 0; i < 4; i++) expect(pickPart(cam, RECT, rs[i].x, rs[i].y, c)).toBe(`rosette${i}`);
  });
  it('empty wood far from any part picks nothing, the assist radius takes a near miss', () => {
    const cam = front();
    const c = base();
    expect(pickPart(cam, RECT, 4, 4, c)).toBeNull();
    const r0 = partPoint(cam, RECT, 'rosette0', c)!;
    // a few pixels off the rosette disc: the assist still names it
    expect(pickPart(cam, RECT, r0.x + 12, r0.y + 14, c)).toBe('rosette0');
    expect(pickPart(cam, RECT, r0.x + 60, r0.y - 90, c)).not.toBe('rosette0');
  });
  it('nothing through the closed door, nothing of the inside', () => {
    const cam = back();
    const c = base();
    for (const part of ['bflap', 'letter', 'plate'] as PartId[]) expect(partPoint(cam, RECT, part, c), part).toBeNull();
    const d = partPoint(cam, RECT, 'backdoor', c)!;
    expect(pickPart(cam, RECT, d.x, d.y, c)).toBe('backdoor');
    // front parts cannot be hit from behind
    expect(partPoint(cam, RECT, 'dial', c)).toBeNull();
    expect(partPoint(cam, RECT, 'rosette1', c)).toBeNull();
  });
});

describe('picking the open back', () => {
  const open = (o: Partial<PickCtx> = {}): PickCtx => base({ backOpen: true, doorAngle: DOOR.open, ...o });
  it('the plate and the flap are picked from behind, the letter only when the flap is open', () => {
    const cam = backHigh();
    const c = open();
    expect(pickAt(cam, partPoint(cam, RECT, 'bflap', c), c)).toBe('bflap');
    expect(pickAt(cam, partPoint(cam, RECT, 'backdoor', c), c)).toBe('backdoor');
    expect(partPoint(cam, RECT, 'letter', c)).toBeNull();
    const c2 = open({ bFlap: 'open' });
    expect(partPoint(cam, RECT, 'bflap', c2)).toBeNull();
    expect(pickAt(cam, partPoint(cam, RECT, 'letter', c2), c2)).toBe('letter');
  });
  it('the plate is on the inner face of the open door and needs backOpen', () => {
    const cam = rig({ azimuth: 250 * Math.PI / 180, polar: 80 * Math.PI / 180, distance: 6, target: [1.4, 2.6, -1.2] });
    const c = open();
    expect(pickAt(cam, partPoint(cam, RECT, 'plate', c), c)).toBe('plate');
    expect(partPoint(cam, RECT, 'plate', base({ doorAngle: DOOR.open }))).toBeNull();
  });
  it('the floor parts cannot be reached from the front even with the door open', () => {
    const cam = front();
    const c = open();
    expect(partPoint(cam, RECT, 'bflap', c)).toBeNull();
    for (let y = 0; y < RECT.height; y += 8) for (let x = 0; x < RECT.width; x += 8) expect(['bflap', 'letter']).not.toContain(pickPart(cam, RECT, x, y, c));
  });
});

describe('the drawer', () => {
  it('the front rect shuts, the tray top is picked once the drawer is out', () => {
    const cam = rig({ azimuth: 20 * Math.PI / 180, polar: 55 * Math.PI / 180, distance: 8, target: [0, 1.2, 0.8] });
    const c = base({ drawerOpen: true, drawerOff: DRAWER.travel });
    const p = partPoint(cam, RECT, 'drawer', c)!;
    expect(pickAt(cam, p, c)).toBe('drawer');
    const closed = base();
    expect(pickAt(cam, partPoint(cam, RECT, 'drawer', closed), closed)).toBe('drawer');
  });
});

describe('tilted', () => {
  it('only the underside can be picked, and it can be picked', () => {
    const cam = rig(TILTED);
    const c = base({ tilt: 1, tilted: true });
    for (const part of ALL) {
      const p = partPoint(cam, RECT, part, c);
      if (part === 'under') { expect(p).not.toBeNull(); expect(pickAt(cam, p, c)).toBe('under'); } else expect(p, part).toBeNull();
    }
    for (let y = 0; y < RECT.height; y += 12) for (let x = 0; x < RECT.width; x += 12) expect([null, 'under']).toContain(pickPart(cam, RECT, x, y, c));
  });
  it('the underside is not a part of the standing clock', () => {
    const cam = front();
    expect(partPoint(cam, RECT, 'under', base())).toBeNull();
  });
  it('a hit point is on the part', () => {
    const cam = front();
    const c = base();
    const d = partPoint(cam, RECT, 'dial', c)!;
    const w = hitPoint(cam, RECT, d.x, d.y, c)!;
    expect(w.z).toBeCloseTo(0.7, 3);
    expect(hitPoint(cam, RECT, 2, 2, c)).toBeNull();
  });
});
