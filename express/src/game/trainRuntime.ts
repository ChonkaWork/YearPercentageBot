// The train runtime (PLAN 5.4): turns director events into moving sprites. Plain TypeScript, no React. It owns one frame
// loop (`tick`), the sprites of both boards, the particle pools, the score pops and the reduced-motion highlights.
// Views read its state and write transforms; nothing here allocates per frame in the hot path.
import { DELIVERY } from '../shared/constants';
import type { Color, BoardState, Dir } from '../shared/types';
import { UK, fmt } from '../content/uk';
import { buildPath, neighbour, routeBetween, type RouteStep, type TrainPath } from '../engine';
import { cellCentre } from '../ui/board/geometry';
import {
  AMBIENT_FACTOR, cruiseSpeed, pathData, pointInto, preparePath, runWindow, speedAt, windowProfile,
  type PointOut, type PreparedPath, type Profile,
} from '../ui/train/motion';
import { ParticlePool, SPARK, STEAM } from '../ui/train/particles';
import {
  advanceRun, cancelRun, createRun, newRunStep, CARRIAGE_GAP, type Run, type RunAudio, type RunStep,
} from '../ui/train/run';
import { PAX_KINDS, type PaxKind, type SpriteColor } from '../ui/train/sprites';
import type { AmbientPlan, AmbientRoute, BoardKey, DirectorEvent, Play, RoundEndInfo } from './completionDirector';

export interface Part { x: number; y: number; a: number; vis: number }
export interface PaxState { kind: PaxKind; x: number; y: number; vis: number }
export type SpriteKind = 'run' | 'ambient' | 'parked' | 'icon';

export interface SpriteState {
  id: string;
  board: BoardKey;
  kind: SpriteKind;
  color: SpriteColor;
  symbol: Color | null;
  eng: Part;
  car: Part;
  scale: number;
  targetScale: number;
  carriage: boolean;
  seated: number;
  pax: PaxState[];
  steam: boolean;
  fade: number;            // ms since cancelled, -1 when alive
  run: Run | null;
  amb: AmbientState | null;
  playId: number;
  acc: number;
  acc2: number;
}

interface Leg { pp: PreparedPath; profile: Profile; cruise: number; s: number; start: number; cells: number[]; jump: number }
interface AmbientState {
  routes: AmbientRoute[];
  targets: number[];
  cur: number;
  phase: 'pause' | 'ride';
  pause: number;
  leg: Leg | null;
  hold: number;
  sig: string;
  plan: AmbientPlan;
  static: boolean;
}

export interface Pop {
  id: number; board: BoardKey; x: number; y: number; text: string; color: string;
  kind: 'text' | 'pax' | 'coin'; pax: PaxKind; born: number; playId: number;
}
export interface Highlight { id: number; board: BoardKey; d: string; color: string; born: number; playId: number }
export interface Shimmer { id: number; board: BoardKey; d: string; playId: number }

export interface LayerData {
  sprites: SpriteState[];
  pops: Pop[];
  highlights: Highlight[];
  shimmers: Shimmer[];
  pool: ParticlePool;
}

export interface AudioLike {
  chuff: { start(o?: { far?: boolean }): number; setSpeed(id: number, f: number): void; stop(id: number): void };
  playSfx(name: 'whistle' | 'bell' | 'floo' | 'chime' | 'tick' | 'fanfare' | 'coin', o?: { far?: boolean }): void;
}

export interface RuntimeOpts {
  audio: AudioLike;
  /** Tells the director a play is completely over; returns the events that follow (the next queued play). */
  finished(id: number): DirectorEvent[];
  reduced(): boolean;
  trainAfter(): 'ambient' | 'parked';
  fast(): boolean;
  orderPoints(play: Play): number;
  haptic(): void;
}

const POP_MS = 1700;
const HIGHLIGHT_MS = 1000;
const SIDE = 30;
/** Size of the big run train, and of the ambient train (60% of it). */
const RUN_SCALE = 1.3;
const AMBIENT_SCALE = 0.78;

