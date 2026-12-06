// Every texture is drawn on a canvas, once per side (docs/PLAN.md 5.4). No image files. Text uses Old Standard TT: `ensureFonts()` resolves when it is
// usable and the engine redraws the texts once if it arrived late. Pure drawing, so a unit test can see the layout without WebGL.
import '@fontsource/old-standard-tt/cyrillic-400.css';
import '@fontsource/old-standard-tt/cyrillic-700.css';
import '@fontsource/old-standard-tt/latin-400.css';
import '@fontsource/old-standard-tt/latin-700.css';
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';
import { ROSETTE_PATHS } from '../art/rosettes';
import { SIGN_PATHS } from '../art/signs';
import type { ItemId, RosetteId, Side, SignId } from '../shared/types';

export const canDraw = (): boolean => typeof document !== 'undefined';
export const FONT = "'Old Standard TT', 'Times New Roman', Georgia, serif";
import { BAND_COLOR, ROMAN } from './consts';
export { BAND_COLOR, ROMAN };

export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let fontsReady: Promise<boolean> | null = null;
/** Resolves true when the face is loaded (false: the fallback face was used). Never rejects. */
export function ensureFonts(): Promise<boolean> {
  if (!canDraw() || !document.fonts) return Promise.resolve(false);
  fontsReady ??= Promise.all([
    document.fonts.load(`400 48px "Old Standard TT"`, 'АБВГДЕЖЗІЇабвгдежзіїXIV'),
    document.fonts.load(`700 48px "Old Standard TT"`, 'АБВГДЕЖЗІЇабвгдежзіїXIV'),
  ]).then(() => document.fonts.check(`700 48px "Old Standard TT"`, 'Ж'), () => false);
  return fontsReady;
}
export const fontsLoaded = (): boolean => canDraw() && !!document.fonts && document.fonts.check(`700 48px "Old Standard TT"`, 'Ж');

type G = CanvasRenderingContext2D;
export function canvas(w: number, h: number): { cv: HTMLCanvasElement; g: G } {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  return { cv, g: cv.getContext('2d') as G };
}
export interface TexOpts { flipY?: boolean; repeat?: boolean; aniso?: number }
export function tex(cv: HTMLCanvasElement, o: TexOpts = {}): CanvasTexture {
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  if (o.flipY === false) t.flipY = false;
  if (o.repeat) { t.wrapS = RepeatWrapping; t.wrapT = RepeatWrapping; }
  t.anisotropy = o.aniso ?? 4;
  return t;
}

// ---------- wood

