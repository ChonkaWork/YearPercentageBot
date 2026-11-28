// The world renderer: classic segment projection, sprites from pre-built atlases, zero allocation in draw().
import { FIELD_SIZE, ROAD_HALF_WIDTH, SEG_LEN } from '../shared/constants';
import { clamp } from '../shared/math';
import { CarFlag, type Quality, type RaceState } from '../shared/types';
import { HORIZON_FRAC } from './background';
import {
  CAM_BACK, CAM_HEIGHT, CAM_X_FACTOR, CURVE_K, DRAW_DISTANCE, MAX_DRAW, NEAR,
  backingSize, focalLength, fogIndex, lowpassK, smoothHeight, visibleFraction,
} from './projection';
import { FOG_STEPS, type Scene, buildBackdrop, buildScene, carAnchors } from './scene';
import type { MakeCanvas } from './sprites/atlas';
import { BASE_Y, CELL_H, CELL_W, PX_PER_M, SHAPES } from './sprites/cars';
import { createBubbleLayer } from './bubbles';
import { createPools, drawWeather, emitPuff, poolSizes, setWeather } from './weather';

export interface Renderer {
  setScene(race: RaceState): void; // builds scenery, sprite atlas and palettes for the race's region
  resize(cssW: number, cssH: number, dpr: number): void;
  setQuality(q: Quality): void;
  draw(race: RaceState, alpha: number, nowMs: number, reducedMotion: boolean): void;
  stats(): { drawCalls: number; segmentsDrawn: number; spritesDrawn: number };
  /** Per-car alpha (0..1), used for the ghosted partner (Lost flag or weak link). */
  setCarAlpha(slot: number, a: number): void;
  /** Co-op reaction bubble (kind 0..4) above a car for ~2 s. */
  showBubble(slot: number, kind: number): void;
  dispose(): void;
}

export interface RendererDebug {
  atlasBuilds: number;
  bubbleBuilds: number;
  canvasesCreated: number;
  pools: number[];
  scratch: number[];
  drawDistance: number;
  backing: { w: number; h: number; dpr: number };
  /** Last frame's camera: horizon row, eye height, focal length and the local car's ground row. */
  cam: { cy: number; camY: number; f: number; carY: number };
}

export interface RendererOptions {
  makeCanvas?: MakeCanvas;
}

const defaultMake: MakeCanvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

const N = MAX_DRAW + 2;
const HW = ROAD_HALF_WIDTH;