export const spriteColorOf = (play: Play): SpriteColor =>
  play.completion.kind === 'pair' ? play.completion.color : play.completion.kind === 'order' ? 'gold' : 'violet';

const COLOR_CSS: Record<string, string> = { r: 'var(--c-r)', g: 'var(--c-g)', b: 'var(--c-b)', y: 'var(--c-y)', gold: '#e9b44c', violet: '#8b6fd6' };

/** Route steps for a closed lap over `cells` (first = last): starts and ends in the middle of the first cell. */
export function loopSteps(cells: number[]): RouteStep[] {
  const dirTo = (a: number, b: number): Dir | null => {
    for (const d of [0, 1, 2, 3] as Dir[]) if (neighbour(a, d) === b) return d;
    return null;
  };
  const steps: RouteStep[] = [];
  for (let i = 0; i < cells.length; i++) {
    const prev = i > 0 ? dirTo(cells[i], cells[i - 1]) : null;
    const next = i < cells.length - 1 ? dirTo(cells[i], cells[i + 1]) : null;
    steps.push({ cell: cells[i], enter: prev, exit: next });
  }
  return steps;
}

function bridgesOf(state: BoardState): Set<number> {
  return new Set(state.pieces.filter((p) => p.kind === 'bridge').map((p) => p.cell));
}

const part = (): Part => ({ x: 0, y: 0, a: 0, vis: 0 });

export interface TrainRuntime {
  handle(events: DirectorEvent[]): void;
  tick(dtMs: number): void;
  layer(board: BoardKey): LayerData;
  /** Re-reads settings (train after the run, reduced motion) and rebuilds the ambient trains. */
  refresh(): void;
  skipRoundEnd(): void;
  onStructure(fn: () => void): () => void;
  onFrame(fn: () => void): () => void;
  readonly structureVersion: number;
  trains(): { board: 'own' | 'opp'; mode: 'run' | 'ambient' | 'parked'; x: number; y: number }[];
  clear(): void;
  now(): number;
}

