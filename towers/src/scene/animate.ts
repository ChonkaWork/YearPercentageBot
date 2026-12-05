// Cue planning and playing (docs/PLAN.md 5.8). `planCue` is pure: it diffs a cue against what is shown and returns the steps that still
// need an animation, or null when the cue does not lead from what is shown to the model (then the scene just snaps).
import type { Cell, Seat, StepDone } from '../shared/types.ts';
import type { Ghost } from './api.ts';
import { TOP, cellX, cellZ, floorsOf, surfaceY } from './layout.ts';
import { easeIn, easeInOut, easeOutBack, easeOutBounce, easeOutCubic, linear } from './tween.ts';
import type { Fx, World } from './world.ts';

export interface Shown { levels: ArrayLike<number>; witches: [[Cell, Cell], [Cell, Cell]]; ghosts: Ghost[] }
export interface Target { board: ArrayLike<number>; witches: [[Cell, Cell], [Cell, Cell]]; winner: { seat: Seat; w: number } | null }

export type AnimOp =
  | { op: 'place'; seat: Seat; w: number; to: Cell }
  | { op: 'move'; seat: Seat; w: number; from: Cell; to: Cell; fromLevel: number; toLevel: number; jump: boolean }
  | { op: 'build'; seat: Seat; w: number; at: Cell; level: number; self: boolean; solidify: boolean }
  | { op: 'raze'; seat: Seat; w: number; at: Cell; level: number }
  | { op: 'butt'; seat: Seat; w: number; victim: number; from: Cell; to: Cell; fromLevel: number; toLevel: number }
  | { op: 'fly'; seat: Seat; w: number };

export function planCue(shown: Shown, cue: { seat: Seat; steps: StepDone[] }, model: Target): AnimOp[] | null {
  const lv = Array.from(shown.levels);
  const wi: [[Cell, Cell], [Cell, Cell]] = [[shown.witches[0][0], shown.witches[0][1]], [shown.witches[1][0], shown.witches[1][1]]];
  const ops: AnimOp[] = [];
  const seat = cue.seat;
  for (const s of cue.steps) {
    switch (s.k) {
      case 'place':
        if (wi[seat][s.w] !== s.to) { wi[seat][s.w] = s.to; ops.push({ op: 'place', seat, w: s.w, to: s.to }); }
        break;
      case 'move':
        if (wi[seat][s.w] !== s.to) { wi[seat][s.w] = s.to; ops.push({ op: 'move', seat, w: s.w, from: s.from, to: s.to, fromLevel: s.fromLevel, toLevel: s.toLevel, jump: s.jump }); }
        break;
      case 'build':
        if (lv[s.at] < s.level) {
          const solidify = lv[s.at] === s.level - 1 && shown.ghosts.some((g) => g.kind === 'build' && g.cell === s.at);
          lv[s.at] = s.level;
          ops.push({ op: 'build', seat, w: s.w, at: s.at, level: s.level, self: s.self, solidify });
        }
        break;
      case 'raze':
        if (lv[s.at] > s.level) { lv[s.at] = s.level; ops.push({ op: 'raze', seat, w: s.w, at: s.at, level: s.level }); }
        break;
      case 'butt': {
        const vs = (1 - seat) as Seat;
        if (wi[vs][s.victim] !== s.to) { wi[vs][s.victim] = s.to; ops.push({ op: 'butt', seat, w: s.w, victim: s.victim, from: s.from, to: s.to, fromLevel: s.fromLevel, toLevel: s.toLevel }); }
        break;
      }
      case 'web': break;
    }
  }
  for (let c = 0; c < 25; c++) if (lv[c] !== model.board[c]) return null;
  for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) if (wi[a][b] !== model.witches[a][b]) return null;
  if (model.winner) ops.push({ op: 'fly', seat: model.winner.seat, w: model.winner.w });
  return ops;
}

const GAP = 110;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Plays planned ops one after another on the world. */
export class Animator {
  private cancelled = false;
  private cleanups: (() => void)[] = [];
  playing = false;
  constructor(private world: World, private fx: Fx) {}

  cancel(): void {
    if (!this.playing) return;
    this.cancelled = true;
    this.fx.tweens.clear();
    for (const c of this.cleanups.splice(0)) c();
    this.world.ghostOpacityMaterial().opacity = 0.45;
    this.playing = false;
  }

  play(ops: AnimOp[], done: () => void): void {
    this.cancelled = false;
    this.playing = true;
    this.world.clearMarks();
    let i = 0;
    const next = (): void => {
      if (this.cancelled) return;
      if (i >= ops.length) { this.playing = false; this.cleanups.length = 0; done(); return; }
      const op = ops[i++];
      this.run(op, () => {
        if (this.cancelled) return;
        if (i < ops.length) this.fx.tweens.add(this.fx.dur(GAP), linear, () => {}, next);
        else next();
      });
    };
    next();
  }

  private tw(ms: number, ease: (t: number) => number, up: (k: number) => void, done?: () => void): void {
    this.fx.tweens.add(this.fx.dur(ms), ease, (k) => { up(k); this.fx.invalidate(); }, done);
  }

