// The imperative core of the 3D board: renderer, world, camera rig, gestures, picking, animation, quality fallback. Board3D.tsx is thin React glue.
import { SRGBColorSpace, WebGLRenderer } from 'three';
import type { BoardHandle, BoardProps, CameraMode, CameraState, Cue, Ghost, SceneStats } from './api.ts';
import type { Cell, Seat } from '../shared/types.ts';
import { Animator, planCue, type Shown } from './animate.ts';
import { CameraRig, angleDelta, wrapAngle } from './camera.ts';
import { Gestures } from './gestures.ts';
import { Loop } from './loop.ts';
import { cellPoint as cellPointOf, pick as pickAt, type PickCtx, type PickRect } from './pick.ts';
import { easeInOut } from './tween.ts';
import { World, type Fx } from './world.ts';

export interface EngineHooks { onFail(reason: string): void }

const GFX_KEY = 'towers.gfx';

function gfxSetting(): 'low' | 'high' | 'auto' | 'min' {
  try {
    const q = new URLSearchParams(location.search).get('gfx');
    if (q === 'low' || q === 'high') return q;
    const s = sessionStorage.getItem(GFX_KEY);
    if (s === 'low' || s === 'min' || s === 'high') return s;
  } catch { /* storage may be blocked */ }
  return 'auto';
}

function signature(m: BoardProps['model']): string {
  return JSON.stringify([m.viewer, m.board, m.witches, m.web, m.selected, m.marks, m.ghosts, m.winner]);
}

export class SceneEngine {
  readonly renderer: WebGLRenderer;
  readonly world: World;
  readonly rig: CameraRig;
  readonly loop: Loop;
  readonly canvas: HTMLCanvasElement;
  private gestures: Gestures;
  private animator: Animator;
  private fx: Fx;
  private props!: BoardProps;
  private model: BoardProps['model'] | null = null;
  private lastCueId: number | null = null;
  private sig = '';
  private reduced = false;
  private cancelCam: (() => void) | null = null;
  private camGoal: { az: number; pol: number } | null = null;
  private ro: ResizeObserver;
  private disposed = false;
  private lostTimer = 0;
  private pixelRatio = 1;
  private samples: number[] = [];
  private gfxForced = false;
  private busy = false;
  private pickCtx: PickCtx;
  private witchFlags: boolean[] = new Array(25).fill(false);
  private actionable: boolean[] = new Array(25).fill(false);
  private rect: PickRect = { left: 0, top: 0, width: 1, height: 1 };

  constructor(private host: HTMLElement, private hooks: EngineHooks) {
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';
    this.canvas.setAttribute('data-testid', 'board-canvas');
    this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = SRGBColorSpace;
    host.appendChild(this.canvas);

    this.loop = new Loop(() => this.renderFrame());
    this.fx = { tweens: this.loop.tweens, invalidate: () => this.loop.invalidate(), dur: (ms) => (this.reduced ? 0 : ms) };
    this.world = new World(0, this.fx);
    this.rig = new CameraRig(0);
    this.animator = new Animator(this.world, this.fx);
    this.pickCtx = { levels: this.world.levels, witch: this.witchFlags, actionable: this.actionable };

    // quality
    const g = gfxSetting();
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    if (g === 'low' || g === 'min') { this.world.setShadows(false); this.pixelRatio = 1; }
    else if (g === 'high') this.gfxForced = true;
    if (g === 'high' || g === 'low') this.gfxForced = true;
    if (g === 'min') this.pixelRatio = 1;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.world.configureRenderer(this.renderer);
    this.loop.onSample = (dt) => this.sample(dt);
    if (!this.gfxForced && g === 'auto') this.loop.keepFrames = 14;

    this.gestures = new Gestures(this.canvas, this.rig, {
      invalidate: () => this.loop.invalidate(),
      onTap: (x, y) => this.tap(x, y),
      grab: () => {
        if (this.cancelCam) {
          this.cancelCam(); this.cancelCam = null;
          // grabbing the camera on its way to the top view must not leave it tilted: the top view has no free orbit
          if (this.rig.mode === 'top' && this.camGoal) { this.rig.az = this.camGoal.az; this.rig.pol = this.camGoal.pol; this.rig.apply(); this.loop.invalidate(); }
        }
        this.gestures.stop();
      },
    });
    this.loop.step = this.gestures.step;

    this.canvas.addEventListener('webglcontextlost', this.lost);
    this.canvas.addEventListener('webglcontextrestored', this.restored);
    document.addEventListener('visibilitychange', this.visible);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
  }