export function drawWood(g: G, S: number, side: Side, seed = 5): void {
  const past = side === 'past';
  const r = rng(seed);
  const grd = g.createLinearGradient(0, 0, 0, S);
  grd.addColorStop(0, past ? '#6e3f1e' : '#4d3626'); grd.addColorStop(0.5, past ? '#7a4824' : '#54402f'); grd.addColorStop(1, past ? '#683a1b' : '#48322a');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  const line = (y0: number, amp: number, k: number, ph: number, w: number, col: string): void => {
    g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round';
    for (const off of [-S, 0, S]) {
      g.beginPath();
      for (let x = 0; x <= S; x += 8) {
        const y = y0 + off + amp * Math.sin((2 * Math.PI * k * x) / S + ph);
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  };
  const dark = past ? '58,28,8' : '28,18,12', light = past ? '176,110,62' : '110,88,68';
  for (let i = 0; i < 26; i++) line(r() * S, 2 + r() * 8, 1 + Math.floor(r() * 3), r() * 6.28, 8 + r() * 26, `rgba(${r() < 0.5 ? dark : light},${0.05 + r() * 0.07})`);
  for (let i = 0; i < 150; i++) line(r() * S, 1 + r() * 5, 1 + Math.floor(r() * 3), r() * 6.28, 0.6 + r() * 2.2, `rgba(${r() < 0.62 ? dark : light},${0.07 + r() * 0.14})`);
  if (!past) {
    // dust specks and scratches of ninety years
    for (let i = 0; i < 520; i++) { g.fillStyle = `rgba(190,190,180,${0.05 + r() * 0.12})`; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); }
    g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const x = r() * S, y = r() * S, a = r() * Math.PI, l = 14 + r() * 70;
      g.strokeStyle = `rgba(210,200,185,${0.08 + r() * 0.12})`; g.lineWidth = 0.7 + r();
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  }
}
export function woodTexture(side: Side): CanvasTexture {
  const { cv, g } = canvas(512, 512);
  drawWood(g, 512, side);
  return tex(cv, { repeat: true });
}

// ---------- brass, rust, marble, felt, shadow

export function brassTexture(side: Side): CanvasTexture {
  const S = 128, past = side === 'past';
  const { cv, g } = canvas(S, S);
  const r = rng(21);
  g.fillStyle = past ? '#dcae52' : '#9a8650'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,236,170' : '90,56,10'},${0.05 + r() * 0.12})`; g.fillRect(0, r() * S, S, 0.5 + r() * 1.5); }
  if (!past) {
    for (let i = 0; i < 26; i++) {
      const x = r() * S, y = r() * S, rad = 6 + r() * 20;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(70,120,96,0.5)'); gr.addColorStop(1, 'rgba(70,120,96,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 180; i++) { g.fillStyle = `rgba(40,30,16,${0.05 + r() * 0.14})`; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); }
  }
  return tex(cv, { repeat: true });
}
export function rustTexture(): CanvasTexture {
  const S = 128;
  const { cv, g } = canvas(S, S);
  const r = rng(77);
  g.fillStyle = '#6a3a22'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '150,78,34' : '40,22,14'},${0.15 + r() * 0.35})`; g.fillRect(r() * S, r() * S, 1 + r() * 5, 1 + r() * 5); }
  return tex(cv, { repeat: true });
}
export function marbleTexture(): CanvasTexture {
  const S = 256;
  const { cv, g } = canvas(S, S);
  const r = rng(31);
  g.fillStyle = '#1b1714'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '70,60,52' : '10,8,6'},${0.1 + r() * 0.2})`; g.beginPath(); g.arc(r() * S, r() * S, 4 + r() * 22, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(210,196,176,0.28)'; g.lineWidth = 1.2;
  for (let i = 0; i < 9; i++) {
    g.beginPath(); let x = r() * S, y = 0; g.moveTo(x, y);
    while (y < S) { x += (r() - 0.5) * 34; y += 10 + r() * 14; g.lineTo(x, y); }
    g.stroke();
  }
  return tex(cv, { repeat: true });
}
export function feltTexture(): CanvasTexture {
  const S = 64;
  const { cv, g } = canvas(S, S);
  const r = rng(9);
  g.fillStyle = '#7b8189'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '30,34,40'},${0.04 + r() * 0.1})`; g.fillRect(r() * S, r() * S, 1, 1); }
  return tex(cv, { repeat: true });
}
export function linoTexture(): CanvasTexture {
  const S = 128;
  const { cv, g } = canvas(S, S);
  const r = rng(13);
  g.fillStyle = '#b8bec4'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '60,70,80'},${0.03 + r() * 0.07})`; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); }
  return tex(cv, { repeat: true });
}
/** A soft elliptic blob: alpha 1 in the middle, 0 at the rim. White so that it works as an alphaMap and, with a dark colour, as a contact shadow. */
export function blobTexture(rect = false): CanvasTexture {
  const S = 128;
  const { cv, g } = canvas(S, S);
  if (rect) {
    const gx = g.createLinearGradient(0, 0, S, 0);
    gx.addColorStop(0, '#000'); gx.addColorStop(0.28, '#fff'); gx.addColorStop(0.72, '#fff'); gx.addColorStop(1, '#000');
    g.fillStyle = gx; g.fillRect(0, 0, S, S);
    const gy = g.createLinearGradient(0, 0, 0, S);
    gy.addColorStop(0, '#000'); gy.addColorStop(0.3, '#fff'); gy.addColorStop(0.7, '#fff'); gy.addColorStop(1, '#000');
    g.globalCompositeOperation = 'multiply'; g.fillStyle = gy; g.fillRect(0, 0, S, S);
  } else {
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, '#bbb'); gr.addColorStop(1, '#000');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
  }
  const t = tex(cv);
  t.colorSpace = NoColorSpace;
  return t;
}

// ---------- text helpers

