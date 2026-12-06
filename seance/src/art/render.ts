// The card painter (docs/PLAN.md 8.5-8.7): pure functions from a card id to SVG markup. Same id, same picture, everywhere.
// No React here on purpose: the UI wraps these strings (src/art/Cards.tsx), the tests and the contact sheet use them directly.
import { memory, vision } from '../engine/ids.ts';
import { rng } from '../shared/rng.ts';
import type { MannerId, MemoryId, MotifId, PaletteId, VisionId } from '../shared/types.ts';
import { motifSvg, type MotifColors } from './motifs.ts';
import { PALETTES, PHOTO_EDGE, PHOTO_EDGE_SHADE } from './palette.ts';

export const CARD_W = 300;
export const CARD_H = 420;

type Rnd = () => number;
const f1 = (n: number) => Math.round(n * 10) / 10;
const between = (rnd: Rnd, a: number, b: number) => a + rnd() * (b - a);
const sign = (rnd: Rnd) => (rnd() < 0.5 ? -1 : 1);

export function mix(a: string, b: string, t: number): string {
  const p = (h: string, i: number) => parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0')).join('');
}
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

// ---------- arrangements ----------

/** One copy of the motif. u, v: 0..1 inside the area; s: size as a share of the area's width; r: degrees. */
export interface Place { u: number; v: number; s: number; r: number; flip?: boolean; o?: number; alt?: boolean }
/** Abstract helper lines of a manner (never motif shapes), in area units: [u1, v1, u2, v2]. */
export interface Arrangement { places: Place[]; lines: number[][]; ring?: number; horizon?: number }

export function arrange(manner: MannerId, rnd: Rnd): Arrangement {
  switch (manner) {
    case 'solo':
      return { places: [{ u: 0.5 + between(rnd, -0.04, 0.04), v: 0.5 + between(rnd, -0.05, 0.03), s: 0.56, r: between(rnd, -9, 9) }], lines: [] };
    case 'giant':
      return { places: [{ u: 0.5 + sign(rnd) * between(rnd, 0.08, 0.2), v: 0.5 + sign(rnd) * between(rnd, 0.04, 0.14), s: between(rnd, 1.35, 1.6), r: between(rnd, -22, 22) }], lines: [] };
    case 'swarm': {
      const places: Place[] = [];
      const cols = 4; const rows = 5;
      const skip = new Set<number>(); while (skip.size < 6) skip.add(Math.floor(rnd() * cols * rows));
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const jx = between(rnd, -0.07, 0.07); const jy = between(rnd, -0.05, 0.05); const s = between(rnd, 0.13, 0.27); const r = between(rnd, -40, 40);
        if (skip.has(j * cols + i)) continue;
        places.push({ u: (i + 0.5) / cols + jx, v: (j + 0.5) / rows + jy, s, r, alt: (i + j) % 3 === 0 });
      }
      return { places, lines: [] };
    }
    case 'row': {
      const up = rnd() < 0.5; const places: Place[] = []; const lines: number[][] = [];
      for (let i = 0; i < 5; i++) {
        const t = i / 4; const u = 0.11 + t * 0.74; const v = (up ? 0.74 - t * 0.4 : 0.3 + t * 0.4) - Math.sin(t * Math.PI) * 0.06;
        places.push({ u, v, s: 0.14 + t * 0.2, r: between(rnd, -5, 5), alt: i % 2 === 1 });
      }
      for (let i = 0; i < 4; i++) lines.push([places[i].u, places[i].v + places[i].s * 0.7, places[i + 1].u, places[i + 1].v + places[i + 1].s * 0.7]);
      return { places, lines };
    }
    case 'ring': {
      const n = 8; const a0 = between(rnd, 0, 45); const places: Place[] = [];
      for (let i = 0; i < n; i++) {
        const a = a0 + (i * 360) / n; const rad = (a * Math.PI) / 180;
        places.push({ u: 0.5 + Math.sin(rad) * 0.33, v: 0.5 - Math.cos(rad) * 0.33 * 0.78, s: 0.2, r: a, alt: i % 2 === 1 });
      }
      return { places, lines: [], ring: 0.33 };
    }
    case 'fall': {
      const n = 6; const places: Place[] = []; const lines: number[][] = [];
      const us = [0.16, 0.42, 0.7, 0.3, 0.58, 0.84];
      for (let i = 0; i < n; i++) {
        const u = us[i] + between(rnd, -0.05, 0.05); const v = 0.14 + (i / (n - 1)) * 0.72 + between(rnd, -0.03, 0.03); const s = between(rnd, 0.19, 0.27);
        places.push({ u, v, s, r: 25 * i + between(rnd, -15, 15), o: 0.55 + 0.45 * (i / (n - 1)), alt: i % 3 === 1 });
        lines.push([u - 0.03, v - s * 0.6 - 0.16, u - 0.03, v - s * 0.6 - 0.02], [u + 0.035, v - s * 0.6 - 0.1, u + 0.035, v - s * 0.6 - 0.01]);
      }
      return { places, lines };
    }
    case 'mirror': {
      const r = between(rnd, -6, 6); const u = 0.5 + between(rnd, -0.05, 0.05);
      return { places: [{ u, v: 0.29, s: 0.44, r }, { u, v: 0.74, s: 0.44, r, flip: true, o: 0.42 }], lines: [], horizon: 0.515 };
    }
    default: {   // tower
      const places: Place[] = []; const lean = between(rnd, -0.025, 0.025); const sizes = [0.36, 0.3, 0.25, 0.2, 0.16];
      let v = 0.93;
      sizes.forEach((s, i) => { v -= s * 0.36; places.push({ u: 0.5 + lean * i * i * 0.5, v, s, r: (i % 2 ? 1 : -1) * between(rnd, 3, 9), alt: i % 2 === 1 }); v -= s * 0.36; });
      return { places, lines: [[0.3, 0.945, 0.7, 0.945]] };
    }
  }
}

