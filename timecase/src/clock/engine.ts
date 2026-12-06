// The imperative core of the 3D clock: renderer, world, camera rig, gestures, picking, tweens, quality fallback (docs/PLAN.md 5.5, 5.6, 5.8).
// Clock3D.tsx is thin React glue. Nothing renders unless something changed: `stats().idle` is true at rest.
import { ACESFilmicToneMapping, PMREMGenerator, SRGBColorSpace, Vector3, WebGLRenderer, type Texture } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CameraState, ClockHandle, ClockModel, ClockProps, PartId, SceneStats } from './api';
import { BACK, BACK_OPEN, CameraRig, DRAWER_VIEW, HANDS_VIEW, FRONT, TILTED, focusDistance, angleDelta, clampDist, defaultDistance, wrapAngle } from './camera';
import { Gestures } from './gestures';
import { Loop } from './loop';
import { hitPoint, partPoint, pickPart, type PickRect } from './pick';
import { recallHands } from './memory';
import { ensureFonts } from './textures';
import { easeInOut } from './tween';
import { ClockWorld, type Fx } from './world';

export interface EngineHooks { onFail(reason: string): void }
/** The handle plus what the debug API and the glue need. */
export interface EngineHandle extends ClockHandle { press(part: PartId): void }

const GFX_KEY = 'timecase.gfx';
const DOUBLE_TAP_MS = 300;

function gfxSetting(): 'low' | 'high' | 'auto' | 'min' {
  try {
    const q = new URLSearchParams(location.search).get('gfx');
    if (q === 'low' || q === 'high') return q;
    const s = sessionStorage.getItem(GFX_KEY);
    if (s === 'low' || s === 'min' || s === 'high') return s;
  } catch { /* storage may be blocked */ }
  return 'auto';
}

const sig = (m: ClockModel): string => JSON.stringify([m.side, m.hands, m.preview, m.signs, m.rosettes, m.drawer, m.drawerOpen, m.drawerItem, m.keyInDrawer, m.backOpen, m.bFlap, m.tilted, m.inscriptions]);

export class ClockEngine {
  readonly renderer: WebGLRenderer;
  world!: ClockWorld;
  readonly rig = new CameraRig();
  readonly loop: Loop;
  readonly canvas: HTMLCanvasElement;
  private gestures: Gestures;
  private props!: ClockProps;
  private reduced = false;
  private sig = '';
  private cancelCam: (() => void) | null = null;
  private ro: ResizeObserver;
  private disposed = false;
  private lostTimer = 0;
  private pixelRatio = 1;
  private samples: number[] = [];
  private gfxForced = false;
  private rect: PickRect = { left: 0, top: 0, width: 1, height: 1 };
  private pending: { t: number; x: number; y: number; timer: number } | null = null;
  private beforeTilt: CameraState | null = null;
  private beforeHands: CameraState | null = null;
  private beforeDrawer: CameraState | null = null;
  private fontWatch = false;
  private worlds = new Map<ClockModel['side'], ClockWorld>();
  private env: Texture | null = null;
  private fx!: Fx;