export function createRendererWith(canvas: HTMLCanvasElement, opts: RendererOptions = {}): Renderer & { debug(): RendererDebug } {
  let created = 0;
  const baseMake = opts.makeCanvas ?? defaultMake;
  const make: MakeCanvas = (w, h) => {
    created++;
    return baseMake(w, h);
  };
  const ctx = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;

  let quality: Quality = 'medium';
  let drawN = DRAW_DISTANCE.medium;
  let cssW = canvas.width || 960;
  let cssH = canvas.height || 540;
  let dprIn = 1;
  let W = Math.max(1, canvas.width);
  let H = Math.max(1, canvas.height);
  let dprUsed = 1;
  let scene: Scene | null = null;
  const pools = createPools();
  const carAlpha = new Float32Array(FIELD_SIZE).fill(1);
  const bubbles = createBubbleLayer();
  let calls = 0;
  let segs = 0;
  let sprs = 0;
  let lastNow = -1;
  let heading = 0;
  let pitchS = 0;
  let pitchT = 0;
  let curveS = 0;
  let boostK = 0;
  let wasOffroad = 0;
  let telCy = 0;
  let telCamY = 0;
  let telF = 0;
  let telCarY = 0;

  // scratch (sized once)
  const rX = new Float32Array(N + 1);
  const rY = new Float32Array(N + 1);
  const rZ = new Float32Array(N + 1);
  const ax1 = new Float32Array(N);
  const ay1 = new Float32Array(N);
  const aw1 = new Float32Array(N);
  const as1 = new Float32Array(N);
  const ax2 = new Float32Array(N);
  const ay2 = new Float32Array(N);
  const aw2 = new Float32Array(N);
  const clip = new Float32Array(N);
  const vis = new Uint8Array(N);
  const valid = new Uint8Array(N);
  const fogQ = new Uint8Array((N + 1) * 8); // fog step per 1/8 segment of distance
  const carHead = new Int8Array(N);
  const carNext = new Int8Array(FIELD_SIZE);
  const carZ = new Float32Array(FIELD_SIZE);
  const carFrac = new Float32Array(FIELD_SIZE);
  const carSeg = new Int16Array(FIELD_SIZE);
  const carXi = new Float32Array(FIELD_SIZE);
  const carFrameS = new Int8Array(FIELD_SIZE).fill(1); // steering sprite frame with hysteresis
  let tiltS = 0;
  const carRelY = new Float32Array(FIELD_SIZE); // ground height under the car relative to the eye (spline)

  function rebuildFog(): void {
    for (let q = 0; q < fogQ.length; q++) fogQ[q] = fogIndex(Math.min(q / 8, drawN - 1), drawN);
  }
  rebuildFog();

  function applyBacking(): void {
    const b = backingSize(cssW, cssH, dprIn, quality);
    dprUsed = b.dpr;
    if (canvas.width !== b.w) canvas.width = b.w;
    if (canvas.height !== b.h) canvas.height = b.h;
    const changed = b.w !== W || b.h !== H;
    W = b.w;
    H = b.h;
    ctx.imageSmoothingEnabled = true;
    if (scene && (changed || !scene.backdrop)) scene.backdrop = buildBackdrop(make, scene.theme, W, H);
  }

  function setScene(race: RaceState): void {
    scene = buildScene(make, race);
    bubbles.build(make);
    scene.backdrop = buildBackdrop(make, scene.theme, W, H);
    setWeather(pools, race.trackDef.weather, quality);
    heading = 0;
    pitchS = 0;
    pitchT = 0;
    curveS = 0;
    boostK = 0;
    lastNow = -1;
  }

  function clearOnly(): void {
    ctx.fillStyle = '#17152b';
    ctx.fillRect(0, 0, W, H);
    calls = 1;
  }

  function draw(race: RaceState, alpha: number, nowMs: number, reduced: boolean): void {
    calls = 0;
    segs = 0;
    sprs = 0;
    bubbles.reduced = reduced;
    if (!scene || scene.track.id !== race.track.id) {
      if (race.track) setScene(race);
      if (!scene) return clearOnly();
    }
    const sc: Scene = scene;
    const bd = sc.backdrop;
    if (!bd) return clearOnly();
    const th = sc.theme;
    const pal = sc.palette;
    const track = race.track;
    const len = track.length;
    const segCount = track.segCount;
    const curve = track.curve;
    const yArr = track.y;
    const cars = race.cars;
    const me = cars[race.cfg.localSlot] ?? cars[0];
    const dt = lastNow < 0 ? 0.0167 : clamp((nowMs - lastNow) / 1000, 0, 0.1);
    lastNow = nowMs;

    // ---- camera
    const myS = me.ps + (me.s - me.ps) * alpha;
    const myX = me.px + (me.x - me.px) * alpha;
    const camS = myS - CAM_BACK;
    let ws = camS % len;
    if (ws < 0) ws += len;
    const baseF = ws / SEG_LEN;
    const base = Math.floor(baseF) % segCount;
    const frac = baseF - Math.floor(baseF);
    // Eye height and slope come from a C1 spline over the vertices (see smoothHeight), then the pitch is
    // run through two cascaded low-passes so its acceleration is continuous too.
    const groundY = smoothHeight(yArr, segCount, ws);
    const aheadY = smoothHeight(yArr, segCount, (ws + 36) % len);
    const kp = lowpassK(dt, 5);
    pitchT += (clamp((aheadY - groundY) / 36, -0.3, 0.3) - pitchT) * kp;
    pitchS += (pitchT - pitchS) * kp;
    const boosting = (me.flags & CarFlag.Boosting) !== 0;
    boostK += ((boosting && !reduced ? 1 : 0) - boostK) * lowpassK(dt, boosting ? 6 : 3);
    const f = focalLength(W, H) * (1 + 0.07 * boostK);
    // No camera shake: on phones even a 1-4 px oscillation reads as the whole picture trembling.
    const cxs = W * 0.5;
    const cy = H * HORIZON_FRAC + pitchS * f * 0.45;
    const camY = groundY + CAM_HEIGHT;
    telCy = cy;
    telCamY = camY;
    telF = f;
    const camXm = myX * CAM_X_FACTOR * HW;
    // curve is constant per segment; feeding it raw into heading/roll steps them every ~3 frames at speed
    curveS += (curve[base] - curveS) * lowpassK(dt, 8);
    const curveHere = curveS;
    heading += curveHere * Math.max(me.v, 0) * dt;

    // ---- pass 1: project front to back, find visible segments and crest clip rows
    let x = 0;
    let dx = -curve[base] * frac * CURVE_K;
    for (let n = 0; n <= drawN + 1; n++) {
      const idx = (base + n) % segCount;
      rX[n] = x - camXm;
      rY[n] = yArr[idx] - camY;
      rZ[n] = (n - frac) * SEG_LEN;
      x += dx;
      dx += curve[idx] * CURVE_K;
    }
    let top = H + 2;
    for (let n = 0; n < drawN; n++) {
      const zN = rZ[n];
      const zF = rZ[n + 1];
      clip[n] = top;
      carHead[n] = -1;
      if (zF <= NEAR) {
        valid[n] = 0;
        vis[n] = 0;
        continue;
      }
      let nx = rX[n];
      let ny = rY[n];
      let nz = zN;
      if (zN < NEAR) {
        const t = (NEAR - zN) / (zF - zN);
        nx += (rX[n + 1] - nx) * t;
        ny += (rY[n + 1] - ny) * t;
        nz = NEAR;
      }
      const sN = f / nz;
      const sF = f / zF;
      ax1[n] = cxs + nx * sN;
      ay1[n] = cy - ny * sN;
      as1[n] = sN;
      aw1[n] = HW * sN;
      ax2[n] = cxs + rX[n + 1] * sF;
      ay2[n] = cy - rY[n + 1] * sF;
      aw2[n] = HW * sF;
      valid[n] = 1;
      if (ay2[n] < top) {
        vis[n] = 1;
        top = ay2[n];
      } else vis[n] = 0;
    }
    carHead[drawN] = -1;

    // bucket cars by segment
    const maxZ = (drawN - 1) * SEG_LEN;
    for (let s = 0; s < FIELD_SIZE; s++) {
      const car = cars[s];
      carNext[s] = -1;
      if (!car) continue;
      const cs = car.ps + (car.s - car.ps) * alpha;
      let d = (cs - camS) % len;
      if (d > len / 2) d -= len;
      else if (d < -len / 2) d += len;
      if (d < 1.5 || d >= maxZ) {
        carZ[s] = -1;
        continue;
      }
      const u = d / SEG_LEN + frac;
      const n = Math.floor(u);
      if (n >= drawN) {
        carZ[s] = -1;
        continue;
      }
      carZ[s] = d;
      let wc = (camS + d) % len;
      if (wc < 0) wc += len;
      carRelY[s] = smoothHeight(yArr, segCount, wc) - camY;
      carSeg[s] = n;
      carFrac[s] = u - n;
      carXi[s] = car.px + (car.x - car.px) * alpha;
      carNext[s] = carHead[n];
      carHead[n] = s;
    }

    // ---- backdrop
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    // No camera roll or any whole-scene transform: toggling one (the old roll + 1.035 zoom) popped the whole picture.
    const hyBd = bd.h * HORIZON_FRAC;
    if (cy > hyBd) {
      ctx.fillStyle = th.skyTop;
      ctx.fillRect(0, 0, W, cy - hyBd + 1);
      calls++;
    }
    ctx.drawImage(bd.sky, 0, cy - hyBd);
    calls++;
    if (bd.aurora) {
      const ao = (nowMs * 0.012) % bd.layerW;
      ctx.globalAlpha = 0.72 + 0.28 * Math.sin(nowMs * 0.0007);
      const sw = Math.min(W, bd.layerW - ao);
      ctx.drawImage(bd.aurora, ao, 0, sw, bd.aurora.height, 0, cy - bd.aurora.height, sw, bd.aurora.height);
      if (sw < W) ctx.drawImage(bd.aurora, 0, 0, W - sw, bd.aurora.height, sw, cy - bd.aurora.height, W - sw, bd.aurora.height);
      ctx.globalAlpha = 1;
      calls += 2;
    }
    for (let k = 0; k < 3; k++) {
      const off = (((heading * W * 0.0017 * (0.3 + k * 0.45)) % bd.layerW) + bd.layerW) % bd.layerW;
      const sw = Math.min(W, bd.layerW - off);
      const dy = cy - bd.layerH + 1;
      ctx.drawImage(bd.layers[k], off, 0, sw, bd.layerH, 0, dy, sw, bd.layerH);
      if (sw < W) ctx.drawImage(bd.layers[k], 0, 0, W - sw, bd.layerH, sw, dy, W - sw, bd.layerH);
      calls += 2;
    }
    if (bd.heat) {
      ctx.globalAlpha = 0.7 + 0.3 * Math.sin(nowMs * 0.003);
      ctx.drawImage(bd.heat, Math.sin(nowMs * 0.004) * 3, cy - bd.heat.height * 0.75);
      ctx.globalAlpha = 1;
      calls++;
    }
    ctx.fillStyle = pal.ground0[FOG_STEPS - 1];
    ctx.fillRect(0, cy, W, H - cy + 1);
    calls++;

    // ---- pass 2: back to front
    const g0 = pal.ground0;
    const rd0 = pal.road0;
    const ru0 = pal.rumble0;
    const ru1 = pal.rumble1;
    const sea = th.sea;
    const sceneryA = sc.props;
    const scn = sc.scenery;
    const orbB = sc.orbs;
    const nightGlow = th.glowEdges;
    const myLap = Math.floor(myS / len);
    let curAlpha = 1;

    for (let n = drawN - 1; n >= 0; n--) {
      if (!valid[n]) continue;
      const idx = (base + n) % segCount;
      // fog from the segment's real distance, so colour steps travel with the world instead of hopping a segment at a time
      const fq = ((n + 0.5 - frac) * 8) | 0;
      const fi = fogQ[fq > 0 ? fq : 0];
      const px1 = ax1[n];
      const py1 = ay1[n];
      const pw1 = aw1[n];
      const px2 = ax2[n];
      const py2 = ay2[n];
      const pw2 = aw2[n];
      if (vis[n]) {
        segs++;
        // Every horizontal edge is snapped to a whole pixel row (the near edge one row lower, so neighbours
        // overlap): a fractional edge is anti-aliased, and the half-covered row let the lighter ground
        // colour bleed through as a faint horizontal line crawling over the road.
        const dy = py1 - py2;
        const ey = Math.round(py1) + 1;
        // One extra row towards the horizon so a strip always covers the seam row above it.
        const ty = Math.round(py2) - 1;
        const kx = dy > 0.5 ? (px1 - px2) / dy : 0;
        const kw = dy > 0.5 ? (pw1 - pw2) / dy : 0;
        const ex = px2 + kx * (ey - py2);
        const ew = pw2 + kw * (ey - py2);
        const tx = px2 + kx * (ty - py2);
        const tw = pw2 + kw * (ty - py2);
        // Uniform ground and road (no alternating bands): bands strobe as horizontal lines at speed.
        ctx.fillStyle = g0[fi];
        if (ey > ty) ctx.fillRect(0, ty, W, ey - ty);
        calls++;
        if (sea) {
          ctx.fillStyle = pal.sea0[fi];
          ctx.beginPath();
          ctx.moveTo(0, ty);
          ctx.lineTo(tx - sea.shore * tw, ty);
          ctx.lineTo(ex - sea.shore * ew, ey);
          ctx.lineTo(0, ey);
          ctx.closePath();
          ctx.fill();
          calls++;
        }
        // rumble strips
        ctx.fillStyle = (idx >> 1) & 1 ? ru1[fi] : ru0[fi];
        ctx.beginPath();
        ctx.moveTo(ex - ew * 1.13, ey);
        ctx.lineTo(ex - ew, ey);
        ctx.lineTo(tx - tw, ty);
        ctx.lineTo(tx - tw * 1.13, ty);
        ctx.closePath();
        ctx.moveTo(ex + ew, ey);
        ctx.lineTo(ex + ew * 1.13, ey);
        ctx.lineTo(tx + tw * 1.13, ty);
        ctx.lineTo(tx + tw, ty);
        ctx.closePath();
        ctx.fill();
        calls++;
        // road
        const roadCol = rd0[fi];
        ctx.fillStyle = roadCol;
        ctx.beginPath();
        ctx.moveTo(ex - ew, ey);
        ctx.lineTo(ex + ew, ey);
        ctx.lineTo(tx + tw, ty);
        ctx.lineTo(tx - tw, ty);
        ctx.closePath();
        ctx.fill();
        calls++;
        if (idx < 2) {
          // start / finish chequer
          ctx.fillStyle = '#f4f1ea';
          ctx.fill();
          ctx.fillStyle = '#14131f';
          ctx.beginPath();
          for (let r = 0; r < 2; r++) {
            const ta = r * 0.5;
            const tb = ta + 0.5;
            const lxA = ex + (tx - ex) * ta;
            const lxB = ex + (tx - ex) * tb;
            const wA = ew + (tw - ew) * ta;
            const wB = ew + (tw - ew) * tb;
            const yA = ey + (ty - ey) * ta;
            const yB = ey + (ty - ey) * tb;
            for (let c = (r + idx) & 1; c < 12; c += 2) {
              const u0 = -1 + c / 6;
              const u1 = -1 + (c + 1) / 6;
              ctx.moveTo(lxA + wA * u0, yA);
              ctx.lineTo(lxA + wA * u1, yA);
              ctx.lineTo(lxB + wB * u1, yB);
              ctx.lineTo(lxB + wB * u0, yB);
              ctx.closePath();
            }
          }
          ctx.fill();
          calls += 2;
        }
        // edge lines
        const ew0 = 0.93;
        const lw = nightGlow ? 0.04 : 0.025;
        ctx.fillStyle = pal.edge[fi];
        ctx.beginPath();
        ctx.moveTo(ex - ew * (ew0 + lw), ey);
        ctx.lineTo(ex - ew * ew0, ey);
        ctx.lineTo(tx - tw * ew0, ty);
        ctx.lineTo(tx - tw * (ew0 + lw), ty);
        ctx.closePath();
        ctx.moveTo(ex + ew * ew0, ey);
        ctx.lineTo(ex + ew * (ew0 + lw), ey);
        ctx.lineTo(tx + tw * (ew0 + lw), ty);
        ctx.lineTo(tx + tw * ew0, ty);
        ctx.closePath();
        ctx.fill();
        calls++;
        // lane dashes
        if ((idx & 3) < 2) {
          ctx.fillStyle = pal.lane[fi];
          ctx.beginPath();
          const l0 = 0.3 - 0.01;
          const l1 = 0.3 + 0.01;
          ctx.moveTo(ex - ew * l1, ey);
          ctx.lineTo(ex - ew * l0, ey);
          ctx.lineTo(tx - tw * l0, ty);
          ctx.lineTo(tx - tw * l1, ty);
          ctx.closePath();
          ctx.moveTo(ex + ew * l0, ey);
          ctx.lineTo(ex + ew * l1, ey);
          ctx.lineTo(tx + tw * l1, ty);
          ctx.lineTo(tx + tw * l0, ty);
          ctx.closePath();
          ctx.fill();
          calls++;
        }
      }

      // ---- sprites standing on this segment's near edge
      const cl = clip[n];
      const sN = as1[n];
      const fa = pal.spriteAlpha[fi] * Math.min(1, (drawN - n) * 6 / drawN);
      for (let k = scn.first[idx]; k < scn.first[idx + 1]; k++) {
        let sp = scn.sprite[k];
        const alt = scn.alt[k];
        if (alt >= 0 && (((nowMs / 650 + scn.phase[k]) | 0) & 1) === 1) sp = alt;
        const u = (sN / sceneryA.ppm[sp]) * scn.scale[k];
        const dw = sceneryA.w[sp] * u;
        if (dw < 1.5) continue;
        const dh = sceneryA.h[sp] * u;
        const ddx = px1 + scn.x[k] * sN - dw * 0.5;
        if (ddx > W || ddx + dw < 0) continue;
        const ddy = py1 - sceneryA.ay[sp] * u;
        const vf = visibleFraction(ddy, dh, cl);
        if (vf <= 0) continue;
        if (fa !== curAlpha) {
          ctx.globalAlpha = fa;
          curAlpha = fa;
        }
        ctx.drawImage(sceneryA.canvas, sceneryA.x[sp], sceneryA.y[sp], sceneryA.w[sp], sceneryA.h[sp] * vf, ddx, ddy, dw, dh * vf);
        calls++;
        sprs++;
      }
      // orbs and prisms
      for (let k = orbB.first[idx]; k < orbB.first[idx + 1]; k++) {
        const oi = orbB.idx[k];
        const od = race.orbs[oi];
        const oz = (n - frac) * SEG_LEN + (od.s - idx * SEG_LEN);
        if (oz < CAM_BACK) continue;
        if (Math.floor((camS + oz) / len) === myLap && race.orbTaken[oi]) continue;
        const sc2 = f / oz;
        const fo = (od.s - idx * SEG_LEN) / SEG_LEN;
        const orx = rX[n] + (rX[n + 1] - rX[n]) * fo + od.x * HW;
        const ory = rY[n] + (rY[n + 1] - rY[n]) * fo;
        const spi = od.kind === 1 ? sc.idx.prism : sc.idx.orb;
        const pulse = od.kind === 1 ? 1 : 1 + 0.09 * Math.sin(nowMs * 0.008 + oi * 1.7);
        const u = (sc2 / sceneryA.ppm[spi]) * pulse;
        let dw = sceneryA.w[spi] * u;
        if (dw < 1.5) continue;
        const dh = sceneryA.h[spi] * u;
        if (od.kind === 1) dw *= 0.5 + 0.5 * Math.abs(Math.cos(nowMs * 0.003 + oi));
        const bob = Math.sin(nowMs * 0.004 + oi * 0.9) * 0.18 * sc2 + 0.35 * sc2;
        const ddx = cxs + orx * sc2 - dw * 0.5;
        if (ddx > W || ddx + dw < 0) continue;
        const ddy = cy - ory * sc2 - sceneryA.ay[spi] * u - bob;
        const vf = visibleFraction(ddy, dh, cl);
        if (vf <= 0) continue;
        if (fa !== curAlpha) {
          ctx.globalAlpha = fa;
          curAlpha = fa;
        }
        ctx.drawImage(sceneryA.canvas, sceneryA.x[spi], sceneryA.y[spi], sceneryA.w[spi], sceneryA.h[spi] * vf, ddx, ddy, dw, dh * vf);
        calls++;
        sprs++;
      }
      // cars
      for (let s = carHead[n]; s >= 0; s = carNext[s]) {
        if (curAlpha !== 1) {
          ctx.globalAlpha = 1;
          curAlpha = 1;
        }
        drawCar(s, n, sc, fa, cxs, cy, f, cl, nowMs, s === race.cfg.localSlot, cars[s].flags, cars[s].steer, race);
      }
    }
    if (curAlpha !== 1) ctx.globalAlpha = 1;

    // ---- screen space
    if (bd.haze) {
      ctx.globalAlpha = th.weather === 'snow' ? 0.35 : 0.55;
      ctx.drawImage(bd.haze, 0, cy - bd.haze.height * 0.55);
      ctx.globalAlpha = 1;
      calls++;
    }
    calls += drawWeather(ctx, pools, W, H, dt, curveHere, dprUsed, reduced);
    if (boostK > 0.03) {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.globalAlpha = boostK;
      ctx.lineWidth = Math.max(1, dprUsed * 1.2);
      ctx.beginPath();
      const maxR = Math.hypot(W, H) * 0.6;
      for (let i = 0; i < 26; i++) {
        const a = i * 2.399 + 0.3;
        const ph = (nowMs * 0.0016 + i * 0.37) % 1;
        const r0 = maxR * (0.28 + ph * 0.6);
        const r1 = r0 + maxR * (0.08 + 0.1 * ph);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        ctx.moveTo(cxs + ca * r0, cy + sa * r0 * 0.8);
        ctx.lineTo(cxs + ca * r1, cy + sa * r1 * 0.8);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      calls++;
    }
    ctx.globalAlpha = clamp(0.3 + (reduced ? 0 : boostK * 0.45), 0, 0.85);
    ctx.drawImage(bd.vignette, 0, 0);
    ctx.globalAlpha = 1;
    calls++;
    void wasOffroad;
  }

  function drawCar(slot: number, n: number, sc: Scene, fogA: number, cxs: number, cy: number, f: number, cl: number, nowMs: number, local: boolean, flags: number, steer: number, race: RaceState): void {
    const z = carZ[slot];
    const scale = f / z;
    const fo = carFrac[slot];
    const sx = cxs + (rX[n] + (rX[n + 1] - rX[n]) * fo + carXi[slot] * HW) * scale;
    const sy = cy - carRelY[slot] * scale;
    if (local) telCarY = sy;
    const u = scale / PX_PER_M;
    const dw = CELL_W * u;
    const dh = CELL_H * u;
    if (dw < 2) return;
    const dx = sx - dw * 0.5;
    const dy = sy - BASE_Y * u;
    if (dx > W || dx + dw < 0) return;
    const vf = visibleFraction(dy, dh, cl);
    if (vf <= 0) return;
    const A = sc.cars;
    const P = sc.props;
    // hysteresis: enter a side frame at 0.34, leave it below 0.22, so a steer hovering near 0.28 cannot flicker
    let frame = carFrameS[slot];
    if (frame === 1) frame = steer < -0.34 ? 0 : steer > 0.34 ? 2 : 1;
    else if (frame === 0) frame = steer > -0.22 ? 1 : 0;
    else frame = steer < 0.22 ? 1 : 2;
    carFrameS[slot] = frame;
    const sp = sc.carBase[slot] + frame;
    let a = carAlpha[slot];
    if ((flags & CarFlag.Lost) !== 0 && a > 0.5) a = 0.5;
    const th = sc.theme;
    const boosting = (flags & CarFlag.Boosting) !== 0;
    ctx.globalAlpha = a;
    // shadow
    {
      const si = sc.idx.shadow;
      const su = scale / P.ppm[si];
      const sw = P.w[si] * su;
      ctx.drawImage(P.canvas, P.x[si], P.y[si], P.w[si], P.h[si], sx - sw * 0.5, sy - P.ay[si] * su, sw, P.h[si] * su);
      calls++;
    }
    // night headlight pool
    if (th.night && z < 160) {
      const ci = sc.idx.cone;
      const cu = scale / P.ppm[ci];
      const cw = P.w[ci] * cu;
      const ch = clamp(CAM_HEIGHT * f * (1 / z - 1 / (z + 9)), 2, H * 0.4);
      ctx.drawImage(P.canvas, P.x[ci], P.y[ci], P.w[ci], P.h[ci], sx - cw * 0.5, sy - ch - 2 * u, cw, ch);
      calls++;
    }
    if (boosting) {
      ctx.globalCompositeOperation = 'lighter';
      const gi = sc.idx.underglow;
      const gu = (scale / P.ppm[gi]) * 1.5;
      const gw = P.w[gi] * gu;
      ctx.drawImage(P.canvas, P.x[gi], P.y[gi], P.w[gi], P.h[gi], sx - gw * 0.5, sy - P.ay[gi] * gu - 4 * u, gw, P.h[gi] * gu);
      ctx.globalCompositeOperation = 'source-over';
      calls++;
    }
    // body (the local car tilts into the steering)
    if (local) tiltS += (-steer * 0.045 - tiltS) * 0.35;
    const tilt = local ? tiltS : 0;
    if (tilt > 0.0006 || tilt < -0.0006) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(tilt);
      ctx.drawImage(A.canvas, A.x[sp], A.y[sp], A.w[sp], A.h[sp], -dw * 0.5, -BASE_Y * u, dw, dh);
      if ((flags & CarFlag.Braking) !== 0) {
        ctx.globalCompositeOperation = 'lighter';
        const bi = sc.brakeBase[sc.carShape[slot]] + frame;
        ctx.drawImage(A.canvas, A.x[bi], A.y[bi], A.w[bi], A.h[bi], -dw * 0.5, -BASE_Y * u, dw, dh);
        ctx.globalCompositeOperation = 'source-over';
        calls++;
      }
      ctx.restore();
    } else {
      ctx.drawImage(A.canvas, A.x[sp], A.y[sp], A.w[sp], A.h[sp] * vf, dx, dy, dw, dh * vf);
      if ((flags & CarFlag.Braking) !== 0) {
        ctx.globalCompositeOperation = 'lighter';
        const bi = sc.brakeBase[sc.carShape[slot]] + frame;
        ctx.drawImage(A.canvas, A.x[bi], A.y[bi], A.w[bi], A.h[bi] * vf, dx, dy, dw, dh * vf);
        ctx.globalCompositeOperation = 'source-over';
        calls++;
      }
    }
    calls++;
    sprs++;
    if (boosting) {
      const an = carAnchors(SHAPES[sc.carShape[slot]]);
      const fi2 = (((nowMs / 60) | 0) & 1) === 0 ? sc.idx.flame0 : sc.idx.flame1;
      const fu = (scale / P.ppm[fi2]) * (0.95 + 0.2 * Math.sin(nowMs * 0.05 + slot));
      const fw = P.w[fi2] * fu;
      const fh = P.h[fi2] * fu;
      ctx.globalCompositeOperation = 'lighter';
      for (let side = 0; side < 2; side++) {
        const ex = sx + (side === 0 ? an.exL : an.exR) * u;
        const ey = sy + an.exY * u;
        ctx.drawImage(P.canvas, P.x[fi2], P.y[fi2], P.w[fi2], P.h[fi2], ex - fw * 0.5, ey - (P.ay[fi2] - 1.9 * P.ppm[fi2]) * fu, fw, fh);
        calls++;
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
    // draft streaks and off-road dust for the local car
    if (local) {
      if ((flags & CarFlag.Drafting) !== 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = Math.max(1, dprUsed * 1.4);
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const side = i & 1 ? 1 : -1;
          const ph = (nowMs * 0.0035 + i * 0.173) % 1;
          const lx = sx + side * dw * (0.62 + ((i * 37) % 10) * 0.025);
          const ly = sy - dh * (0.1 + ph * 0.7);
          ctx.moveTo(lx, ly);
          ctx.lineTo(lx + side * dw * 0.03, ly + dh * 0.18);
        }
        ctx.stroke();
        calls++;
      }
      if ((flags & CarFlag.Offroad) !== 0 && me_v(race) > 8) {
        emitPuff(pools, sx - dw * 0.3, sy - 2 * u, -2, dw * 0.03);
        emitPuff(pools, sx + dw * 0.3, sy - 2 * u, 2, dw * 0.03);
      }
    }
    // partner name tag
    const tag = sc.tags[slot];
    if (tag && z < 220) {
      const ts = clamp(W / 1100, 0.8, 1.7) * clamp(110 / z, 0.55, 1);
      const tw = tag.width * ts;
      const th2 = tag.height * ts;
      ctx.globalAlpha = a * clamp(fogA + 0.2, 0, 1);
      ctx.drawImage(tag, sx - tw * 0.5, dy - th2 - 4 * ts, tw, th2);
      ctx.globalAlpha = 1;
      calls++;
    }
    calls += bubbles.draw(ctx, slot, sx, dy, tag && z < 220 ? tag.height : 0, W, z, nowMs);
  }

  function me_v(race: RaceState): number {
    const m = race.cars[race.cfg.localSlot];
    return m ? m.v : 0;
  }

  return {
    setScene,
    resize(w, h, dpr) {
      cssW = Math.max(1, w);
      cssH = Math.max(1, h);
      dprIn = dpr > 0 ? dpr : 1;
      applyBacking();
    },
    setQuality(q) {
      quality = q;
      drawN = DRAW_DISTANCE[q];
      rebuildFog();
      applyBacking();
      if (scene) setWeather(pools, scene.theme.weather, q);
    },
    draw,
    stats: () => ({ drawCalls: calls, segmentsDrawn: segs, spritesDrawn: sprs }),
    setCarAlpha(slot, a) {
      if (slot >= 0 && slot < FIELD_SIZE) carAlpha[slot] = a < 0 ? 0 : a > 1 ? 1 : a;
    },
    showBubble: bubbles.show,
    dispose() {
      scene = null;
    },
    debug: () => ({
      atlasBuilds: scene ? scene.atlasBuilds : 0,
      bubbleBuilds: bubbles.builds,
      canvasesCreated: created,
      pools: poolSizes(pools),
      scratch: [rX.length, ay1.length, clip.length, carHead.length],
      drawDistance: drawN,
      backing: { w: W, h: H, dpr: dprUsed },
      cam: { cy: telCy, camY: telCamY, f: telF, carY: telCarY },
    }),
  };
}

export function createRenderer(canvas: HTMLCanvasElement): Renderer {
  return createRendererWith(canvas);
}
