// The 24 motifs as path data, each drawn in a 100 x 100 box centred on (0, 0) (docs/PLAN.md 8.5).
// A motif is a list of layers, painted in order:
//   f  = filled with the figure colour (fill-rule evenodd, so inner sub-paths are holes)
//   l  = stroked with the figure colour (w = stroke width, default 4)
//   cf = filled with the cut colour (the colour behind the figure)
//   c  = stroked with the cut colour (w default 2.6)
//   g  = filled with the glow colour (o = opacity, default 1)
import type { MotifId } from '../shared/types.ts';

export interface Layer { k: 'f' | 'l' | 'cf' | 'c' | 'g'; d: string; w?: number; o?: number }

const circ = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const ell = (cx: number, cy: number, rx: number, ry: number) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const rrect = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;

export const MOTIF_ART: Record<MotifId, Layer[]> = {
  moon: [
    { k: 'f', d: 'M10 -38A38 38 0 1 0 36 14A30 30 0 1 1 10 -38Z' },
    { k: 'g', d: circ(26, -22, 3), o: 0.9 }, { k: 'g', d: circ(36, -6, 1.8), o: 0.7 },
  ],
  star: [
    { k: 'f', d: 'M0 -44Q5 -5 44 0Q5 5 0 44Q-5 5 -44 0Q-5 -5 0 -44Z' },
    { k: 'f', d: 'M0 -20Q3 -3 20 0Q3 3 0 20Q-3 3 -20 0Q-3 -3 0 -20Z M-30 -30l3 7l7 3l-7 3l-3 7l-3 -7l-7 -3l7 -3Z' },
    { k: 'g', d: circ(0, 0, 5) },
  ],
  cloud: [
    { k: 'f', d: 'M-32 22a17 17 0 0 1 -2 -34a23 23 0 0 1 42 -8a20 20 0 0 1 24 42Z' },
    { k: 'c', d: 'M-14 6a10 10 0 0 1 16 -8' },
    { k: 'l', d: 'M-18 32l-4 10M0 32l-4 10M18 32l-4 10', w: 3 },
  ],
  bird: [
    { k: 'f', d: 'M-46 -4Q-24 -34 -4 -6Q14 -38 46 -22Q22 -16 10 8L16 26L4 14Q-4 16 -12 8Q-20 0 -46 -4Z' },
    { k: 'cf', d: circ(-2, 2, 2.4) },
  ],
  moth: [
    { k: 'f', d: 'M0 2Q-32 6 -28 32Q-8 34 0 8Z' }, { k: 'f', d: 'M0 2Q32 6 28 32Q8 34 0 8Z' }, { k: 'f', d: 'M0 -6Q-30 -42 -46 -16Q-42 8 0 4Z' }, { k: 'f', d: 'M0 -6Q30 -42 46 -16Q42 8 0 4Z' },
    { k: 'cf', d: circ(-26, -14, 6) + circ(26, -14, 6) + circ(-16, 20, 3.5) + circ(16, 20, 3.5) },
    { k: 'g', d: circ(-26, -14, 2.6) + circ(26, -14, 2.6) },
    { k: 'f', d: ell(0, 2, 4.5, 20) },
    { k: 'l', d: 'M-1 -18Q-6 -34 -14 -36M1 -18Q6 -34 14 -36', w: 2.2 },
  ],
  fish: [
    { k: 'f', d: 'M-10 -17Q0 -32 12 -24L8 -9Z' }, { k: 'f', d: 'M-44 0Q-16 -28 18 -5L42 -22Q35 0 42 22L18 5Q-16 28 -44 0Z' },
    { k: 'cf', d: circ(-27, -3, 3.2) },
    { k: 'c', d: 'M-14 -11Q-7 0 -14 11M-2 -9Q4 0 -2 9' },
  ],
  wave: [
    { k: 'f', d: 'M-46 34L-46 12Q-28 6 -14 -14Q4 -40 30 -24Q46 -10 34 6Q24 14 14 4Q28 2 24 -10Q12 -22 0 -4Q-8 12 8 22Q26 30 46 20L46 34Z' },
    { k: 'c', d: 'M-40 24Q-22 20 -12 4' },
    { k: 'g', d: circ(38, -30, 2.4) + circ(44, -18, 1.6) + circ(30, -38, 1.6), o: 0.9 },
  ],
  boat: [
    { k: 'f', d: 'M-44 6L44 6L27 30L-27 30Z' }, { k: 'f', d: 'M0 -42L26 1L-26 1Z' },
    { k: 'c', d: 'M0 -42L0 1M-27 30L-12 6M27 30L12 6' },
  ],
  umbrella: [
    { k: 'f', d: 'M-44 4A44 44 0 0 1 44 4Q36.7 -7 29.3 4Q22 -7 14.7 4Q7.3 -7 0 4Q-7.3 -7 -14.7 4Q-22 -7 -29.3 4Q-36.7 -7 -44 4Z' },
    { k: 'c', d: 'M0 -40Q-16 -22 -14.7 4M0 -40Q16 -22 14.7 4', w: 2 },
    { k: 'l', d: 'M0 0L0 34Q0 44 -9 44Q-16 44 -16 36M0 -40L0 -46', w: 4 },
  ],
  lighthouse: [
    { k: 'g', d: 'M6 -27L48 -44L48 -12Z M-6 -27L-48 -44L-48 -12Z', o: 0.45 },
    { k: 'f', d: 'M-30 46Q0 30 30 46Z' }, { k: 'f', d: 'M-13 42L-8 -14L8 -14L13 42Z' }, { k: 'f', d: rect(-12, -19, 24, 5) }, { k: 'f', d: rect(-7, -33, 14, 14) }, { k: 'f', d: 'M-11 -33L0 -46L11 -33Z' },
    { k: 'c', d: 'M-10 2L10 2M-12 20L12 20', w: 6 },
    { k: 'g', d: rect(-3.5, -30, 7, 9) },
  ],
  key: [
    { k: 'f', d: circ(0, -26, 17) + circ(0, -26, 8) }, { k: 'f', d: rect(-4, -10, 8, 54) }, { k: 'f', d: rect(3, 26, 14, 6) + rect(3, 37, 10, 6) },
    { k: 'c', d: 'M-4 -4L4 -4', w: 2 },
  ],
  door: [
    { k: 'f', d: 'M-25 44L-25 -18A25 25 0 0 1 25 -18L25 44Z' },
    { k: 'c', d: 'M-15 6L-15 -16A15 15 0 0 1 15 -16L15 6Z M-15 15H15V35H-15Z', w: 2.2 },
    { k: 'g', d: circ(19, 10, 2.6) },
    { k: 'g', d: 'M-25 44L25 44L34 48L-34 48Z', o: 0.5 },
  ],
  window: [
    { k: 'g', d: rect(-26, -34, 52, 66), o: 0.35 },
    { k: 'f', d: rect(-31, -39, 62, 76) + rect(-25, -33, 22, 32) + rect(3, -33, 22, 32) + rect(-25, 5, 22, 26) + rect(3, 5, 22, 26) + rect(-37, 37, 74, 7) },
    { k: 'g', d: 'M10 -26l2 5l5 2l-5 2l-2 5l-2 -5l-5 -2l5 -2Z' },
  ],
  stairs: [
    { k: 'f', d: 'M-44 42L-44 25L-27 25L-27 8L-10 8L-10 -9L7 -9L7 -26L24 -26L24 -43L44 -43L44 42Z' },
    { k: 'c', d: 'M-27 25L44 25M-10 8L44 8M7 -9L44 -9M24 -26L44 -26', w: 1.6 },
  ],
  cup: [
    { k: 'f', d: 'M-32 -12L22 -12Q22 24 -5 24Q-32 24 -32 -12Z M-38 30L28 30L20 36L-30 36Z' },
    { k: 'l', d: 'M22 -6Q40 -6 38 6Q36 16 17 13', w: 5 },
    { k: 'l', d: 'M-14 -22Q-21 -31 -14 -40M4 -22Q-3 -31 4 -40', w: 2.4 },
    { k: 'c', d: 'M-24 -4Q-24 10 -14 16', w: 2 },
  ],
  candle: [
    { k: 'f', d: rrect(-10, -8, 20, 50, 3) + 'M-24 42L24 42L17 48L-17 48Z' }, { k: 'f', d: 'M-9 0Q-16 2 -15 13Q-12 15 -9 8Z' },
    { k: 'l', d: 'M0 -8L0 -14', w: 2 },
    { k: 'g', d: 'M0 -44Q13 -27 0 -13Q-13 -27 0 -44Z' },
    { k: 'g', d: circ(0, -28, 20), o: 0.18 },
  ],
  clock: [
    { k: 'f', d: circ(0, -8, 31) }, { k: 'f', d: rect(-2, 22, 4, 16) }, { k: 'f', d: circ(0, 40, 6.5) },
    { k: 'cf', d: circ(0, -8, 24) },
    { k: 'l', d: 'M0 -8L0 -26M0 -8L13 0', w: 3.4 },
    { k: 'f', d: circ(0, -8, 3) + circ(0, -28, 1.6) + circ(20, -8, 1.6) + circ(0, 12, 1.6) + circ(-20, -8, 1.6) },
  ],
  mirror: [
    { k: 'f', d: ell(0, -12, 26, 32) }, { k: 'f', d: rrect(-4.5, 18, 9, 28, 4) },
    { k: 'cf', d: ell(0, -12, 20.5, 26.5) },
    { k: 'g', d: ell(0, -12, 17.5, 23.5), o: 0.8 },
    { k: 'c', d: 'M-7 -27L-12 -10M1 -29L-2 -20', w: 2.2 },
  ],
  envelope: [
    { k: 'f', d: rrect(-40, -26, 80, 52, 3) },
    { k: 'c', d: 'M-40 -25L0 8L40 -25M-40 26L-13 -2M40 26L13 -2', w: 2.2 },
    { k: 'g', d: circ(0, 8, 6) },
  ],
  eye: [
    { k: 'f', d: 'M-46 0Q0 -38 46 0Q0 38 -46 0Z' },
    { k: 'cf', d: circ(0, 0, 16) },
    { k: 'f', d: circ(0, 0, 8) },
    { k: 'g', d: circ(-4, -4, 2.6) },
    { k: 'l', d: 'M-26 -20L-31 -31M-9 -27L-11 -39M9 -27L11 -39M26 -20L31 -31', w: 2.6 },
  ],
  hand: [
    { k: 'f', d: rrect(-19, -2, 38, 40, 12) }, { k: 'f', d: rrect(-19, -30, 8.5, 40, 4) }, { k: 'f', d: rrect(-9.3, -42, 8.5, 50, 4) },
    { k: 'f', d: rrect(0.5, -39, 8.5, 48, 4) }, { k: 'f', d: rrect(10.3, -28, 8.5, 38, 4) },
    { k: 'f', d: 'M-17 18L-36 0Q-41 -7 -34 -10Q-30 -11 -12 4Z' }, { k: 'f', d: rect(-11, 34, 22, 12) },
    { k: 'c', d: 'M-10 22Q0 10 12 18M-8 30Q2 24 10 28', w: 2 },
  ],
  cat: [
    { k: 'f', d: 'M-15 -8Q-27 20 -19 42L21 42Q27 18 14 -8Z' }, { k: 'f', d: circ(0, -20, 15) }, { k: 'f', d: 'M-14 -25L-13 -44L-2 -32Z' }, { k: 'f', d: 'M14 -25L13 -44L2 -32Z' },
    { k: 'l', d: 'M19 38Q42 38 38 14Q36 4 29 9', w: 6 },
    { k: 'g', d: ell(-6, -21, 2.2, 3.4) + ell(6, -21, 2.2, 3.4) },
    { k: 'c', d: 'M-4 42L-4 22M5 42L5 22', w: 1.8 },
  ],
  tree: [
    { k: 'f', d: 'M-7 46Q-3 20 -4 2L4 2Q3 20 7 46Z' }, { k: 'f', d: 'M-16 46Q-8 40 -5 40L5 40Q8 40 16 46Z' },
    { k: 'l', d: 'M0 4L0 -22M0 -6L-22 -30M0 -12L20 -34M-11 -18L-28 -16M10 -23L28 -20M0 -22L-5 -44M-22 -30L-24 -42M20 -34L30 -42M0 -22L10 -40', w: 3.6 },
    { k: 'g', d: circ(-28, -16, 2.6) + circ(28, -20, 2.6) + circ(-5, -44, 2.6) + circ(30, -42, 2.2) + circ(-24, -42, 2.2) + circ(10, -40, 2.2) },
  ],
  snail: [
    { k: 'f', d: 'M-44 24Q-46 12 -34 13L32 13Q42 22 32 26L-36 26Q-42 26 -44 24Z' }, { k: 'f', d: circ(8, -8, 25) },
    { k: 'c', d: 'M8 -8a5 5 0 1 0 -5 -5a11 11 0 1 0 11 11a17 17 0 1 0 -17 17', w: 2.4 },
    { k: 'l', d: 'M-34 14L-42 -6M-27 14L-30 -8', w: 2.6 },
    { k: 'f', d: circ(-42, -7, 2.8) + circ(-30, -9, 2.8) },
  ],
};

export interface MotifColors { fig: string; cut: string; glow: string }

/** One motif as SVG markup, centred on (0, 0) in its own 100 x 100 box. */
export function motifSvg(id: MotifId, c: MotifColors): string {
  return MOTIF_ART[id].map((p) => {
    switch (p.k) {
      case 'f': return `<path d="${p.d}" fill="${c.fig}" fill-rule="evenodd"/>`;
      case 'l': return `<path d="${p.d}" fill="none" stroke="${c.fig}" stroke-width="${p.w ?? 4}" stroke-linecap="round" stroke-linejoin="round"/>`;
      case 'cf': return `<path d="${p.d}" fill="${c.cut}"/>`;
      case 'c': return `<path d="${p.d}" fill="none" stroke="${c.cut}" stroke-width="${p.w ?? 2.6}" stroke-linecap="round" stroke-linejoin="round"/>`;
      default: return `<path d="${p.d}" fill="${c.glow}"${p.o !== undefined ? ` fill-opacity="${p.o}"` : ''}/>`;
    }
  }).join('');
}