  // ---------- props
  update(props: BoardProps): void {
    if (this.disposed) return;
    const first = !this.props;
    this.props = props;
    this.reduced = props.reducedMotion;
    const m = props.model;
    // A parent may re-render with an equal model: do nothing then, so that the scene can idle.
    const sig = signature(m);
    const modelSame = !first && sig === this.sig;
    this.sig = sig;
    if (first || m.viewer !== this.rig.viewer) {
      this.rig.viewer = m.viewer as Seat;
      this.world.setViewer(m.viewer as Seat);
      this.rig.reset();
      if (props.camera === 'top') this.enterTopNow();
      this.loop.invalidate();
    }
    if (props.camera !== this.rig.mode) this.switchMode(props.camera, !first);

    const cue = props.cue;
    if (cue && cue.id !== this.lastCueId && this.model) {
      this.lastCueId = cue.id;
      this.playCue(cue, m);
    } else {
      if (cue) this.lastCueId = cue.id;
      if (!modelSame) {
        if (this.animator.playing) this.finishCue();
        this.applyModel(m);
      }
    }
    this.world.setNumbersVisible(this.rig.mode === 'top');
  }

  private shown(): Shown {
    const w = this.model ? this.model.witches : ([[-1, -1], [-1, -1]] as [[Cell, Cell], [Cell, Cell]]);
    return { levels: this.world.levels, witches: w, ghosts: this.model ? this.model.ghosts : [] };
  }

  private playCue(cue: Cue, m: BoardProps['model']): void {
    if (this.animator.playing) this.finishCue();
    const ops = planCue(this.shown(), cue, m);
    if (!ops) { this.applyModel(m); return; }
    this.setBusy(true);
    // the model's marks and ghosts wait until the cue has played; webs fade when it is over
    this.model = m;
    this.world.setWebs(m.web);
    this.animator.play(ops, () => {
      this.applyModel(m);
      this.setBusy(false);
    });
    this.loop.invalidate();
  }

  private finishCue(): void {
    this.animator.cancel();
    this.setBusy(false);
  }

  private setBusy(b: boolean): void {
    if (this.busy === b) return;
    this.busy = b;
    this.props?.onBusy?.(b);
  }

  /** Snap the world to the model. */
  private applyModel(m: BoardProps['model']): void {
    this.model = m;
    const w = this.world;
    w.setLevels(m.board);
    const sel = m.selected;
    const hidden = m.winner;
    w.placeWitches(m.witches, sel, hidden && !this.animator.playing ? hidden : null);
    w.setGhosts(m.ghosts);
    const selCell = sel ? m.witches[sel.seat][sel.w] : -1;
    w.setMarks(m.marks, sel, selCell);
    w.setWebs(m.web);
    this.updatePickCtx();
    this.loop.invalidate();
  }

  private updatePickCtx(): void {
    const m = this.model;
    this.witchFlags.fill(false); this.actionable.fill(false);
    if (!m) return;
    for (let s = 0; s < 2; s++) for (let i = 0; i < 2; i++) {
      const c = m.witches[s][i];
      if (c >= 0 && !(m.winner && m.winner.seat === s && m.winner.w === i)) this.witchFlags[c] = true;
    }
    for (const g of m.ghosts as Ghost[]) if (g.kind === 'witch') this.witchFlags[g.cell] = true;
    for (const k of m.marks) if (k.kind !== 'last') this.actionable[k.cell] = true;
  }

