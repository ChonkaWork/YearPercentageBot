// The link runtime (PLAN-V2 6.3): turns link director events into moving vehicles on my own board. Plain TypeScript, no React.
// It owns one frame loop (`tick`), the sprites, the particle pools, the pops, the route highlights and the castle flash. Views read
// its state through `VehicleLayerData` and write transforms; nothing allocates per frame in the hot path.
// A link makes a vehicle ride from one exit to the other along the drawn rails and roads (train on rail, bus on road, a transfer
// hop at stations). The opponent's links never run: at round end they get a gold route highlight on their board.
import { PLACES2 } from '../content2/places2';
import { fmt2, UK2 } from '../content2/uk2';
import { buildPath2, lineSteps, routeBetween2, type VehiclePath } from '../engine2';
import type { Layout2, Net } from '../shared/types2';
import { cellCentre } from '../ui2/board/geometry2';
import {
  AMBIENT_FACTOR, cruiseSpeed, pathData, pointInto, preparePath, runWindow, speedAt, windowProfile,
  type PointOut, type PreparedPath, type Profile,
} from '../ui/train/motion';
import { ParticlePool, SPARK, STEAM } from '../ui/train/particles';
import { PAX_KINDS } from '../ui/train/sprites';
import type { VehicleHighlight, VehicleLayerData, VehiclePop, VehicleShimmer } from '../ui2/vehicles/VehicleLayer';
import {
  advanceVehicleRun, cancelVehicleRun, createVehicleRun, fillSprite, newSprite, type VehicleAudio, type VehicleRun, type VehicleSprite,
} from '../ui2/vehicles/vehicleRun';
import type { AmbientPlan, BoardKey, LinkEvent, LinkPlay, RoundEndInfo } from './linkDirector';

export type VehicleMode = 'run' | 'ambient' | 'parked';
export interface VehicleInfo { board: 'own' | 'stage'; net: Net; mode: VehicleMode; x: number; y: number }

export interface LinkRuntimeOpts {
  audio: VehicleAudio;
  /** Tells the director a play is completely over; returns the events that follow (the next queued play). */
  finished(id: number): LinkEvent[];
  reduced(): boolean;
  trainAfter(): 'ambient' | 'parked';
  fast(): boolean;
  haptic(): void;
}

export interface LinkRuntime {
  handle(events: LinkEvent[]): void;
  tick(dtMs: number): void;
  layer(board: BoardKey): VehicleLayerData;
  /** Re-reads the settings (train after the run, reduced motion) and rebuilds the ambient vehicles. */
  refresh(): void;
  /** Ends the staged round-end effects at once (a tap). */
  skipRoundEnd(): void;
  onStructure(fn: () => void): () => void;
  onFrame(fn: () => void): () => void;
  readonly structureVersion: number;
  /** True while the nine castle windows flash. */
  castleFlash(): boolean;
  vehicles(): VehicleInfo[];
  clear(): void;
  now(): number;
}

const POP_MS = 1700;
const HIGHLIGHT_MS = 900;
const CASTLE_FLASH_MS = 2200;
const SIDE = 30;
const RUN_SCALE = 1.3;
const AMBIENT_SCALE = 0.78;
const GOLD = '#ffd98a';

interface Leg { pp: PreparedPath; profile: Profile; cruise: number; s: number; start: number }
interface Amb {
  net: Net;
  sig: string;
  legs: Leg[];
  cur: number;
  phase: 'pause' | 'ride';
  pause: number;
  leg: Leg | null;
}
interface Entry {
  id: string;
  kind: 'run' | 'ambient' | 'parked' | 'icon';
  sp: VehicleSprite;
  v: VehicleRun | null;
  play: LinkPlay | null;
  amb: Amb | null;
  /** Milliseconds since cancelled, -1 while alive. */
  cancelled: number;
  acc: number;
}
type PopRec = VehiclePop & { born: number; playId: number };
type HighlightRec = VehicleHighlight & { born: number; playId: number };
type ShimmerRec = VehicleShimmer & { playId: number };

