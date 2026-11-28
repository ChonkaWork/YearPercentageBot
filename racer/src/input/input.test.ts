import { describe, expect, it } from 'vitest';
import type { InputFrame } from '../shared/types';
import { createInputManager, ease, KEY_EASE_IN, KEY_EASE_OUT, TOUCH_EASE_IN, TOUCH_EASE_OUT } from './inputManager';
import { deadZone, readPad, createPadFrame, type PadLike } from './gamepad';
import { applyKey, createKeyState, keySteerTarget } from './keyboard';
import { foldPointers, hitTest, slideSteer, stageDeltaX, type TouchFlags, type TouchTarget } from './touch';

class FakeWin {
  l = new Map<string, Set<(e: unknown) => void>>();
  addEventListener(t: string, cb: (e: unknown) => void): void {
    if (!this.l.has(t)) this.l.set(t, new Set());
    this.l.get(t)?.add(cb);
  }
  removeEventListener(t: string, cb: (e: unknown) => void): void {
    this.l.get(t)?.delete(cb);
  }
  fire(t: string, e: Record<string, unknown>): { defaultPrevented: boolean } {
    const ev = { target: null, repeat: false, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...e };
    for (const cb of [...(this.l.get(t) ?? [])]) cb(ev);
    return ev;
  }
}

function rig(opts: { pads?: PadLike[]; hasTouch?: boolean } = {}) {
  const win = new FakeWin();
  let t = 0;
  const input = createInputManager(win as unknown as Window, {
    now: () => t,
    getGamepads: () => opts.pads ?? [],
    hasTouch: opts.hasTouch ?? false,
  });
  const frame: InputFrame = { steer: 0, throttle: 0, brake: 0, boost: false };
  const tick = (ms = 1000 / 60): InputFrame => {
    t += ms;
    input.read(frame);
    return frame;
  };
  tick();
  return { win, input, frame, tick, key: (code: string, down: boolean) => win.fire(down ? 'keydown' : 'keyup', { code }) };
}

describe('ease', () => {
  it('moves toward a target at the given rate and clamps', () => {
    expect(ease(0, 1, 0.1, 7, 12)).toBeCloseTo(0.7);
    expect(ease(0.95, 1, 0.1, 7, 12)).toBe(1);
    expect(ease(0.5, 0, 0.02, 7, 12)).toBeCloseTo(0.26);
    expect(ease(0.1, 0, 1, 7, 12)).toBe(0);
    expect(ease(1, -1, 0.1, 7, 12)).toBeCloseTo(0.3);
  });
});