interface Area { x: number; y: number; w: number; h: number }

function drawPlaces(motif: MotifId, arr: Arrangement, a: Area, main: MotifColors, alt: MotifColors): string {
  return arr.places.map((p) => {
    const k = (p.s * a.w) / 100;
    const t = `translate(${f1(a.x + p.u * a.w)} ${f1(a.y + p.v * a.h)}) rotate(${f1(p.r)}) scale(${f1(k * 100) / 100} ${f1((p.flip ? -k : k) * 100) / 100})`;
    return `<g transform="${t}"${p.o !== undefined ? ` opacity="${f1(p.o * 100) / 100}"` : ''}>${motifSvg(motif, p.alt ? alt : main)}</g>`;
  }).join('');
}

function drawLines(arr: Arrangement, a: Area, color: string, opacity: number): string {
  let s = '';
  const X = (u: number) => f1(a.x + u * a.w); const Y = (v: number) => f1(a.y + v * a.h);
  if (arr.lines.length) s += `<path d="${arr.lines.map((l) => `M${X(l[0])} ${Y(l[1])}L${X(l[2])} ${Y(l[3])}`).join('')}" stroke="${color}" stroke-opacity="${opacity}" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 7" fill="none"/>`;
  if (arr.ring) s += `<ellipse cx="${X(0.5)}" cy="${Y(0.5)}" rx="${f1(arr.ring * a.w)}" ry="${f1(arr.ring * 0.78 * a.h)}" fill="none" stroke="${color}" stroke-opacity="${opacity * 0.7}" stroke-width="1.5" stroke-dasharray="2 9" stroke-linecap="round"/>`;
  if (arr.horizon) {
    const y = a.y + arr.horizon * a.h; let d = `M${X(0)} ${f1(y)}L${X(1)} ${f1(y)}`;
    for (let i = 1; i <= 5; i++) { const w = a.w * (0.34 - i * 0.045); const yy = y + i * a.h * 0.075; d += `M${f1(a.x + a.w / 2 - w)} ${f1(yy)}L${f1(a.x + a.w / 2 + w)} ${f1(yy)}`; }
    s += `<path d="${d}" stroke="${color}" stroke-opacity="${opacity}" stroke-width="2" stroke-linecap="round" fill="none"/>`;
  }
  return s;
}