const nameOf = (layout: Layout2, slot: number): string => PLACES2[layout.exits[slot].place].name;

/** The path of a route between two exits, or null when they are not joined. */
export function routePath(layout: Layout2, pieces: LinkPlay['pieces'], a: number, b: number): VehiclePath | null {
  const steps = routeBetween2(layout, pieces, { slot: a }, { slot: b });
  if (!steps || steps.length === 0) return null;
  const vp = buildPath2(layout, pieces, steps);
  return vp.path.segs.length > 0 ? vp : null;
}

export function createLinkRuntime(o: LinkRuntimeOpts): LinkRuntime {
  const data: Record<BoardKey, VehicleLayerData> = {
    own: { sprites: [], pops: [], highlights: [], shimmers: [], pool: new ParticlePool(24) },
    opp: { sprites: [], pops: [], highlights: [], shimmers: [], pool: new ParticlePool(8) },
  };
  const pops: Record<BoardKey, PopRec[]> = { own: [], opp: [] };
  const highlights: Record<BoardKey, HighlightRec[]> = { own: [], opp: [] };
  const shimmers: Record<BoardKey, ShimmerRec[]> = { own: [], opp: [] };
  let entries: Entry[] = [];
  let plan: AmbientPlan | null = null;
  const structureSubs = new Set<() => void>();
  const frameSubs = new Set<() => void>();
  const timers: { at: number; fn: () => void }[] = [];
  const playOf = new Map<number, LinkPlay>();
  let version = 0;
  let clock = 0;
  let seq = 1;
  let castleUntil = -1;
  const tmp: PointOut = { x: 0, y: 0, angle: 0, hidden: false, cell: -1 };

  const bump = (): void => { version++; structureSubs.forEach((f) => f()); };
  const later = (ms: number, fn: () => void): void => { if (o.fast()) fn(); else timers.push({ at: clock + ms, fn }); };

  function syncSprites(): void {
    const arr = data.own.sprites;
    arr.length = 0;
    for (const e of entries) arr.push(e.sp);
  }
  function syncLists(): void {
    for (const b of ['own', 'opp'] as BoardKey[]) {
      data[b].pops = pops[b]; data[b].highlights = highlights[b]; data[b].shimmers = shimmers[b];
    }
  }
  syncLists();

  function addPop(board: BoardKey, x: number, y: number, text: string, color: string, playId: number, kind: PopRec['kind'] = 'text', pax: PopRec['pax'] = 'student'): void {
    pops[board].push({ id: seq++, x, y, text, color, kind, pax, born: clock, playId });
    if (pops[board].length > 12) pops[board].shift();
    bump();
  }

  // ------------------------------------------------------------------ plays
  const popSpot = (play: LinkPlay): { x: number; y: number } => {
    const slot = play.link ? play.link.slots[0] : -1;
    const c = slot >= 0 ? cellCentre(play.layout.exits[slot].cell) : { x: 350, y: 350 };
    return { x: Math.max(250, Math.min(450, c.x)), y: Math.max(80, Math.min(620, c.y - 36)) };
  };

  function celebrate(play: LinkPlay, withBell: boolean): void {
    const spot = popSpot(play);
    if (play.link) {
      const [a, b] = play.link.slots;
      addPop('own', spot.x, spot.y, fmt2(UK2.popLink, { a: nameOf(play.layout, a), b: nameOf(play.layout, b) }), '#dfe6ff', play.id);
    }
    if (withBell) o.audio.playSfx('bell', { far: false });
    if (play.castleFull) {
      castleUntil = clock + CASTLE_FLASH_MS;
      later(CASTLE_FLASH_MS, () => { bump(); });
      later(play.link ? 500 : 0, () => {
        addPop('own', 350, 330, UK2.popCastleFull, GOLD, play.id);
        o.audio.playSfx('chime', { far: false });
      });
    }
    o.haptic();
    bump();
  }

  function startPlay(play: LinkPlay): void {
    playOf.set(play.id, play);
    if (play.mode === 'pop' || !play.link) { celebrate(play, play.link !== null); later(play.link ? 900 : 1200, () => handle(o.finished(play.id))); return; }
    const vp = routePath(play.layout, play.pieces, play.link.slots[0], play.link.slots[1]);
    if (!vp) { celebrate(play, true); handle(o.finished(play.id)); return; }
    if (play.mode === 'highlight') {
      highlights.own.push({ id: seq++, d: pathData(vp.path, true), color: GOLD, born: clock, playId: play.id });
      const to = cellCentre(play.layout.exits[play.link.slots[1]].cell);
      for (let i = 0; i < 3; i++) addPop('own', to.x + (i - 1) * 24, to.y + 30, '', '', play.id, 'pax', PAX_KINDS[i]);
      o.audio.playSfx(play.link.via === 'road' ? 'horn' : 'whistle', { far: false });
      celebrate(play, false);
      later(HIGHLIGHT_MS, () => handle(o.finished(play.id)));
      return;
    }
    const v = createVehicleRun(play.id, vp, { far: false, mini: false, fast: o.fast() });
    const sp = newSprite(`run-${play.id}`, vp.startNet);
    sp.scale = RUN_SCALE;
    const n = 2 + (play.id % 3);
    sp.pax = Array.from({ length: n }, (_, i) => ({ kind: PAX_KINDS[(i + play.id) % PAX_KINDS.length], x: 0, y: 0, fade: 0 }));
    const e: Entry = { id: sp.id, kind: 'run', sp, v, play, amb: null, cancelled: -1, acc: 0 };
    entries.push(e);
    shimmers.own.push({ id: seq++, d: pathData(vp.path, true), playId: play.id });
    syncSprites();
    bump();
    if (o.fast()) {
      const out = advanceVehicleRun(v, 1e7, o.audio);
      fillSprite(v, sp);
      if (out.arrived) celebrate(play, true);
      finishRun(e);
    }
  }

  function finishRun(e: Entry): void {
    entries = entries.filter((x) => x !== e);
    shimmers.own = shimmers.own.filter((s) => s.playId !== e.play?.id);
    syncSprites(); syncLists();
    if (e.play) playOf.delete(e.play.id);
    rebuildAmbient();
    bump();
    if (e.play) handle(o.finished(e.play.id));
  }

  function cancelPlay(id: number): void {
    for (const e of entries) {
      if (e.play?.id === id && e.v) { cancelVehicleRun(e.v, o.audio); e.cancelled = 0; }
    }
    for (const b of ['own', 'opp'] as BoardKey[]) {
      pops[b] = pops[b].filter((p) => p.playId !== id);
      highlights[b] = highlights[b].filter((h) => h.playId !== id);
      shimmers[b] = shimmers[b].filter((s) => s.playId !== id);
    }
    syncLists();
    playOf.delete(id);
    bump();
  }

  // ------------------------------------------------------------------ passengers
  function placePax(e: Entry): void {
    const v = e.v as VehicleRun;
    const sp = e.sp;
    const run = v.run;
    const n = sp.pax.length;
    if (n === 0) return;
    const ang = ((sp.carriage ? sp.carriage.angle : sp.angle) * Math.PI) / 180;
    const ax = sp.carriage ? sp.carriage.x : sp.x, ay = sp.carriage ? sp.carriage.y : sp.y;
    const sx = Math.cos(ang + Math.PI / 2) * SIDE, sy = Math.sin(ang + Math.PI / 2) * SIDE;
    const hold = v.swapMs > 0 && v.swapTotal > 0 ? 1 - v.swapMs / v.swapTotal : -1;
    for (let i = 0; i < n; i++) {
      const px = sp.pax[i];
      if (hold >= 0) {
        // transfer: hop out of the old vehicle, along the platform and into the new one
        const q = Math.max(0, Math.min(1, hold * 1.3 - i * 0.08));
        px.x = sp.x + sx * Math.sin(q * Math.PI) + (i - (n - 1) / 2) * 7 * Math.sin(q * Math.PI);
        px.y = sp.y + sy * Math.sin(q * Math.PI) - Math.sin(q * Math.PI) * 11;
        px.fade = q > 0 && q < 1 ? 1 : 0;
      } else if (run.phase === 'depart') {
        const q = Math.max(0, Math.min(1, (run.t / 600) * 1.5 - i * 0.18));
        px.x = ax + sx * (1 - q) + (i - (n - 1) / 2) * 7 * (1 - q);
        px.y = ay + sy * (1 - q) - Math.sin(q * Math.PI) * 11;
        px.fade = q >= 1 ? 0 : 1;
      } else if (run.phase === 'arrive') {
        const q = Math.max(0, Math.min(1, run.t / 500 - i * 0.16));
        px.x = ax + sx * q + (i - (n - 1) / 2) * 8 * q;
        px.y = ay + sy * q - Math.sin(q * Math.PI) * 11;
        px.fade = q <= 0 || run.t > 1100 ? 0 : 1;
      } else px.fade = 0;
    }
  }

  function trail(e: Entry, dt: number, frac: number): void {
    const L = data.own;
    const sp = e.sp;
    const a = (sp.angle * Math.PI) / 180;
    e.acc += dt;
    const every = (sp.net === 'rail' ? 85 : 130) / (0.5 + frac);
    if (e.acc >= every && sp.fade > 0.5) {
      e.acc = 0;
      const k = sp.net === 'rail' ? 1 : 0.55;
      const off = (sp.net === 'rail' ? 12 : -26) * sp.scale;
      L.pool.emit(STEAM, sp.x + Math.cos(a) * off, sp.y + Math.sin(a) * off, (Math.random() - 0.5) * 8, -16 - Math.random() * 8, 900, (0.7 + frac * 0.5) * k);
    }
    if (sp.net === 'rail' && sp.carriage && frac > 0.1 && Math.random() < 0.18) {
      const ca = (sp.carriage.angle * Math.PI) / 180;
      L.pool.emit(SPARK, sp.carriage.x - Math.cos(ca) * 24, sp.carriage.y - Math.sin(ca) * 24, (Math.random() - 0.5) * 22, (Math.random() - 0.5) * 22, 620, 0.8 + Math.random() * 0.5);
    }
  }

  function updateRun(e: Entry, dt: number): boolean {
    const sp = e.sp;
    const v = e.v as VehicleRun;
    if (e.cancelled >= 0) {
      e.cancelled += dt;
      sp.fade = Math.max(0, 1 - e.cancelled / 200);
      for (const px of sp.pax) px.fade = 0;
      return e.cancelled >= 200;
    }
    const out = advanceVehicleRun(v, dt, o.audio);
    fillSprite(v, sp);
    const run = v.run;
    if (run.phase === 'depart') sp.fade = Math.min(sp.fade, Math.min(1, run.t / 220));
    placePax(e);
    if (run.phase === 'run') trail(e, dt, run.cruise > 0 ? run.v / run.cruise : 0);
    if (out.swapped) {
      for (let i = 0; i < 5; i++) data.own.pool.emit(STEAM, sp.x, sp.y, (i - 2) * 7, -20, 900, 1.2);
      structureSubs.forEach((f) => f());
    }
    if (out.arrived && e.play) {
      celebrate(e.play, true);
      for (let i = 0; i < 4; i++) data.own.pool.emit(STEAM, sp.x, sp.y, (i - 1.5) * 6, -18, 900, 1.2);
    }
    if (out.done) { finishRun(e); return false; }
    return false;
  }

  // ------------------------------------------------------------------ ambient
  function leg(p: AmbientPlan, net: Net, cells: number[]): Leg | null {
    const steps = lineSteps(p.pieces, cells, net);
    const vp = buildPath2(p.layout, p.pieces, steps);
    if (vp.path.segs.length === 0) return null;
    const w = runWindow(vp.path);
    const profile = windowProfile(vp.path, w);
    return { pp: preparePath(vp.path), profile, cruise: cruiseSpeed(profile.length, profile.stops) * AMBIENT_FACTOR, s: 0, start: w.start };
  }

  function rebuildAmbient(): void {
    const reduced = o.reduced();
    const mode = o.trainAfter();
    const kept: Entry[] = entries.filter((e) => e.kind === 'run');
    const old = entries.filter((e) => e.kind !== 'run');
    if (plan) {
      const kind: Entry['kind'] = reduced ? 'icon' : mode === 'parked' ? 'parked' : 'ambient';
      for (const line of plan.lines) {
        const id = `own-${line.net}`;
        const sig = `${kind}|${line.net}|${line.cells.join('.')}`;
        const prev = old.find((e) => e.id === id);
        if (prev && prev.amb && prev.amb.sig === sig && prev.kind === kind) { kept.push(prev); continue; }
        const fwd = leg(plan, line.net, line.cells);
        const back = leg(plan, line.net, [...line.cells].reverse());
        if (!fwd || !back) continue;
        const sp = newSprite(id, line.net);
        sp.scale = AMBIENT_SCALE;
        sp.fade = 0;
        const e: Entry = {
          id, kind, sp, v: null, play: null, cancelled: -1, acc: 0,
          amb: { net: line.net, sig, legs: [fwd, back], cur: 0, phase: 'pause', pause: 700 + (line.net === 'road' ? 900 : 0), leg: null },
        };
        // a parked vehicle stands at the end of its line, an ambient one starts at the start
        pointInto(fwd.pp, kind === 'ambient' ? fwd.start : fwd.start + fwd.profile.length, tmp);
        sp.x = tmp.x; sp.y = tmp.y; sp.angle = (tmp.angle * 180) / Math.PI;
        kept.push(e);
      }
    }
    entries = kept;
    syncSprites();
    bump();
  }

  function updateAmbient(e: Entry, dt: number): void {
    const a = e.amb as Amb;
    const sp = e.sp;
    const busy = entries.some((x) => x.kind === 'run' && x.v && x.cancelled < 0);
    sp.fade += ((busy ? 0 : 1) - sp.fade) * Math.min(1, dt / 160);
    if (e.kind !== 'ambient') {
      if (e.kind === 'parked' && !busy) {
        e.acc += dt;
        if (e.acc >= 900) {
          e.acc = 0;
          const ea = (sp.angle * Math.PI) / 180;
          if (sp.net === 'rail') data.own.pool.emit(STEAM, sp.x + Math.cos(ea) * 8, sp.y + Math.sin(ea) * 8, 3, -12, 1400, 0.6);
        }
      }
      return;
    }
    if (busy) return;
    if (a.phase === 'pause') {
      a.pause -= dt;
      if (a.pause <= 0) { a.leg = a.legs[a.cur]; a.leg.s = 0; a.phase = 'ride'; }
      return;
    }
    const l = a.leg as Leg;
    const v = speedAt(l.s, l.profile, l.cruise);
    l.s = Math.min(l.profile.length, l.s + (v * dt) / 1000);
    pointInto(l.pp, l.start + l.s, tmp);
    sp.x = tmp.x; sp.y = tmp.y; sp.angle = (tmp.angle * 180) / Math.PI;
    e.acc += dt;
    if (e.acc >= 600 && sp.fade > 0.5 && sp.net === 'rail') {
      e.acc = 0;
      const ea = (sp.angle * Math.PI) / 180;
      data.own.pool.emit(STEAM, sp.x + Math.cos(ea) * 8, sp.y + Math.sin(ea) * 8, 0, -10, 800, 0.45);
    }
    if (l.s >= l.profile.length - 1e-6) { a.cur = (a.cur + 1) % a.legs.length; a.phase = 'pause'; a.pause = 1500; a.leg = null; }
  }

  // ------------------------------------------------------------------ frame
  function tick(dtMs: number): void {
    const dt = Math.max(0, Math.min(64, dtMs));
    clock += dt;
    for (let i = timers.length - 1; i >= 0; i--) {
      if (timers[i].at <= clock) { const t = timers.splice(i, 1)[0]; t.fn(); }
    }
    let structural = false;
    for (let i = entries.length - 1; i >= 0; i--) {
      const e = entries[i];
      if (!e) continue;
      if (e.kind === 'run') {
        if (e.v && updateRun(e, dt)) {
          entries = entries.filter((x) => x !== e);
          shimmers.own = shimmers.own.filter((s) => s.playId !== e.play?.id);
          syncSprites(); syncLists();
          structural = true;
        }
      } else updateAmbient(e, dt);
    }
    for (const b of ['own', 'opp'] as BoardKey[]) {
      data[b].pool.step(dt);
      const n0 = pops[b].length, h0 = highlights[b].length;
      pops[b] = pops[b].filter((p) => clock - p.born < POP_MS);
      highlights[b] = highlights[b].filter((h) => clock - h.born < HIGHLIGHT_MS + 200);
      if (pops[b].length !== n0 || highlights[b].length !== h0) { structural = true; syncLists(); }
    }
    if (castleUntil >= 0 && clock >= castleUntil) { castleUntil = -1; structural = true; }
    if (structural) bump();
    frameSubs.forEach((f) => f());
  }

  // ------------------------------------------------------------------ round end
  function roundEnd(info: RoundEndInfo): void {
    const base = info.drawIn.length * 120 + 350;
    info.oppLinks.forEach((l, i) => {
      const vp = routePath(info.oppBoard.layout, info.oppBoard.pieces, l.slots[0], l.slots[1]);
      if (!vp) return;
      later(base + i * 300, () => {
        highlights.opp.push({ id: seq++, d: pathData(vp.path, true), color: GOLD, born: clock, playId: 0 });
        syncLists();
        if (i === 0) o.audio.playSfx(l.via === 'road' ? 'horn' : 'whistle', { far: true });
        bump();
      });
    });
  }

  function handle(events: LinkEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case 'reset': clear(); break;
        case 'start': startPlay(e.play); break;
        case 'cancel': cancelPlay(e.id); break;
        case 'ambient': plan = e.plan; rebuildAmbient(); break;
        case 'roundEnd': roundEnd(e.info); break;
      }
    }
  }

  function clear(): void {
    for (const e of entries) if (e.v) cancelVehicleRun(e.v, o.audio);
    entries = [];
    for (const b of ['own', 'opp'] as BoardKey[]) { pops[b] = []; highlights[b] = []; shimmers[b] = []; data[b].pool.clear(); }
    plan = null; castleUntil = -1;
    timers.length = 0; playOf.clear();
    syncSprites(); syncLists();
    bump();
  }

  return {
    handle, tick, clear,
    layer: (b) => data[b],
    refresh() { rebuildAmbient(); },
    skipRoundEnd() {
      timers.length = 0;
      highlights.opp = [];
      syncLists();
      bump();
    },
    onStructure(fn) { structureSubs.add(fn); return () => { structureSubs.delete(fn); }; },
    onFrame(fn) { frameSubs.add(fn); return () => { frameSubs.delete(fn); }; },
    get structureVersion() { return version; },
    castleFlash: () => castleUntil >= 0,
    vehicles() {
      const out: VehicleInfo[] = [];
      for (const e of entries) {
        if (e.cancelled >= 0) continue;
        if (e.kind !== 'run' && e.sp.fade < 0.05) continue;
        out.push({
          board: 'own', net: e.sp.net, mode: e.kind === 'run' ? 'run' : e.kind === 'ambient' ? 'ambient' : 'parked',
          x: Math.round(e.sp.x * 10) / 10, y: Math.round(e.sp.y * 10) / 10,
        });
      }
      return out;
    },
    now: () => clock,
  };
}