describe('keyboard steering', () => {
  it('ramps at 6/s and returns at 10/s', () => {
    const r = rig();
    r.key('ArrowRight', true);
    for (let i = 0; i < 5; i++) r.tick(1000 / 60);
    expect(r.frame.steer).toBeCloseTo(KEY_EASE_IN * (5 / 60), 5);
    for (let i = 0; i < 30; i++) r.tick(1000 / 60);
    expect(r.frame.steer).toBe(1);
    r.key('ArrowRight', false);
    for (let i = 0; i < 3; i++) r.tick(1000 / 60);
    expect(r.frame.steer).toBeCloseTo(1 - KEY_EASE_OUT * (3 / 60), 5);
    for (let i = 0; i < 10; i++) r.tick(1000 / 60);
    expect(r.frame.steer).toBe(0);
  });
  it('opposite keys cancel', () => {
    const s = createKeyState();
    applyKey(s, 'KeyA', true);
    expect(keySteerTarget(s)).toBe(-1);
    applyKey(s, 'ArrowRight', true);
    expect(keySteerTarget(s)).toBe(0);
    const r = rig();
    r.key('KeyA', true);
    r.key('KeyD', true);
    for (let i = 0; i < 30; i++) r.tick();
    expect(r.frame.steer).toBe(0);
  });
  it('boost is level-triggered and brake/throttle map', () => {
    const r = rig();
    expect(r.tick().boost).toBe(false);
    r.key('Space', true);
    expect(r.tick().boost).toBe(true);
    expect(r.tick().boost).toBe(true);
    r.key('Space', false);
    expect(r.tick().boost).toBe(false);
    r.key('KeyW', true);
    expect(r.tick().throttle).toBe(1);
    r.key('KeyS', true);
    expect(r.tick().brake).toBe(1);
  });
  it('actions fire once per press and can be unsubscribed', () => {
    const r = rig();
    const got: string[] = [];
    const off = r.input.onAction((a) => got.push(a));
    r.key('Escape', true);
    r.win.fire('keydown', { code: 'Escape', repeat: true });
    r.key('KeyF', true);
    r.key('KeyR', true);
    r.key('KeyP', true);
    off();
    r.key('Escape', true);
    expect(got).toEqual(['pause', 'fullscreen', 'retry', 'pause']);
  });
  it('prevents default on game keys only while enabled and ignores typing targets', () => {
    const r = rig();
    expect(r.win.fire('keydown', { code: 'ArrowUp' }).defaultPrevented).toBe(true);
    expect(r.win.fire('keydown', { code: 'KeyZ' }).defaultPrevented).toBe(false);
    expect(r.win.fire('keydown', { code: 'ArrowUp', target: { tagName: 'INPUT' } }).defaultPrevented).toBe(false);
    r.input.setEnabled(false);
    expect(r.win.fire('keydown', { code: 'ArrowUp' }).defaultPrevented).toBe(false);
  });
  it('disabled gives neutral input and clears held keys', () => {
    const r = rig();
    r.key('ArrowRight', true);
    r.key('Space', true);
    r.input.setEnabled(false);
    expect(r.tick()).toMatchObject({ steer: 0, throttle: 0, brake: 0, boost: false });
    r.input.setEnabled(true);
    expect(r.tick()).toMatchObject({ steer: 0, boost: false });
  });
  it('blur releases keys', () => {
    const r = rig();
    r.key('Space', true);
    r.win.fire('blur', {});
    expect(r.tick().boost).toBe(false);
  });
});

describe('touch input', () => {
  it('eases buttons at 7/s and back at 12/s', () => {
    const r = rig();
    r.input.touch.right = true;
    for (let i = 0; i < 6; i++) r.tick(1000 / 60);
    expect(r.frame.steer).toBeCloseTo(TOUCH_EASE_IN * 0.1, 5);
    r.input.touch.right = false;
    r.tick(1000 / 60);
    expect(r.frame.steer).toBeCloseTo(0.7 - TOUCH_EASE_OUT / 60, 5);
  });
  it('slide scheme uses the analog value directly', () => {
    const r = rig();
    r.input.setScheme('slide');
    r.input.touch.slide = -0.4;
    expect(r.tick().steer).toBeCloseTo(-0.4);
    r.input.touch.left = true; // ignored in slide scheme
    r.input.touch.slide = 0;
    expect(r.tick().steer).toBe(0);
  });
  it('auto accelerate: throttle 1 unless braking; gas button otherwise', () => {
    const r = rig({ hasTouch: true });
    r.input.setAutoAccel(true);
    expect(r.tick().throttle).toBe(1);
    r.input.touch.brake = true;
    expect(r.tick()).toMatchObject({ throttle: 0, brake: 1 });
    r.input.touch.brake = false;
    r.input.setAutoAccel(false);
    expect(r.tick().throttle).toBe(0);
    r.input.touch.gas = true;
    expect(r.tick().throttle).toBe(1);
    r.input.touch.boost = true;
    expect(r.tick().boost).toBe(true);
  });
  it('auto accelerate is skipped for keyboard users on touch devices', () => {
    const r = rig({ hasTouch: true });
    r.input.setAutoAccel(true);
    r.key('ArrowLeft', true);
    expect(r.tick().throttle).toBe(0);
    const d = rig({ hasTouch: false });
    d.input.setAutoAccel(true);
    d.key('ArrowLeft', true);
    expect(d.tick().throttle).toBe(1);
  });
});