/** Abstract texture: 0 grain, 1 mist bands, 2 slanted hatch, 3 ripples. Never a motif shape. */
function texture(kind: number, rnd: Rnd, a: Area, color: string, opacity: number): string {
  if (kind === 0) {
    let d = '';
    for (let i = 0; i < 70; i++) { const r = between(rnd, 0.6, 1.8); d += `M${f1(a.x + rnd() * a.w)} ${f1(a.y + rnd() * a.h)}h${f1(r)}`; }
    return `<path d="${d}" stroke="${color}" stroke-opacity="${opacity * 1.6}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`;
  }
  if (kind === 1) {
    let s = '';
    for (let i = 0; i < 4; i++) s += `<ellipse cx="${f1(a.x + rnd() * a.w)}" cy="${f1(a.y + (0.15 + 0.22 * i + rnd() * 0.1) * a.h)}" rx="${f1(a.w * between(rnd, 0.45, 0.8))}" ry="${f1(a.h * between(rnd, 0.025, 0.05))}" fill="${color}" fill-opacity="${opacity}"/>`;
    return s;
  }
  if (kind === 2) {
    let d = ''; const step = between(rnd, 13, 19); const lean = sign(rnd) * a.h * 0.35;
    for (let x = -a.h; x < a.w + a.h; x += step) d += `M${f1(a.x + x)} ${a.y}L${f1(a.x + x + lean)} ${a.y + a.h}`;
    return `<path d="${d}" stroke="${color}" stroke-opacity="${opacity * 0.8}" stroke-width="1" fill="none"/>`;
  }
  let s = ''; const cx = a.x + between(rnd, 0.2, 0.8) * a.w; const cy = a.y + between(rnd, 0.6, 1.05) * a.h;
  for (let i = 1; i <= 7; i++) s += `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(i * a.w * 0.13)}" ry="${f1(i * a.w * 0.075)}" fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="1.2"/>`;
  return s;
}

const svgOpen = (label: string, cls: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_W} ${CARD_H}" class="${cls}" role="img" aria-label="${label}" preserveAspectRatio="xMidYMid meet">`;

// ---------- a dream ----------

/** A dream card: a luminous thing in the night. `label` is the aria-label (the UI passes UK.aria.vision). */
export function visionSvg(id: VisionId, label = ''): string {
  const v = vision(id); const p = PALETTES[v.palette];
  const rnd = rng(v.seed ^ fnv1a(id)); const u = 'v' + fnv1a(id).toString(36);
  const a: Area = { x: 0, y: 0, w: CARD_W, h: CARD_H };
  const tilt = between(rnd, -0.35, 0.35);
  const arr = arrange(v.manner, rnd);
  const tex = Math.floor(rnd() * 4);
  const cut = mix(p.night1, p.night2, 0.45);
  const main: MotifColors = { fig: p.fig, cut, glow: p.glow };
  const alt: MotifColors = { fig: mix(p.fig, p.night2, 0.38), cut, glow: p.glow };
  const focus = arr.places.length <= 2 ? arr.places[0] : { u: 0.5, v: 0.5 };
  const mist = [0, 1, 2].map((i) => `<ellipse cx="${f1(between(rnd, 0, CARD_W))}" cy="${f1(CARD_H - 8 - i * 26 + between(rnd, -8, 8))}" rx="${f1(between(rnd, 150, 240))}" ry="${f1(between(rnd, 14, 26))}" fill="${p.night1}" fill-opacity="${0.5 - i * 0.12}"/>`).join('');
  return svgOpen(label, 'card card-vision')
    + `<defs><linearGradient id="${u}n" x1="${f1(0.5 - tilt)}" y1="0" x2="${f1(0.5 + tilt)}" y2="1"><stop offset="0" stop-color="${p.night1}"/><stop offset="1" stop-color="${p.night2}"/></linearGradient>`
    + `<radialGradient id="${u}h"><stop offset="0" stop-color="${p.glow}" stop-opacity=".34"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/></radialGradient>`
    + `<radialGradient id="${u}e" cx=".5" cy=".5" r=".75"><stop offset=".62" stop-color="${p.night1}" stop-opacity="0"/><stop offset="1" stop-color="${p.night1}" stop-opacity=".8"/></radialGradient>`
    + `<clipPath id="${u}c"><rect width="${CARD_W}" height="${CARD_H}" rx="18"/></clipPath></defs>`
    + `<g clip-path="url(#${u}c)"><rect width="${CARD_W}" height="${CARD_H}" fill="url(#${u}n)"/>`
    + texture(tex, rnd, a, p.glow, 0.09)
    + `<circle cx="${f1(focus.u * CARD_W)}" cy="${f1(focus.v * CARD_H)}" r="190" fill="url(#${u}h)"/>`
    + drawLines(arr, a, p.glow, 0.5)
    + drawPlaces(v.motif, arr, a, main, alt)
    + mist
    + `<rect width="${CARD_W}" height="${CARD_H}" fill="url(#${u}e)"/></g>`
    + `<rect x="5" y="5" width="${CARD_W - 10}" height="${CARD_H - 10}" rx="14" fill="none" stroke="${p.glow}" stroke-opacity=".3" stroke-width="1.5"/></svg>`;
}