  // ---------- camera
  private switchMode(mode: CameraMode, animate: boolean): void {
    const r = this.rig;
    if (mode === r.mode) return;
    this.cancelCam?.();
    if (mode === 'top') {
      r.saved = { az: r.az, pol: r.pol, zoom: r.zoom };
      r.mode = 'top';
      const t = r.topAngles();
      this.tweenCamera(t.az, t.pol, 1, animate);
    } else {
      r.mode = 'orbit';
      this.tweenCamera(r.saved.az, r.saved.pol, r.saved.zoom, animate);
    }
    this.world.setNumbersVisible(mode === 'top');
  }
  private enterTopNow(): void {
    const r = this.rig;
    r.saved = { az: r.az, pol: r.pol, zoom: r.zoom };
    r.mode = 'top';
    const t = r.topAngles();
    r.az = t.az; r.pol = t.pol; r.zoom = 1; r.apply();
  }
  private tweenCamera(az: number, pol: number, zoom: number, animate: boolean): void {
    const r = this.rig;
    const a0 = r.az, p0 = r.pol, z0 = r.zoom;
    this.camGoal = { az, pol };
    const da = angleDelta(a0, az);
    const ms = animate ? (this.reduced ? 150 : 350) : 0;
    this.cancelCam = this.loop.tweens.add(ms, easeInOut, (k) => {
      r.az = wrapAngle(a0 + da * k); r.pol = p0 + (pol - p0) * k; r.zoom = z0 + (zoom - z0) * k;
      r.apply(); this.loop.invalidate();
    }, () => { this.cancelCam = null; });
    this.loop.invalidate();
  }
  resetView(): void {
    const r = this.rig;
    this.cancelCam?.();
    if (r.mode === 'top') { const t = r.topAngles(); this.tweenCamera(t.az, t.pol, 1, true); }
    else {
      const a = (r.viewer === 1 ? Math.PI : 0);
      r.saved = { az: a, pol: (50 * Math.PI) / 180, zoom: 1 };
      this.tweenCamera(a, (50 * Math.PI) / 180, 1, true);
    }
  }
  setCamera(c: Partial<CameraState>): void {
    const r = this.rig;
    this.cancelCam?.(); this.cancelCam = null;
    if (c.mode && c.mode !== r.mode) {
      if (c.mode === 'top') { r.saved = { az: r.az, pol: r.pol, zoom: r.zoom }; r.mode = 'top'; const t = r.topAngles(); r.az = t.az; r.pol = t.pol; }
      else { r.mode = 'orbit'; r.az = r.saved.az; r.pol = r.saved.pol; r.zoom = r.saved.zoom; }
      this.world.setNumbersVisible(c.mode === 'top');
      const { mode: _m, ...rest } = c; void _m;
      r.set(rest);
    } else r.set(c);
    this.loop.invalidate();
  }

  // ---------- picking
  private measure(): PickRect {
    const b = this.canvas.getBoundingClientRect();
    this.rect.left = b.left; this.rect.top = b.top; this.rect.width = b.width || 1; this.rect.height = b.height || 1;
    return this.rect;
  }
  private syncWitchFlags(): void {
    // witches in motion are still picked by the cell they belong to in the model
    this.updatePickCtx();
  }
  pick(x: number, y: number): { cell: Cell; exact: boolean } | null {
    this.syncWitchFlags();
    return pickAt(x, y, this.rig.cam, this.measure(), this.pickCtx);
  }
  cellPoint(cell: Cell): { x: number; y: number } | null {
    this.syncWitchFlags();
    return cellPointOf(cell, this.rig.cam, this.measure(), this.pickCtx);
  }
  private tap(x: number, y: number): void {
    const p = this.pick(x, y);
    if (p) this.props?.onTap(p.cell, p.exact);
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
    if (this.gfxForced || this.samples.length >= 12 && this.loop.keepFrames === 0) return;
    this.samples.push(dt);
    if (this.samples.length < 14) return;
    const s = this.samples.slice(2, 14).sort((a, b) => a - b);
    const med = (s[5] + s[6]) / 2;
    this.gfxForced = true;
    let decision = 'high';
    if (med > 22) { this.world.setShadows(false); this.world.configureRenderer(this.renderer); decision = 'low'; }
    if (med > 30) { this.pixelRatio = 1; this.resize(); decision = 'min'; }
    try { sessionStorage.setItem(GFX_KEY, decision); } catch { /* ignore */ }
    this.loop.invalidate();
  }

  stats(): SceneStats {
    const i = this.renderer.info.render;
    return { kind: '3d', frames: this.loop.frames, drawCalls: i.calls, triangles: i.triangles, lastFrameMs: this.loop.lastFrameMs, idle: this.loop.idle, shadows: this.world.shadows, pixelRatio: this.pixelRatio };
  }

  handle(): BoardHandle {
    return {
      kind: '3d',
      resetView: () => this.resetView(),
      cellPoint: (c) => this.cellPoint(c),
      pick: (x, y) => this.pick(x, y),
      camera: () => this.rig.state(),
      setCamera: (c) => this.setCamera(c),
      stats: () => this.stats(),
    };
  }

  // ---------- lifecycle
  private visible = (): void => { if (document.visibilityState === 'visible') this.loop.invalidate(); };
  private lost = (e: Event): void => {
    e.preventDefault();
    window.clearTimeout(this.lostTimer);
    this.lostTimer = window.setTimeout(() => { if (!this.disposed) this.hooks.onFail('webglcontextlost'); }, 2000);
  };
  private restored = (): void => {
    window.clearTimeout(this.lostTimer);
    this.world.setShadows(this.world.shadows);
    this.loop.invalidate();
  };

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.clearTimeout(this.lostTimer);
    this.animator.cancel();
    this.loop.dispose();
    this.gestures.dispose();
    this.ro.disconnect();
    document.removeEventListener('visibilitychange', this.visible);
    this.canvas.removeEventListener('webglcontextlost', this.lost);
    this.canvas.removeEventListener('webglcontextrestored', this.restored);
    this.world.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