/** Engraved look: a light edge below, a dark line above. */
export function engrave(g: G, text: string, x: number, y: number, ink: string, edge: string): void {
  g.fillStyle = edge; g.fillText(text, x + 1, y + 1.5);
  g.fillStyle = ink; g.fillText(text, x, y);
}
/** Largest font size (up to `max`) at which `text` fits `width`. */
export function fitSize(g: G, text: string, weight: string, max: number, width: number): number {
  let s = max;
  g.font = `${weight} ${s}px ${FONT}`;
  const w = g.measureText(text).width;
  if (w > width) s = Math.floor((s * width) / w);
  return s;
}
/** Words wrapped to `width`. */
export function wrapLines(g: G, text: string, width: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const w of text.split(' ')) {
    const t = cur ? `${cur} ${w}` : w;
    if (g.measureText(t).width > width && cur) { out.push(cur); cur = w; } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}

function brassFill(g: G, w: number, h: number, side: Side, seed: number): void {
  const past = side === 'past', r = rng(seed);
  const gr = g.createLinearGradient(0, 0, w, h);
  gr.addColorStop(0, past ? '#e6bb62' : '#a39056'); gr.addColorStop(0.5, past ? '#d3a448' : '#8e7b49'); gr.addColorStop(1, past ? '#e0b459' : '#9a8650');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < h / 1.2; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,236,170' : '90,56,10'},${0.04 + r() * 0.1})`; g.fillRect(0, r() * h, w, 0.5 + r()); }
  if (!past) for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(80,126,104,${0.08 + r() * 0.16})`; g.beginPath(); g.arc(r() * w, r() * h, 3 + r() * 14, 0, 7); g.fill(); }
}

export function makerTexture(text: string, side: Side): CanvasTexture {
  const W = 512, H = 96;
  const { cv, g } = canvas(W, H);
  brassFill(g, W, H, side, 3);
  g.strokeStyle = 'rgba(60,34,8,0.7)'; g.lineWidth = 3; g.strokeRect(6, 6, W - 12, H - 12);
  g.strokeStyle = 'rgba(255,236,170,0.4)'; g.lineWidth = 1; g.strokeRect(10, 10, W - 20, H - 20);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const s = fitSize(g, text, '700', 36, W - 56);
  g.font = `700 ${s}px ${FONT}`;
  engrave(g, text, W / 2, H / 2 + 1, side === 'past' ? '#2c1a06' : '#2e2410', 'rgba(255,240,190,0.55)');
  return tex(cv);
}

export function plateTexture(lines: string[], side: Side): CanvasTexture {
  const W = 1024, H = 512;
  const { cv, g } = canvas(W, H);
  brassFill(g, W, H, side, 4);
  g.strokeStyle = 'rgba(60,34,8,0.75)'; g.lineWidth = 6; g.strokeRect(14, 14, W - 28, H - 28);
  g.strokeStyle = 'rgba(255,236,170,0.4)'; g.lineWidth = 2; g.strokeRect(24, 24, W - 48, H - 48);
  for (const [x, y] of [[44, 44], [W - 44, 44], [44, H - 44], [W - 44, H - 44]]) { g.fillStyle = 'rgba(50,30,8,0.75)'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.fillStyle = 'rgba(255,236,170,0.5)'; g.beginPath(); g.arc(x - 2, y - 2, 3, 0, 7); g.fill(); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const inner = W - 120;
  // the longest line decides the size, the rest share it
  let size = 44;
  for (const l of lines) size = Math.min(size, fitSize(g, l, '400', 44, inner));
  const gap = Math.min(size * 1.55, (H - 110) / Math.max(1, lines.length));
  const y0 = H / 2 - ((lines.length - 1) * gap) / 2;
  lines.forEach((l, i) => {
    g.font = `${i === 0 ? '700' : '400'} ${size}px ${FONT}`;
    engrave(g, l, W / 2, y0 + i * gap, '#2a1a06', 'rgba(255,240,190,0.5)');
  });
  return tex(cv);
}

export function underTexture(lines: string[], side: Side): CanvasTexture {
  const W = 1024, H = 512;
  const { cv, g } = canvas(W, H);
  const r = rng(61);
  // raw, unvarnished wood: the underside of a mantel clock
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, side === 'past' ? '#a77544' : '#8a6a4a'); grd.addColorStop(1, side === 'past' ? '#946236' : '#7c5d40');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  g.lineCap = 'round';
  for (let i = 0; i < 220; i++) {
    const y0 = r() * H, amp = 1 + r() * 6, k = 1 + Math.floor(r() * 3), ph = r() * 6.28;
    g.strokeStyle = `rgba(${r() < 0.6 ? '70,40,14' : '210,170,120'},${0.08 + r() * 0.16})`; g.lineWidth = 0.6 + r() * 2.4;
    g.beginPath();
    for (let x = 0; x <= W; x += 10) { const y = y0 + amp * Math.sin((2 * Math.PI * k * x) / W + ph); if (x === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(60,36,16,${0.04 + r() * 0.06})`; g.beginPath(); g.ellipse(r() * W, r() * H, 20 + r() * 70, 6 + r() * 20, 0, 0, 7); g.fill(); }
  // a worn felt rim of the foot
  g.strokeStyle = 'rgba(40,24,10,0.35)'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `400 44px ${FONT}`;
  const n = lines.length, gap = 64, y0 = 150 - ((n - 1) * gap) / 2 + 20;
  let s = 44;
  for (const l of lines) s = Math.min(s, fitSize(g, l, '400', 44, W - 120));
  g.font = `400 ${s}px ${FONT}`;
  lines.forEach((l, i) => { const x = W / 2 + (i % 2 ? 12 : -8), y = y0 + i * gap; engrave(g, l, x, y, 'rgba(24,12,3,0.95)', 'rgba(255,232,190,0.42)'); g.fillStyle = 'rgba(24,12,3,0.55)'; g.fillText(l, x + 0.7, y + 0.4); });
  // a five-petal forget-me-not, cut into the wood
  const fx = W / 2, fy = 360;
  g.strokeStyle = 'rgba(34,18,6,0.85)'; g.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5, cx = fx + Math.cos(a) * 34, cy = fy + Math.sin(a) * 34;
    g.fillStyle = 'rgba(100,130,190,0.28)'; g.beginPath(); g.arc(cx, cy, 24, 0, 7); g.fill();
    g.stroke();
    g.strokeStyle = 'rgba(255,232,190,0.4)'; g.lineWidth = 1.4; g.beginPath(); g.arc(cx + 1, cy + 1.5, 24, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(34,18,6,0.85)'; g.lineWidth = 3;
  }
  g.fillStyle = 'rgba(214,170,60,0.55)'; g.beginPath(); g.arc(fx, fy, 11, 0, 7); g.fill();
  g.strokeStyle = 'rgba(34,18,6,0.85)'; g.beginPath(); g.arc(fx, fy, 11, 0, 7); g.stroke();
  return tex(cv, { aniso: 8 });
}