// ---------- a memory ----------

const EDGE = 14;                       // the white border of the photograph
const HORIZON = 0.745;                 // where the ground begins, as a share of the picture's height

/** A memory card: an old photograph. The sky and the big thing in `palette`, the ground and the small thing in `accent`. */
export function memorySvg(id: MemoryId, label = ''): string {
  const m = memory(id); const p = PALETTES[m.palette]; const ac = PALETTES[m.accent];
  const rnd = rng(m.seed ^ fnv1a(id)); const u = 'm' + fnv1a(id).toString(36);
  const pic: Area = { x: EDGE, y: EDGE, w: CARD_W - 2 * EDGE, h: CARD_H - 2 * EDGE };
  const gy = pic.y + pic.h * HORIZON;
  const sky: Area = { x: pic.x, y: pic.y + 6, w: pic.w, h: gy - pic.y - 10 };
  const arr = arrange(m.manner, rnd);
  const tex = Math.floor(rnd() * 4);
  const paper = mix(p.paper1, p.paper2, 0.5);
  const main: MotifColors = { fig: p.deep, cut: paper, glow: p.mid };
  const alt: MotifColors = { fig: p.mid, cut: paper, glow: p.deep };
  const side: MotifColors = { fig: ac.deep, cut: ac.mid, glow: ac.paper1 };
  const left = rnd() < 0.5; const sx = pic.x + pic.w * (left ? between(rnd, 0.2, 0.3) : between(rnd, 0.7, 0.8)); const ss = 0.84;
  const bump = between(rnd, 6, 14) * sign(rnd);
  const ground = `M${pic.x} ${f1(gy)}Q${f1(pic.x + pic.w * 0.3)} ${f1(gy - bump)} ${f1(pic.x + pic.w * 0.55)} ${f1(gy)}T${pic.x + pic.w} ${f1(gy + bump * 0.3)}V${pic.y + pic.h}H${pic.x}Z`;
  return svgOpen(label, 'card card-memory')
    + `<defs><linearGradient id="${u}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.paper1}"/><stop offset="1" stop-color="${p.paper2}"/></linearGradient>`
    + `<radialGradient id="${u}e" cx=".5" cy=".45" r=".8"><stop offset=".6" stop-color="${p.deep}" stop-opacity="0"/><stop offset="1" stop-color="${p.deep}" stop-opacity=".28"/></radialGradient>`
    + `<clipPath id="${u}c"><rect x="${pic.x}" y="${pic.y}" width="${pic.w}" height="${pic.h}" rx="3"/></clipPath></defs>`
    + `<rect x="1" y="1" width="${CARD_W - 2}" height="${CARD_H - 2}" rx="9" fill="${PHOTO_EDGE}" stroke="${PHOTO_EDGE_SHADE}" stroke-width="2"/>`
    + `<g clip-path="url(#${u}c)"><rect x="${pic.x}" y="${pic.y}" width="${pic.w}" height="${pic.h}" fill="url(#${u}s)"/>`
    + texture(tex, rnd, sky, p.deep, 0.07)
    + drawLines(arr, sky, p.deep, 0.4)
    + drawPlaces(m.main, arr, sky, main, alt)
    + `<path d="${ground}" fill="${ac.mid}"/><path d="${ground}" fill="${ac.deep}" fill-opacity=".22" transform="translate(0 ${f1(pic.h * 0.14)})"/>`
    + `<ellipse cx="${f1(sx)}" cy="${f1(gy + 62)}" rx="34" ry="5" fill="${ac.deep}" fill-opacity=".35"/>`
    + `<g transform="translate(${f1(sx)} ${f1(gy + 24)}) scale(${ss})">${motifSvg(m.side, side)}</g>`
    + `<rect x="${pic.x}" y="${pic.y}" width="${pic.w}" height="${pic.h}" fill="url(#${u}e)"/></g>`
    + `<rect x="${pic.x}" y="${pic.y}" width="${pic.w}" height="${pic.h}" rx="3" fill="none" stroke="${p.deep}" stroke-opacity=".35"/></svg>`;
}