describe('touch hit testing', () => {
  const left: TouchTarget = { id: 'left', shape: 'rect', x: 100, y: 200, w: 200, h: 200 };
  const right: TouchTarget = { id: 'right', shape: 'rect', x: 320, y: 200, w: 200, h: 200 };
  const boost: TouchTarget = { id: 'boost', shape: 'circle', x: 700, y: 250, w: 200, h: 200 };
  const brake: TouchTarget = { id: 'brake', shape: 'circle', x: 520 + 160, y: 150, w: 100, h: 100 };
  const all = [left, right, boost, brake];
  it('hits inside rects and circles', () => {
    expect(hitTest(all, 150, 300, 0)).toBe('left');
    expect(hitTest(all, 400, 300, 0)).toBe('right');
    expect(hitTest(all, 800, 350, 0)).toBe('boost');
    expect(hitTest(all, 701, 251, 0)).toBeNull(); // bounding box corner, outside the circle
  });
  it('a sliding thumb switches at the middle of the gap', () => {
    expect(hitTest(all, 305, 300, 20)).toBe('left');
    expect(hitTest(all, 315, 300, 20)).toBe('right');
    expect(hitTest(all, 310, 300, 5)).toBeNull(); // 10 px from each, beyond a 5 px slop
  });
  it('slop catches a slightly off thumb but not a far one', () => {
    expect(hitTest(all, 150, 420, 30)).toBe('left');
    expect(hitTest(all, 150, 500, 30)).toBeNull();
  });
  it('folds multiple pointers into touch flags', () => {
    const f: TouchFlags = { left: true, right: false, boost: false, brake: false, gas: false, slide: 0.3 };
    foldPointers(
      [
        { mode: 'hit', target: 'left', slide: 0 },
        { mode: 'hit', target: 'boost', slide: 0 },
        { mode: 'hit', target: null, slide: 0 },
      ],
      f,
    );
    expect(f).toEqual({ left: true, right: false, boost: true, brake: false, gas: false, slide: 0 });
    foldPointers([{ mode: 'pad', target: null, slide: -0.6 }, { mode: 'hit', target: 'brake', slide: 0 }], f);
    expect(f).toMatchObject({ left: false, brake: true, slide: -0.6 });
  });
});

describe('slide scheme maths', () => {
  it('clamp((x - downX) / (0.09 * width), -1, 1)', () => {
    expect(slideSteer(100, 100, 900)).toBe(0);
    expect(slideSteer(140.5, 100, 900)).toBeCloseTo(0.5);
    expect(slideSteer(1000, 100, 900)).toBe(1);
    expect(slideSteer(-1000, 100, 900)).toBe(-1);
    expect(slideSteer(5, 0, 0)).toBe(0);
  });
  it('uses the vertical pointer delta when the stage is rotated', () => {
    expect(stageDeltaX(10, 40, false)).toBe(10);
    expect(stageDeltaX(10, 40, true)).toBe(40);
  });
});

describe('gamepad', () => {
  const mk = (axes: number[], pressed: Record<number, number> = {}, mapping = 'standard'): PadLike => ({
    mapping,
    connected: true,
    axes,
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: (pressed[i] ?? 0) > 0.5, value: pressed[i] ?? 0 })),
  });
  it('dead zone 0.15 rescales to the full range', () => {
    expect(deadZone(0.1)).toBe(0);
    expect(deadZone(-0.15)).toBe(0);
    expect(deadZone(1)).toBe(1);
    expect(deadZone(-1)).toBe(-1);
    expect(deadZone(0.575)).toBeCloseTo(0.5);
  });
  it('maps buttons and ignores non-standard pads', () => {
    const f = createPadFrame();
    expect(readPad(mk([0.5], { 0: 1, 1: 1, 2: 1, 9: 1 }), f)).toBe(true);
    expect(f).toMatchObject({ throttle: 1, brake: 1, boost: true, start: true });
    expect(f.steer).toBeGreaterThan(0);
    readPad(mk([0], { 7: 0.6, 6: 0.4, 5: 1 }), f);
    expect(f).toMatchObject({ throttle: 0.6, brake: 0.4, boost: true });
    expect(readPad(mk([1], { 0: 1 }, ''), f)).toBe(false);
    expect(f).toMatchObject({ steer: 0, throttle: 0 });
  });
  it('is polled in read() and Start emits pause on the rising edge', () => {
    const pads = [mk([-1], { 7: 1 })];
    const r = rig({ pads });
    const got: string[] = [];
    r.input.onAction((a) => got.push(a));
    expect(r.tick()).toMatchObject({ steer: -1, throttle: 1 });
    pads[0] = mk([-1], { 7: 1, 9: 1 });
    r.tick();
    r.tick();
    expect(got).toEqual(['pause']);
  });
});