// ---------- the dial

function drawGlyph(g: G, d: string, cx: number, cy: number, size: number, fill: string, alpha: number): void {
  g.save();
  g.translate(cx - size / 2, cy - size / 2);
  g.scale(size / 24, size / 24);
  g.globalAlpha = alpha; g.fillStyle = fill;
  g.fill(new Path2D(d));
  g.restore();
}

function flake(g: G, cx: number, cy: number, r: () => number): void {
  // a pale ghost where the enamel has flaked away together with its sign
  const n = 9, pts: [number, number][] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, rad = 22 + r() * 22; pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]); }
  const path = (): void => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  path(); g.fillStyle = 'rgba(247,239,210,0.5)'; g.fill();
  g.strokeStyle = 'rgba(120,100,60,0.3)'; g.lineWidth = 2; path(); g.stroke();
  for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(150,128,80,${0.16 + r() * 0.2})`; g.beginPath(); g.arc(cx + (r() - 0.5) * 46, cy + (r() - 0.5) * 46, 1.5 + r() * 4, 0, 7); g.fill(); }
}

export function dialCanvas(side: Side, signs: (SignId | null)[], cv?: HTMLCanvasElement): HTMLCanvasElement {
  const S = 1024, C = S / 2, past = side === 'past';
  const c = cv ?? canvas(S, S).cv;
  const g = c.getContext('2d') as G;
  g.clearRect(0, 0, S, S);
  const r = rng(past ? 101 : 202);
  g.save();
  g.beginPath(); g.arc(C, C, C, 0, Math.PI * 2); g.clip();
  // enamel
  const en = g.createRadialGradient(C - 40, C - 70, 30, C, C, C);
  if (past) { en.addColorStop(0, '#fffefa'); en.addColorStop(0.7, '#f4efe0'); en.addColorStop(1, '#e3dac2'); }
  else { en.addColorStop(0, '#f0e6bd'); en.addColorStop(0.6, '#e1d09b'); en.addColorStop(1, '#b49b60'); }
  g.fillStyle = en; g.fillRect(0, 0, S, S);
  for (let i = 0; i < (past ? 2500 : 5000); i++) { g.fillStyle = `rgba(${past ? '120,100,60' : '90,64,24'},${0.02 + r() * (past ? 0.03 : 0.07)})`; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); }
  if (!past) {
    for (let i = 0; i < 16; i++) {
      const x = r() * S, y = r() * S, rad = 40 + r() * 110;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, `rgba(120,80,30,${0.07 + r() * 0.1})`); gr.addColorStop(1, 'rgba(120,80,30,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }
  const ink = past ? '#15120e' : 'rgba(54,48,38,0.8)';
  // rings and the minute track
  g.strokeStyle = ink; g.fillStyle = ink;
  g.lineWidth = 6; g.beginPath(); g.arc(C, C, 497, 0, 7); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.arc(C, C, 468, 0, 7); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.arc(C, C, 398, 0, 7); g.stroke();
  g.lineWidth = 2; g.globalAlpha = 0.5; g.beginPath(); g.arc(C, C, 215, 0, 7); g.stroke(); g.globalAlpha = 1;
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
    g.lineWidth = big ? 9 : 3.5;
    g.beginPath(); g.moveTo(C + Math.sin(a) * (big ? 456 : 472), C - Math.cos(a) * (big ? 456 : 472)); g.lineTo(C + Math.sin(a) * 493, C - Math.cos(a) * 493); g.stroke();
  }
  // Roman numerals
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
  g.font = `700 92px ${FONT}`;
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.fillText(ROMAN[i - 1], C + Math.sin(a) * 308, C - Math.cos(a) * 308 + 4);
  }
  // signs: all twelve in 1936; in 2026 only where something is left, and a flaked ghost elsewhere
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2, x = C + Math.sin(a) * 433, y = C - Math.cos(a) * 433;
    const id = signs[i - 1];
    if (id) drawGlyph(g, SIGN_PATHS[id], x, y, 64, past ? '#1b2c62' : '#26325a', past ? 1 : 0.62);
    else if (!past) flake(g, x, y, r);
  }
  // a small guilloche of dots around the pivot
  g.fillStyle = past ? 'rgba(20,18,14,0.5)' : 'rgba(54,48,38,0.35)';
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g.beginPath(); g.arc(C + Math.sin(a) * 88, C - Math.cos(a) * 88, 4, 0, 7); g.fill(); }
  if (!past) {
    // three hairline cracks
    for (const a0 of [0.7, 3.05, 5.1]) {
      let a = a0, rad = 500, x = C + Math.sin(a) * rad, y = C - Math.cos(a) * rad;
      const pts: [number, number][] = [[x, y]];
      for (let i = 0; i < 11; i++) { rad -= 28 + r() * 30; a += (r() - 0.5) * 0.14; x = C + Math.sin(a) * rad; y = C - Math.cos(a) * rad; pts.push([x, y]); }
      for (const [col, w, off] of [['rgba(60,40,18,0.75)', 1.8, 0], ['rgba(255,250,225,0.5)', 1.2, 1.8]] as const) {
        g.strokeStyle = col; g.lineWidth = w; g.beginPath();
        pts.forEach(([px, py], i) => (i ? g.lineTo(px + off, py + off) : g.moveTo(px + off, py + off)));
        g.stroke();
      }
    }
  }
  // glaze
  const gl = g.createLinearGradient(0, 0, S, S);
  gl.addColorStop(0, 'rgba(255,255,255,0.10)'); gl.addColorStop(0.45, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(0,0,0,0.06)');
  g.fillStyle = gl; g.fillRect(0, 0, S, S);
  g.restore();
  return c;
}
export function dialTexture(side: Side, signs: (SignId | null)[]): CanvasTexture {
  return tex(dialCanvas(side, signs), { aniso: 8 });
}

// ---------- the rosette caps: one atlas of four 128 x 128 cells

export function rosetteCanvas(side: Side, motifs: (RosetteId | null)[], cv?: HTMLCanvasElement): HTMLCanvasElement {
  const W = 512, H = 128, past = side === 'past';
  const c = cv ?? canvas(W, H).cv;
  const g = c.getContext('2d') as G;
  const r = rng(8);
  for (let i = 0; i < 4; i++) {
    const x0 = i * 128;
    g.save(); g.translate(x0, 0);
    brassFill(g, 128, 128, side, 40 + i);
    const gr = g.createRadialGradient(54, 50, 6, 64, 64, 66);
    gr.addColorStop(0, 'rgba(255,240,190,0.4)'); gr.addColorStop(1, 'rgba(60,30,6,0.28)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = past ? 'rgba(70,40,10,0.8)' : 'rgba(60,50,24,0.55)'; g.lineWidth = 3;
    g.beginPath(); g.arc(64, 64, 56, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(255,240,190,0.4)'; g.lineWidth = 1.5; g.beginPath(); g.arc(65, 65.5, 56, 0, 7); g.stroke();
    const id = motifs[i];
    if (id) {
      const d = ROSETTE_PATHS[id], size = 84, o = (128 - size) / 2;
      const put = (dx: number, dy: number, fill: string): void => {
        g.save(); g.translate(o + dx, o + dy); g.scale(size / 24, size / 24); g.fillStyle = fill; g.fill(new Path2D(d)); g.restore();
      };
      put(2.4, 2.8, 'rgba(40,20,2,0.7)');
      put(-1.2, -1.4, 'rgba(255,246,205,0.8)');
      put(0, 0, past ? '#f0cf78' : '#b3a164');
    } else if (!past) {
      for (let k = 0; k < 20; k++) { g.fillStyle = `rgba(255,250,225,${0.03 + r() * 0.05})`; g.beginPath(); g.arc(64 + (r() - 0.5) * 80, 64 + (r() - 0.5) * 80, 2 + r() * 8, 0, 7); g.fill(); }
    }
    g.restore();
  }
  return c;
}
export function rosetteTexture(side: Side, motifs: (RosetteId | null)[]): CanvasTexture {
  return tex(rosetteCanvas(side, motifs), { aniso: 4 });
}

// ---------- bottle labels

export function bandTexture(item: ItemId): CanvasTexture {
  const { cv, g } = canvas(256, 64);
  g.fillStyle = '#3a1d08'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#efe4c6'; g.fillRect(0, 14, 256, 36);
  g.fillStyle = BAND_COLOR[item] ?? '#8a6a3a'; g.fillRect(0, 28, 256, 6);
  g.fillStyle = 'rgba(60,40,10,0.25)'; g.fillRect(0, 14, 256, 2); g.fillRect(0, 48, 256, 2);
  return tex(cv, { repeat: true });
}

// ---------- small fittings

export function escutcheonTexture(side: Side): CanvasTexture {
  const W = 64, H = 128;
  const { cv, g } = canvas(W, H);
  brassFill(g, W, H, side, 6);
  g.strokeStyle = 'rgba(60,34,8,0.7)'; g.lineWidth = 3;
  g.beginPath(); g.roundRect(3, 3, W - 6, H - 6, 14); g.stroke();
  g.fillStyle = '#0a0705';
  g.beginPath(); g.arc(W / 2, 50, 8, 0, 7); g.fill();
  g.beginPath(); g.moveTo(W / 2 - 5, 54); g.lineTo(W / 2 + 5, 54); g.lineTo(W / 2 + 7, 84); g.lineTo(W / 2 - 7, 84); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,236,170,0.5)'; g.lineWidth = 1.2; g.beginPath(); g.arc(W / 2 + 1, 51, 9, 0.2, 2.9); g.stroke();
  return tex(cv);
}
export function letterTexture(): CanvasTexture {
  const W = 128, H = 80;
  const { cv, g } = canvas(W, H);
  g.fillStyle = '#efe2bf'; g.fillRect(0, 0, W, H);
  const r = rng(5);
  for (let i = 0; i < 180; i++) { g.fillStyle = `rgba(150,110,50,${0.03 + r() * 0.08})`; g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 3); }
  g.strokeStyle = 'rgba(120,90,50,0.55)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(W / 2, H * 0.58); g.lineTo(W, 0); g.stroke();
  g.strokeRect(1, 1, W - 2, H - 2);
  g.fillStyle = '#8f2a1f'; g.beginPath(); g.arc(W / 2, H * 0.58, 8, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,200,180,0.35)'; g.beginPath(); g.arc(W / 2 - 2, H * 0.58 - 2, 3, 0, 7); g.fill();
  return tex(cv);
}