/** The back of a memory that turned out to be the wrong one: the photograph lies face down. */
export function memoryBackSvg(label = ''): string {
  let d = '';
  for (let y = 40; y < CARD_H - 30; y += 22) d += `M34 ${y}H${CARD_W - 34}`;
  return svgOpen(label, 'card card-back')
    + `<rect x="1" y="1" width="${CARD_W - 2}" height="${CARD_H - 2}" rx="9" fill="${PHOTO_EDGE_SHADE}" stroke="#bfb193" stroke-width="2"/>`
    + `<path d="${d}" stroke="#bfb193" stroke-width="1.5" stroke-dasharray="3 6" fill="none"/></svg>`;
}

// ---------- fragment tiles (the ghost's hand) ----------

const TILE = (inner: string, label: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100" class="tile-art" role="img" aria-label="${label}">${inner}</svg>`;

export function motifTileSvg(id: MotifId, label = '', fig = '#f3ead6', cut = '#2a2233', glow = '#ffd98a'): string {
  return TILE(`<g transform="scale(.82)">${motifSvg(id, { fig, cut, glow })}</g>`, label);
}
export function paletteTileSvg(id: PaletteId, label = ''): string {
  const p = PALETTES[id]; const u = 'p' + id;
  return TILE(`<defs><linearGradient id="${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.night1}"/><stop offset="1" stop-color="${p.night2}"/></linearGradient></defs>`
    + `<circle r="40" fill="url(#${u})"/><path d="M-40 0A40 40 0 0 0 40 0Q20 -14 0 0T-40 0Z" fill="${p.mid}"/><circle cx="12" cy="-16" r="10" fill="${p.fig}"/><circle r="40" fill="none" stroke="${p.glow}" stroke-opacity=".5" stroke-width="2"/>`, label);
}
/** A manner as a diagram of dots: the same arrangement function with a fixed seed. */
export function mannerTileSvg(id: MannerId, label = '', color = '#f3ead6'): string {
  const arr = arrange(id, rng(7));
  const a: Area = { x: -42, y: -42, w: 84, h: 84 };
  const dots = arr.places.map((p) => `<circle cx="${f1(a.x + p.u * a.w)}" cy="${f1(a.y + p.v * a.h)}" r="${f1(Math.max(3.2, p.s * a.w * 0.42))}" fill="${color}" fill-opacity="${p.o ?? 1}"/>`).join('');
  return TILE(`<clipPath id="mt${id}"><rect x="-46" y="-46" width="92" height="92" rx="12"/></clipPath><g clip-path="url(#mt${id})">${drawLines(arr, a, color, 0.6)}${dots}</g>`, label);
}