  constructor(private host: HTMLElement, side: ClockModel['side'], private hooks: EngineHooks) {
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';
    this.canvas.setAttribute('data-testid', 'clock-canvas');
    // MSAA only on screens that are not already dense: at a pixel ratio of 2 the edges are fine and the multisampling is the dearest part of a frame
    this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: (window.devicePixelRatio || 1) < 1.75, alpha: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.setClearColor(0x000000, 0);
    host.appendChild(this.canvas);

    this.loop = new Loop(() => this.renderFrame());
    this.fx = { tweens: this.loop.tweens, invalidate: () => this.loop.invalidate(), dur: (ms: number) => (this.reduced ? 0 : ms) };
    // reflections: a small neutral room, shared by both times
    const pm = new PMREMGenerator(this.renderer);
    const env = new RoomEnvironment();
    this.env = pm.fromScene(env, 0.04).texture;
    env.traverse((o) => { const me = o as { geometry?: { dispose(): void }; material?: { dispose(): void } }; me.geometry?.dispose(); me.material?.dispose(); });
    pm.dispose();
    this.useWorld(side);

    const g = gfxSetting();
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    if (g === 'low' || g === 'min') this.pixelRatio = 1;
    if (g === 'high' || g === 'low') this.gfxForced = true;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.loop.onSample = (dt) => this.sample(dt);
    if (!this.gfxForced && g === 'auto') this.loop.keepFrames = 14;

    this.gestures = new Gestures(this.canvas, this.rig, {
      invalidate: () => this.loop.invalidate(),
      onTap: (x, y) => this.tap(x, y),
      grab: () => { if (this.cancelCam) { this.cancelCam(); this.cancelCam = null; } this.gestures.stop(); },
    });
    this.loop.step = this.gestures.step;

    this.canvas.addEventListener('webglcontextlost', this.lost);
    this.canvas.addEventListener('webglcontextrestored', this.restored);
    document.addEventListener('visibilitychange', this.visible);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.rig.dist = defaultDistance(this.rig.aspect);
    this.rig.apply();
  }

  // ---------- props

  /** The world of a side is built the first time it is needed and kept: switching sides (one device, two seats) costs nothing the second time. */
  private useWorld(side: ClockModel['side']): void {
    let w = this.worlds.get(side);
    if (!w) {
      w = new ClockWorld(side, this.fx);
      w.setEnvironment(this.env);
      this.worlds.set(side, w);
    }
    this.world = w;
    this.renderer.toneMappingExposure = side === 'past' ? 1.05 : 1.0;
  }

  update(props: ClockProps): void {
    if (this.disposed) return;
    const first = !this.props;
    let prev: ClockModel | null = this.props?.model ?? null;
    this.props = props;
    this.reduced = props.reducedMotion;
    const m = props.model;
    const s = sig(m);
    if (!first && s === this.sig) return;                   // an equal model from a parent that re-rendered: nothing to do, so the scene can idle
    this.sig = s;
    if (prev && prev.side !== m.side) {
      // the other seat of a one-device game: the other clock, from the default view
      this.cancelCam?.(); this.cancelCam = null;
      this.beforeTilt = this.beforeHands = this.beforeDrawer = null;
      this.useWorld(m.side);
      this.rig.set({ azimuth: FRONT.azimuth, polar: FRONT.polar, distance: defaultDistance(this.rig.aspect), target: FRONT.target });
      prev = null;
    }
    const fresh = this.world.model === null;
    if (fresh) {
      // the hands move from where this player last saw them
      const mem = recallHands(m.side);
      if (mem && (mem.h !== m.hands.h || mem.m !== m.hands.m)) this.world.apply({ ...m, hands: mem, preview: null }, false);
    }
    this.world.apply(m, true);
    if (!this.fontWatch) {
      this.fontWatch = true;
      void ensureFonts().then(() => { if (!this.disposed) { for (const w of this.worlds.values()) w.refreshTexts(); this.loop.invalidate(); } });
    }
    if (fresh && m.tilted) this.rig.set(TILTED);
    if (prev) this.cameraFor(prev, m);
    this.loop.invalidate();
  }