export function createTrainRuntime(o: RuntimeOpts): TrainRuntime {
  const layers: Record<BoardKey, LayerData> = {
    own: { sprites: [], pops: [], highlights: [], shimmers: [], pool: new ParticlePool(24) },
    opp: { sprites: [], pops: [], highlights: [], shimmers: [], pool: new ParticlePool(8) },
  };
  const plans: Record<BoardKey, AmbientPlan | null> = { own: null, opp: null };
  const handoff: Record<BoardKey, { x: number; y: number; a: number; color: SpriteColor; to: number } | null> = { own: null, opp: null };
  const structureSubs = new Set<() => void>();
  const frameSubs = new Set<() => void>();
  const timers: { at: number; fn: () => void }[] = [];
  let version = 0;
  let clock = 0;
  let popSeq = 1;
  const step: RunStep = newRunStep();
  const tmp: PointOut = { x: 0, y: 0, angle: 0, hidden: false, cell: -1 };
  const tmp2: PointOut = { x: 0, y: 0, angle: 0, hidden: false, cell: -1 };

  const runAudio: RunAudio = {
    chuffStart: (far) => o.audio.chuff.start({ far }),
    chuffSpeed: (id, f) => o.audio.chuff.setSpeed(id, f),
    chuffStop: (id) => o.audio.chuff.stop(id),
    sfx: (name, far) => o.audio.playSfx(name, { far }),
  };

  const bump = (): void => { version++; structureSubs.forEach((f) => f()); };
  const later = (ms: number, fn: () => void): void => { if (o.fast()) fn(); else timers.push({ at: clock + ms, fn }); };

  function addPop(board: BoardKey, x: number, y: number, text: string, color: string, playId: number, kind: Pop['kind'] = 'text', pax: PaxKind = 'student'): void {
    layers[board].pops.push({ id: popSeq++, board, x, y, text, color, kind, pax, born: clock, playId });
    if (layers[board].pops.length > 14) layers[board].pops.shift();
    bump();
  }

  const popText = (play: Play): { text: string; color: string; sound: 'chime' | 'fanfare' } => {
    const c = play.completion;
    if (c.kind === 'pair') return { text: fmt(UK.popPair, { n: DELIVERY }), color: COLOR_CSS[c.color], sound: 'chime' };
    if (c.kind === 'order') return { text: fmt(UK.popOrder, { n: o.orderPoints(play) }), color: COLOR_CSS.gold, sound: 'fanfare' };
    return { text: UK.popLoop, color: COLOR_CSS.violet, sound: 'chime' };
  };
  const popSpot = (play: Play): { x: number; y: number } => {
    const c = play.completion;
    const cell = c.kind === 'loop' ? c.cells[0] : c.to;
    const p = cellCentre(cell);
    return { x: p.x, y: p.y - 36 };
  };

  function celebrate(play: Play): void {
    const spot = popSpot(play);
    const t = popText(play);
    addPop(play.board, spot.x, spot.y, t.text, t.color, play.id);
    o.audio.playSfx(t.sound, { far: play.far });
    if (play.order) {
      const pts = fmt(UK.popOrder, { n: o.orderPoints(play) });
      later(450, () => {
        addPop(play.board, spot.x, spot.y - 22, pts, COLOR_CSS.gold, play.id);
        o.audio.playSfx('fanfare', { far: play.far });
      });
    }
    if (!play.far) o.haptic();
  }

  function pathFor(play: Play): TrainPath | null {
    const c = play.completion;
    let steps: RouteStep[] | null;
    if (c.kind === 'loop') steps = c.cells.length >= 3 ? loopSteps(c.cells) : null;
    else steps = routeBetween(play.map, play.state, c.from, c.to);
    if (!steps || steps.length === 0) return null;
    const path = buildPath(play.map, play.state, steps);
    return path.segs.length > 0 ? path : null;
  }

  function newSprite(id: string, board: BoardKey, kind: SpriteKind, color: SpriteColor): SpriteState {
    return {
      id, board, kind, color, symbol: null, eng: part(), car: part(), scale: 1, targetScale: 1, carriage: false, seated: 0,
      pax: [], steam: false, fade: -1, run: null, amb: null, playId: 0, acc: 0, acc2: 0,
    };
  }

  // ---------------------------------------------------------------- plays
  function startPlay(play: Play): void {
    if (play.mode === 'pop') { celebrate(play); return; }
    const path = pathFor(play);
    if (!path) { celebrate(play); o.finished(play.id); return; }
    if (play.mode === 'highlight') {
      layers[play.board].highlights.push({ id: popSeq++, board: play.board, d: pathData(path, true), color: COLOR_CSS[spriteColorOf(play)], born: clock, playId: play.id });
      const c = play.completion;
      if (c.kind === 'pair') {
        const p = cellCentre(c.to);
        for (let i = 0; i < 3; i++) addPop(play.board, p.x + (i - 1) * 24, p.y + 30, '', '', play.id, 'pax', PAX_KINDS[i]);
      }
      o.audio.playSfx('whistle', { far: play.far });
      celebrate(play);
      bump();
      later(HIGHLIGHT_MS, () => { handle(o.finished(play.id)); });
      return;
    }
    const L = layers[play.board];
    const color = spriteColorOf(play);
    const sp = newSprite(`run-${play.id}`, play.board, 'run', color);
    sp.playId = play.id;
    sp.symbol = play.completion.kind === 'pair' ? play.completion.color : null;
    sp.carriage = true;
    sp.run = createRun(play.id, path, { far: play.far, mini: play.far, bridgeCells: bridgesOf(play.state) });
    const n = play.completion.kind === 'loop' ? 0 : play.completion.kind === 'order' ? 2 : 2 + (play.id % 3);
    sp.pax = Array.from({ length: n }, (_, i) => ({ kind: PAX_KINDS[(i + play.id) % PAX_KINDS.length], x: 0, y: 0, vis: 0 }));
    sp.scale = RUN_SCALE; sp.targetScale = RUN_SCALE;
    L.sprites.push(sp);
    L.shimmers.push({ id: popSeq++, board: play.board, d: pathData(path, true), playId: play.id });
    bump();
    if (o.fast()) {
      advanceRun(sp.run, 1e7, runAudio, step);
      placeRun(sp, 0);
      onArrive(sp, play);
      finishRun(sp);
    }
  }

  const playOf = new Map<number, Play>();

  function onArrive(sp: SpriteState, play: Play): void {
    celebrate(play);
    const L = layers[sp.board];
    for (let i = 0; i < 4; i++) L.pool.emit(STEAM, sp.eng.x, sp.eng.y, (i - 1.5) * 6, -18, 900, 1.2);
  }

  function finishRun(sp: SpriteState): void {
    const L = layers[sp.board];
    const run = sp.run as Run;
    handoff[sp.board] = { x: sp.eng.x, y: sp.eng.y, a: sp.eng.a, color: sp.color, to: -1 };
    const play = playOf.get(run.id);
    if (play && play.completion.kind === 'pair') (handoff[sp.board] as { to: number }).to = play.completion.to;
    L.sprites = L.sprites.filter((s) => s !== sp);
    L.shimmers = L.shimmers.filter((s) => s.playId !== run.id);
    playOf.delete(run.id);
    rebuildAmbient(sp.board);
    bump();
    handle(o.finished(run.id));
  }

  function cancelPlay(id: number): void {
    for (const b of ['own', 'opp'] as BoardKey[]) {
      const L = layers[b];
      for (const sp of L.sprites) {
        if (sp.run && sp.run.id === id) { cancelRun(sp.run, runAudio); sp.fade = 0; }
      }
      L.pops = L.pops.filter((p) => p.playId !== id);
      L.highlights = L.highlights.filter((h) => h.playId !== id);
      L.shimmers = L.shimmers.filter((h) => h.playId !== id);
    }
    playOf.delete(id);
    bump();
  }

  // ------------------------------------------------------------- ambient
  const keyOf = (r: AmbientRoute[]): string => r.map((x) => `${x.color}${x.from}-${x.to}`).join(',');

  function buildLeg(plan: AmbientPlan, a: number, b: number): Leg | null {
    if (a === b) return null;
    const steps = routeBetween(plan.map, plan.state, a, b);
    if (!steps) return null;
    const path = buildPath(plan.map, plan.state, steps);
    if (path.segs.length === 0) return null;
    const w = runWindow(path);
    const profile = windowProfile(path, w);
    return {
      pp: preparePath(path, bridgesOf(plan.state)), profile, cruise: cruiseSpeed(profile.length, profile.stops) * AMBIENT_FACTOR,
      s: 0, start: w.start, cells: steps.map((s) => s.cell), jump: 0,
    };
  }

  function rebuildAmbient(board: BoardKey): void {
    const L = layers[board];
    const plan = plans[board];
    const reduced = o.reduced();
    const mode = o.trainAfter();
    const kept: SpriteState[] = L.sprites.filter((s) => s.kind === 'run');
    const existing = L.sprites.filter((s) => s.kind !== 'run');
    const h = handoff[board];
    handoff[board] = null;
    if (plan) {
      plan.trains.forEach((routes, i) => {
        if (routes.length === 0) return;
        const id = `${board}-${i}`;
        const kind: SpriteKind = reduced ? 'icon' : mode === 'parked' ? 'parked' : 'ambient';
        const sig = `${kind}|${keyOf(routes)}`;
        let sp = existing.find((s) => s.id === id);
        if (!sp && kept.some((k) => k.kind === 'run') && !h) return; // a new train waits until the run is over
        const targets = routes.flatMap((r) => [r.from, r.to]);
        if (sp && sp.amb && sp.amb.sig === sig && sp.kind === kind) {
          sp.amb.plan = plan;
          if (sp.amb.leg) {
            const next = targets[(sp.amb.cur + 1) % targets.length];
            const fresh = buildLeg(plan, targets[sp.amb.cur], next);
            if (!fresh || fresh.cells.join() !== sp.amb.leg.cells.join()) { sp.amb.leg = null; sp.amb.phase = 'pause'; sp.amb.pause = 300; }
          }
          kept.push(sp);
          return;
        }
        const colour: SpriteColor = routes[routes.length - 1].color;
        sp = newSprite(id, board, kind, colour);
        const last = routes[routes.length - 1];
        const amb: AmbientState = {
          routes, targets, cur: 0, phase: 'pause', pause: 600, leg: null, hold: 0, sig, plan, static: kind !== 'ambient',
        };
        sp.amb = amb;
        sp.targetScale = AMBIENT_SCALE;
        // continuity: the train that just finished its run keeps its place and shrinks
        const mine = h && (routes.some((r) => r.color === h.color) || (!['r', 'g', 'b', 'y'].includes(h.color as string) && i === 0));
        if (mine && h) {
          sp.eng.x = h.x; sp.eng.y = h.y; sp.eng.a = h.a; sp.eng.vis = 1; sp.scale = RUN_SCALE;
          const k = routes.findIndex((r) => r.color === h.color);
          amb.cur = k >= 0 ? k * 2 + 1 : 0;
          amb.pause = 1500;
          
        } else {
          const leg = buildLeg(plan, last.from, last.to);
          if (leg) {
            const end = leg.start + leg.profile.length;
            pointInto(leg.pp, kind === 'ambient' ? leg.start : end, tmp);
            sp.eng.x = tmp.x; sp.eng.y = tmp.y; sp.eng.a = (tmp.angle * 180) / Math.PI;
          } else {
            const p = cellCentre(last.to);
            sp.eng.x = p.x; sp.eng.y = p.y;
          }
          sp.scale = AMBIENT_SCALE;
          amb.cur = kind === 'ambient' ? 0 : targets.length - 1;
        }
        if (kind === 'parked' || kind === 'icon') {
          // stand at the end of the last route, just before the station
          const leg = buildLeg(plan, last.from, last.to);
          if (leg) {
            pointInto(leg.pp, leg.start + leg.profile.length, tmp);
            sp.eng.x = tmp.x; sp.eng.y = tmp.y; sp.eng.a = (tmp.angle * 180) / Math.PI;
          }
          sp.steam = kind === 'parked';
        }
        sp.eng.vis = reduced ? 1 : sp.eng.vis;
        kept.push(sp);
      });
    }
    L.sprites = kept;
    bump();
  }

  // --------------------------------------------------------- per-frame
  function placeRun(sp: SpriteState, dt: number): void {
    const run = sp.run as Run;
    const pp = run.pp;
    const hiddenTarget = (v: PointOut): number => (v.hidden ? 0 : 1);
    if (run.jumpT >= 0 && run.jumpIndex < pp.jumps.length) {
      const j = pp.jumps[run.jumpIndex];
      const half = run.jumpT < 200;
      pointInto(pp, run.dist + (half ? 0 : 1), tmp);
      sp.eng.x = half ? j.x0 : j.x1; sp.eng.y = half ? j.y0 : j.y1; sp.eng.a = (tmp.angle * 180) / Math.PI;
      sp.eng.vis = half ? 1 - run.jumpT / 200 : (run.jumpT - 200) / 200;
    } else {
      pointInto(pp, run.dist, tmp);
      sp.eng.x = tmp.x; sp.eng.y = tmp.y; sp.eng.a = (tmp.angle * 180) / Math.PI;
      if (pp.bridgeCells.has(tmp.cell) && run.phase === 'run') sp.eng.y += Math.sin(run.dist * 0.32) * 1.4;
      const target = hiddenTarget(tmp) * (run.phase === 'depart' ? Math.min(1, run.t / 220) : 1);
      sp.eng.vis += (target - sp.eng.vis) * (dt <= 0 ? 1 : Math.min(1, dt / 70));
    }
    if (sp.carriage) {
      pointInto(pp, Math.max(0, run.dist - CARRIAGE_GAP), tmp2);
      sp.car.x = tmp2.x; sp.car.y = tmp2.y; sp.car.a = (tmp2.angle * 180) / Math.PI;
      const ct = tmp2.hidden ? 0 : 1;
      sp.car.vis += (ct * (run.phase === 'depart' ? Math.min(1, run.t / 220) : 1) - sp.car.vis) * (dt <= 0 ? 1 : Math.min(1, dt / 70));
    }
    // passengers: hop aboard during the departure, hop off after arrival
    const n = sp.pax.length;
    if (n > 0) {
      const ca = (sp.car.a * Math.PI) / 180;
      const sx = Math.cos(ca + Math.PI / 2) * SIDE, sy = Math.sin(ca + Math.PI / 2) * SIDE;
      let seated = 0;
      for (let i = 0; i < n; i++) {
        const px = sp.pax[i];
        if (run.phase === 'depart') {
          const q = Math.max(0, Math.min(1, (run.t / 600) * 1.5 - i * 0.18));
          px.x = sp.car.x + sx * (1 - q) + (i - (n - 1) / 2) * 7 * (1 - q);
          px.y = sp.car.y + sy * (1 - q) - Math.sin(q * Math.PI) * 11;
          px.vis = q >= 1 ? 0 : 1;
          if (q >= 1) seated++;
        } else if (run.phase === 'run') {
          px.vis = 0; seated++;
        } else if (run.phase === 'arrive') {
          const q = Math.max(0, Math.min(1, (run.t / 500) - i * 0.16));
          px.x = sp.car.x + sx * q + (i - (n - 1) / 2) * 8 * q;
          px.y = sp.car.y + sy * q - Math.sin(q * Math.PI) * 11;
          px.vis = q <= 0 ? 0 : run.t > 1100 ? 0 : 1;
          if (q <= 0) seated++;
        } else px.vis = 0;
      }
      sp.seated = seated;
    }
  }

  function emitTrail(sp: SpriteState, dt: number, frac: number): void {
    const L = layers[sp.board];
    const ea = (sp.eng.a * Math.PI) / 180;
    sp.acc += dt;
    const every = 85 / (0.5 + frac);
    if (sp.acc >= every && sp.eng.vis > 0.5) {
      sp.acc = 0;
      L.pool.emit(STEAM, sp.eng.x + Math.cos(ea) * 12 * sp.scale, sp.eng.y + Math.sin(ea) * 12 * sp.scale, (Math.random() - 0.5) * 8, -16 - Math.random() * 8, 900, 0.7 + frac * 0.5);
    }
    if (sp.board === 'own') {
      sp.acc2 += dt;
      if (sp.acc2 >= 70 && sp.car.vis > 0.5 && frac > 0.1) {
        sp.acc2 = 0;
        const ca = (sp.car.a * Math.PI) / 180;
        L.pool.emit(SPARK, sp.car.x - Math.cos(ca) * 24, sp.car.y - Math.sin(ca) * 24, (Math.random() - 0.5) * 22, (Math.random() - 0.5) * 22, 620, 0.8 + Math.random() * 0.5);
      }
    }
  }

  function updateRun(sp: SpriteState, dt: number): boolean {
    const run = sp.run as Run;
    if (run.phase === 'cancelled') {
      sp.fade += dt;
      const f = Math.max(0, 1 - sp.fade / 200);
      sp.eng.vis = f; sp.car.vis = f;
      for (const px of sp.pax) px.vis = 0;
      return sp.fade >= 200;
    }
    advanceRun(run, dt, runAudio, step);
    placeRun(sp, dt);
    const play = playOf.get(run.id);
    if (run.phase === 'run') emitTrail(sp, dt, run.v / run.cruise);
    else if (run.phase === 'depart') emitTrail(sp, dt, 0.1);
    if (step.arrived && play) onArrive(sp, play);
    if (step.done) { finishRun(sp); return false; }
    return false;
  }

  function updateAmbient(sp: SpriteState, dt: number): void {
    const a = sp.amb as AmbientState;
    const L = layers[sp.board];
    const busy = L.sprites.some((s) => s.kind === 'run' && s.run && s.run.phase !== 'done');
    const target = busy ? 0 : 1;
    sp.eng.vis += (target - sp.eng.vis) * Math.min(1, dt / 160);
    sp.scale += (sp.targetScale - sp.scale) * Math.min(1, dt / 220);
    if (a.static) {
      if (sp.steam && !busy) {
        sp.acc += dt;
        if (sp.acc >= 800) {
          sp.acc = 0;
          const ea = (sp.eng.a * Math.PI) / 180;
          L.pool.emit(STEAM, sp.eng.x + Math.cos(ea) * 8, sp.eng.y + Math.sin(ea) * 8, 3, -12, 1400, 0.6);
        }
      }
      return;
    }
    if (busy) return;
    if (a.phase === 'pause') {
      a.pause -= dt;
      sp.acc += dt;
      if (sp.acc >= 700) {
        sp.acc = 0;
        L.pool.emit(STEAM, sp.eng.x, sp.eng.y, 2, -12, 1200, 0.55);
      }
      if (a.pause <= 0) {
        const next = (a.cur + 1) % a.targets.length;
        const leg = buildLeg(a.plan, a.targets[a.cur], a.targets[next]);
        if (leg) { a.leg = leg; a.phase = 'ride'; }
        else { a.cur = next; a.pause = 400; }
      }
      return;
    }
    const leg = a.leg as Leg;
    if (a.hold > 0) { a.hold -= dt; sp.eng.vis = 0; return; }
    const v = speedAt(leg.s, leg.profile, leg.cruise);
    leg.s = Math.min(leg.profile.length, leg.s + (v * dt) / 1000);
    const dist = leg.start + leg.s;
    while (leg.jump < leg.pp.jumps.length && leg.pp.jumps[leg.jump].at <= dist) {
      leg.jump++; a.hold = 400; sp.eng.vis = 0;
    }
    pointInto(leg.pp, dist, tmp);
    sp.eng.x = tmp.x; sp.eng.y = tmp.y; sp.eng.a = (tmp.angle * 180) / Math.PI;
    if (leg.pp.bridgeCells.has(tmp.cell)) sp.eng.y += Math.sin(dist * 0.32) * 1.0;
    if (tmp.hidden) sp.eng.vis += (0 - sp.eng.vis) * Math.min(1, dt / 70);
    sp.acc += dt;
    if (sp.acc >= 500 && sp.eng.vis > 0.5) {
      sp.acc = 0;
      const ea = (sp.eng.a * Math.PI) / 180;
      L.pool.emit(STEAM, sp.eng.x + Math.cos(ea) * 8, sp.eng.y + Math.sin(ea) * 8, 0, -10, 800, 0.45);
    }
    if (leg.s >= leg.profile.length - 1e-6) {
      a.cur = (a.cur + 1) % a.targets.length;
      a.phase = 'pause'; a.pause = 1500; a.leg = null;
    }
  }

  function tick(dtMs: number): void {
    const dt = Math.max(0, Math.min(64, dtMs));
    clock += dt;
    for (let i = timers.length - 1; i >= 0; i--) {
      if (timers[i].at <= clock) { const t = timers.splice(i, 1)[0]; t.fn(); }
    }
    let structural = false;
    for (const b of ['own', 'opp'] as BoardKey[]) {
      const L = layers[b];
      for (let i = L.sprites.length - 1; i >= 0; i--) {
        const sp = L.sprites[i];
        if (!sp) continue;
        if (sp.kind === 'run') {
          if (sp.run && updateRun(sp, dt)) {
            L.sprites.splice(i, 1);
            L.shimmers = L.shimmers.filter((s) => s.playId !== sp.playId);
            structural = true;
          }
        } else updateAmbient(sp, dt);
      }
      L.pool.step(dt);
      const n0 = L.pops.length, h0 = L.highlights.length;
      L.pops = L.pops.filter((p) => clock - p.born < POP_MS);
      L.highlights = L.highlights.filter((h) => clock - h.born < HIGHLIGHT_MS + 200);
      if (L.pops.length !== n0 || L.highlights.length !== h0) structural = true;
    }
    if (structural) bump();
    frameSubs.forEach((f) => f());
  }

  function handle(events: DirectorEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case 'reset': clear(); break;
        case 'start': playOf.set(e.play.id, e.play); startPlay(e.play); break;
        case 'cancel': cancelPlay(e.id); break;
        case 'ambient': plans[e.plan.board] = e.plan; rebuildAmbient(e.plan.board); break;
        case 'roundEnd': roundEnd(e.info); break;
      }
    }
  }

  function roundEnd(info: RoundEndInfo): void {
    for (const se of info.seats) {
      const far = se.board === 'opp';
      se.ticks.forEach((t, i) => {
        const p = cellCentre(t.cell);
        later(i * 220, () => {
          addPop(se.board, p.x, p.y - 34, `+${DELIVERY}`, COLOR_CSS[t.color], 0, 'coin');
          o.audio.playSfx('tick', { far });
          layers[se.board].pool.emit(STEAM, p.x, p.y - 10, 0, -16, 800, 0.8);
        });
      });
      const base = se.ticks.length * 220;
      se.halts.forEach((cell, i) => {
        const p = cellCentre(cell);
        later(base + i * 140, () => { addPop(se.board, p.x, p.y - 24, '+1', COLOR_CSS.gold, 0, 'coin'); });
      });
      if (se.orders.length > 0 && !far) later(base + 200, () => o.audio.playSfx('fanfare', { far }));
    }
  }

  function clear(): void {
    for (const b of ['own', 'opp'] as BoardKey[]) {
      for (const sp of layers[b].sprites) if (sp.run) cancelRun(sp.run, runAudio);
      layers[b] = { sprites: [], pops: [], highlights: [], shimmers: [], pool: layers[b].pool };
      layers[b].pool.clear();
      plans[b] = null; handoff[b] = null;
    }
    timers.length = 0; playOf.clear();
    bump();
  }

  return {
    handle, tick, clear,
    layer: (b) => layers[b],
    refresh() { rebuildAmbient('own'); rebuildAmbient('opp'); },
    skipRoundEnd() {
      timers.length = 0;
      for (const b of ['own', 'opp'] as BoardKey[]) layers[b].pops = layers[b].pops.filter((p) => p.kind !== 'coin');
      bump();
    },
    onStructure(fn) { structureSubs.add(fn); return () => { structureSubs.delete(fn); }; },
    onFrame(fn) { frameSubs.add(fn); return () => { frameSubs.delete(fn); }; },
    get structureVersion() { return version; },
    trains() {
      const out: { board: BoardKey; mode: 'run' | 'ambient' | 'parked'; x: number; y: number }[] = [];
      for (const b of ['own', 'opp'] as BoardKey[]) {
        for (const sp of layers[b].sprites) {
          if (sp.fade >= 0) continue;
          if (sp.kind !== 'run' && sp.eng.vis < 0.05) continue;
          out.push({ board: b, mode: sp.kind === 'run' ? 'run' : sp.kind === 'ambient' ? 'ambient' : 'parked', x: Math.round(sp.eng.x * 10) / 10, y: Math.round(sp.eng.y * 10) / 10 });
        }
      }
      return out;
    },
    now: () => clock,
  };
}