  private run(op: AnimOp, done: () => void): void {
    const W = this.world;
    const pose = (seat: number, w: number) => W.poses[seat * 2 + w];
    switch (op.op) {
      case 'place': {
        const p = pose(op.seat, op.w);
        const y1 = surfaceY(W.levels[op.to]);
        p.vis = true; p.x = cellX(op.to); p.z = cellZ(op.to); p.yaw = W.facing(p.x, p.z); p.sy = 1; p.lean = 0; p.spin = 0; p.by = y1 + 0.012;
        this.tw(240, easeOutCubic, (k) => { p.y = lerp(y1 + 0.8, y1, k); W.syncWitches(); }, done);
        return;
      }
      case 'move': return this.hop(op.seat, op.w, op.to, op.fromLevel, op.toLevel, op.jump, done);
      case 'butt': {
        const vs = 1 - op.seat;
        const a = pose(op.seat, op.w);
        const dx = cellX(op.from) - a.x, dz = cellZ(op.from) - a.z;
        const len = Math.hypot(dx, dz) || 1;
        const x0 = a.x, z0 = a.z;
        this.tw(160, linear, (k) => { const s = Math.sin(Math.PI * k) * 0.22; a.x = x0 + (dx / len) * s; a.z = z0 + (dz / len) * s; W.syncWitches(); }, () => {
          a.x = x0; a.z = z0; W.syncWitches();
          this.hop(vs as Seat, op.victim, op.to, op.fromLevel, op.toLevel, false, done, 300);
        });
        return;
      }
      case 'build': return this.build(op, done);
      case 'raze': {
        W.clearGhosts();
        const before = W.levels[op.at];
        const actor = W.addActor(before, op.at);
        this.cleanups.push(actor.remove);
        W.levels[op.at] = op.level; W.rebuild();
        this.tw(260, easeInOut, (k) => { actor.mesh.scale.y = Math.max(0.05, 1 - k * 0.95); }, () => { actor.remove(); done(); });
        return;
      }
      case 'fly': {
        const p = pose(op.seat, op.w);
        const y0 = p.y, yaw0 = p.yaw;
        this.tw(1300, easeIn, (k) => { p.y = y0 + 4 * k; p.spin = k * Math.PI * 4; p.yaw = yaw0; W.syncWitches(); }, () => { p.vis = false; p.spin = 0; W.syncWitches(); done(); });
        return;
      }
    }
  }

  private hop(seat: Seat, w: number, to: Cell, fromLevel: number, toLevel: number, jump: boolean, done: () => void, ms = 0): void {
    const W = this.world;
    const p = W.poses[seat * 2 + w];
    const x0 = p.x, z0 = p.z, y0 = p.y, by0 = p.by;
    const x1 = cellX(to), z1 = cellZ(to), y1 = surfaceY(W.levels[to]), by1 = y1 + 0.012;
    const h = jump ? 0.95 : 0.35 + 0.15 * Math.abs(toLevel - fromLevel);
    const dur = ms || (jump ? 460 : 320);
    const face = W.facing(x1, z1);
    const travel = Math.atan2(x1 - x0, z1 - z0);
    if (jump) p.yaw = travel;
    // the linear progress drives the arc, the eased one the ground track
    this.tw(dur, linear, (t) => {
      const k = easeInOut(t);
      p.x = lerp(x0, x1, k); p.z = lerp(z0, z1, k);
      p.y = lerp(y0, y1, k) + 4 * h * t * (1 - t);
      p.by = lerp(by0, by1, k);
      if (jump) p.lean = (20 * Math.PI / 180) * Math.sin(Math.PI * t);
      W.syncWitches();
    }, () => {
      p.x = x1; p.z = z1; p.y = y1; p.by = by1; p.lean = 0; p.yaw = face;
      this.tw(90, linear, (k) => { p.sy = lerp(0.85, 1, k); W.syncWitches(); }, () => { p.sy = 1; W.syncWitches(); });
      done();
    });
  }

  private build(op: Extract<AnimOp, { op: 'build' }>, done: () => void): void {
    const W = this.world;
    const p = W.poses[op.seat * 2 + op.w];
    const finish = () => { W.levels[op.at] = op.level; W.rebuild(); W.clearGhosts(); W.ghostOpacityMaterial().opacity = 0.45; done(); };
    if (op.solidify) {
      const mat = W.ghostOpacityMaterial();
      this.tw(150, linear, (k) => { mat.opacity = lerp(0.45, 1, k); }, finish);
      return;
    }
    W.clearGhosts();
    const pumpkin = op.level >= 4;
    const actor = W.addActor(op.level, op.at);
    this.cleanups.push(actor.remove);
    const x = cellX(op.at), z = cellZ(op.at);
    const baseY = pumpkin ? TOP[3] : TOP[op.level - 1];
    // the builder leans towards the block for the first 120 ms
    const yaw0 = p.yaw;
    const dx = x - p.x, dz = z - p.z;
    const self = op.self || (dx === 0 && dz === 0);
    if (!self) {
      p.yaw = Math.atan2(dx, dz);
      this.tw(120, linear, (k) => { p.lean = 0.3 * Math.sin(Math.PI * k); W.syncWitches(); }, () => { p.lean = 0; p.yaw = yaw0; W.syncWitches(); });
    }
    if (pumpkin) {
      W.pumpkinEmissive(actor, 0);
      this.tw(380, easeOutBounce, (k) => { actor.mesh.position.y = baseY + 1.2 * (1 - k); W.pumpkinEmissive(actor, k); }, () => { actor.remove(); finish(); });
    } else {
      actor.mesh.scale.y = 0.05;
      const yFrom = surfaceY(op.level - 1), yTo = TOP[floorsOf(op.level)];
      this.tw(280, easeOutBack, (k) => {
        actor.mesh.scale.y = Math.max(0.05, k);
        if (self) { p.y = lerp(yFrom, yTo, Math.min(1, Math.max(0, k))); W.syncWitches(); }
      }, () => { actor.remove(); finish(); });
    }
  }
}