  /** The camera follows the ui state: the tilt looks at the underside, an open door looks into the case. */
  private cameraFor(prev: ClockModel, m: ClockModel): void {
    const back = (b: CameraState | null): CameraState => b ?? { azimuth: FRONT.azimuth, polar: FRONT.polar, distance: defaultDistance(this.rig.aspect), target: FRONT.target };
    if (m.tilted !== prev.tilted) {
      if (m.tilted) {
        this.beforeTilt = this.rig.state();
        this.tweenCamera(TILTED, 500);
      } else {
        const b = back(this.beforeTilt);
        this.beforeTilt = null;
        this.tweenCamera(b, 500);
      }
      return;
    }
    // the hands sheet covers the lower part of the screen: the dial goes up into the free part, and back when the sheet closes
    if ((m.preview !== null) !== (prev.preview !== null)) {
      if (m.preview !== null) { this.beforeHands = this.rig.state(); this.tweenCamera(HANDS_VIEW, 400); }
      else { const b = this.beforeHands; this.beforeHands = null; if (b) this.tweenCamera(b, 400); }
      return;
    }
    if (m.drawerOpen !== prev.drawerOpen) {
      if (m.drawerOpen) { this.beforeDrawer = this.rig.state(); this.tweenCamera(DRAWER_VIEW, 400); }
      else { const b = this.beforeDrawer; this.beforeDrawer = null; if (b) this.tweenCamera(b, 400); }
      return;
    }
    if (m.backOpen && !prev.backOpen) {
      // from behind: lift the view so that the floor of the case shows through the opening
      if (Math.cos(this.rig.az - BACK.azimuth) > 0.2) this.tweenCamera(BACK_OPEN, 450);
    }
  }

  // ---------- camera

  tweenCamera(to: Partial<CameraState>, ms: number): void {
    const r = this.rig;
    this.cancelCam?.();
    const a0 = r.az, p0 = r.pol, d0 = r.dist, t0 = r.target.clone();
    const da = to.azimuth !== undefined ? angleDelta(a0, to.azimuth) : 0;
    const p1 = to.polar ?? p0, d1 = to.distance !== undefined ? clampDist(to.distance) : d0;
    const t1 = to.target ? new Vector3(...to.target) : t0.clone();
    const dur = this.reduced ? 0 : ms;
    this.cancelCam = this.loop.tweens.add(dur, easeInOut, (k) => {
      r.az = wrapAngle(a0 + da * k); r.pol = p0 + (p1 - p0) * k; r.dist = d0 + (d1 - d0) * k;
      r.target.lerpVectors(t0, t1, k);
      r.clampTarget();
      r.apply();
      this.loop.invalidate();
    }, () => { this.cancelCam = null; });
    this.loop.invalidate();
  }

  resetView(which: 'front' | 'back'): void {
    const v = which === 'back' ? BACK : FRONT;
    const open = which === 'back' && this.props?.model.backOpen;
    if (open) this.tweenCamera(BACK_OPEN, 350);
    else this.tweenCamera({ azimuth: v.azimuth, polar: v.polar, distance: defaultDistance(this.rig.aspect), target: v.target }, 350);
  }

  setCamera(c: Partial<CameraState>): void {
    this.cancelCam?.(); this.cancelCam = null;
    this.rig.set(c);
    this.loop.invalidate();
  }

  // ---------- picking and taps

  private measure(): PickRect {
    const b = this.canvas.getBoundingClientRect();
    this.rect.left = b.left; this.rect.top = b.top; this.rect.width = b.width || 1; this.rect.height = b.height || 1;
    return this.rect;
  }
  pick(x: number, y: number): PartId | null { return pickPart(this.rig.cam, this.measure(), x, y, this.world.pickCtx()); }
  partPoint(part: PartId): { x: number; y: number } | null { return partPoint(this.rig.cam, this.measure(), part, this.world.pickCtx()); }

  /** Visual and logical press of a part: a rosette plays its press, then `onTap` runs. */
  firePart(part: PartId): void {
    if (part.startsWith('rosette')) this.world.press(Number(part.slice(7)));
    this.props?.onTap(part);
  }

  private tap(x: number, y: number): void {
    const now = performance.now();
    const p = this.pending;
    if (p && now - p.t < DOUBLE_TAP_MS && Math.hypot(x - p.x, y - p.y) < 44) {
      window.clearTimeout(p.timer);
      this.pending = null;
      this.focus(x, y);
      return;
    }
    const part = this.pick(x, y);
    // a rosette answers at once (four quick presses are a code, not a double tap); any other tap waits for a possible second one
    if (part && part.startsWith('rosette')) { this.firePart(part); return; }
    const timer = window.setTimeout(() => { this.pending = null; if (part && !this.disposed) this.firePart(part); }, DOUBLE_TAP_MS);
    this.pending = { t: now, x, y, timer };
  }

  /** Double tap: look at the point; when already close, back to the default view. */
  focus(x: number, y: number): void {
    const fd = focusDistance(this.rig.aspect);
    if (this.rig.dist < fd + 0.9) { this.resetView('front'); return; }
    const rect = this.measure();
    let p = hitPoint(this.rig.cam, rect, x, y, this.world.pickCtx());
    if (!p) {
      // no part there: the point of the plane through the target that faces the camera
      const o = new Vector3().setFromMatrixPosition(this.rig.cam.matrixWorld);
      const d = new Vector3((x - rect.left) / rect.width * 2 - 1, -((y - rect.top) / rect.height * 2 - 1), 0.5).unproject(this.rig.cam).sub(o).normalize();
      const n = new Vector3().subVectors(this.rig.cam.position, this.rig.target).normalize();
      const den = d.dot(n);
      p = Math.abs(den) > 1e-6 ? o.addScaledVector(d, this.rig.target.clone().sub(o).dot(n) / den) : this.rig.target.clone();
    }
    this.tweenCamera({ target: [p.x, p.y, p.z], distance: fd }, 350);
  }

  // ---------- size, frames, quality

  private resize(): void {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.rig.resize(w, h);
    this.loop.invalidate();
  }
  private renderFrame(): void {
    if (this.disposed) return;
    this.renderer.render(this.world.scene, this.rig.cam);
  }
  private sample(dt: number): void {
    if (this.gfxForced || (this.samples.length >= 12 && this.loop.keepFrames === 0)) return;
    this.samples.push(dt);
    if (this.samples.length < 14) return;
    const s = this.samples.slice(2, 14).sort((a, b) => a - b);
    const med = (s[5] + s[6]) / 2;
    this.gfxForced = true;
    let decision = 'high';
    if (med > 24) { this.pixelRatio = Math.min(this.pixelRatio, 1.5); this.resize(); decision = 'low'; }
    if (med > 34) { this.pixelRatio = 1; this.resize(); decision = 'min'; }
    try { sessionStorage.setItem(GFX_KEY, decision); } catch { /* ignore */ }
    this.loop.invalidate();
  }

  stats(): SceneStats {
    const i = this.renderer.info.render;
    return { kind: '3d', frames: this.loop.frames, drawCalls: i.calls, triangles: i.triangles, lastFrameMs: this.loop.lastFrameMs, idle: this.loop.idle, pixelRatio: this.pixelRatio };
  }

  handle(): EngineHandle {
    return {
      kind: '3d',
      resetView: (w) => this.resetView(w),
      partPoint: (p) => this.partPoint(p),
      pick: (x, y) => this.pick(x, y),
      camera: () => this.rig.state(),
      setCamera: (c) => this.setCamera(c),
      stats: () => this.stats(),
      press: (p) => this.firePart(p),
    };
  }

  // ---------- lifecycle

  private visible = (): void => { if (document.visibilityState === 'visible') this.loop.invalidate(); };
  private lost = (e: Event): void => {
    e.preventDefault();
    window.clearTimeout(this.lostTimer);
    this.lostTimer = window.setTimeout(() => { if (!this.disposed) this.hooks.onFail('webglcontextlost'); }, 2000);
  };
  private restored = (): void => { window.clearTimeout(this.lostTimer); this.loop.invalidate(); };

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.clearTimeout(this.lostTimer);
    if (this.pending) window.clearTimeout(this.pending.timer);
    this.loop.dispose();
    this.gestures.dispose();
    this.ro.disconnect();
    document.removeEventListener('visibilitychange', this.visible);
    this.canvas.removeEventListener('webglcontextlost', this.lost);
    this.canvas.removeEventListener('webglcontextrestored', this.restored);
    for (const w of this.worlds.values()) w.dispose();
    this.env?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
