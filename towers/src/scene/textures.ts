// Every texture is drawn on a canvas once (docs/PLAN.md 5.2, 5.11). No image files.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, LinearMipmapLinearFilter, LinearFilter } from 'three';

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

export const canDraw = (): boolean => typeof document !== 'undefined';

function canvas(w: number, h: number): { cv: HTMLCanvasElement; g: CanvasRenderingContext2D } {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  return { cv, g: cv.getContext('2d') as CanvasRenderingContext2D };
}
function tex(cv: HTMLCanvasElement, opts: { flipY?: boolean; repeat?: boolean; aniso?: number } = {}): CanvasTexture {
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  if (opts.flipY === false) t.flipY = false;
  if (opts.repeat) { t.wrapS = RepeatWrapping; t.wrapT = RepeatWrapping; }
  if (opts.aniso) t.anisotropy = opts.aniso;
  return t;
}

const hsl = (h: number, s: number, l: number) => `hsl(${h} ${s}% ${l}%)`;

/** The board plate: 25 slabs, a dark border with the coordinates drawn for both sides. Canvas top = far side of seat 0 (flipY off). */
export function plateTexture(): CanvasTexture {
  const S = 1024, unit = S / 5.24, border = (0.12 * unit);
  const { cv, g } = canvas(S, S);
  const r = rng(11);
  g.fillStyle = '#14162a'; g.fillRect(0, 0, S, S);
  // slabs: canvas row ry = 4 - cell row
  for (let cy = 0; cy < 5; cy++) for (let cx = 0; cx < 5; cx++) {
    const x0 = border + cx * unit, y0 = border + (4 - cy) * unit;
    const l = 32 + r() * 9, hue = 235 + r() * 40;
    g.fillStyle = hsl(hue, 16 + r() * 8, l); g.fillRect(x0 + 1, y0 + 1, unit - 2, unit - 2);
    // grain
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + r() * 0.05})`;
      g.fillRect(x0 + r() * unit, y0 + r() * unit, 2 + r() * 4, 2 + r() * 4);
    }
    // a crack
    if (r() < 0.55) {
      g.strokeStyle = 'rgba(8,8,18,0.55)'; g.lineWidth = 1.5; g.beginPath();
      let px = x0 + r() * unit, py = y0 + r() * unit; g.moveTo(px, py);
      for (let i = 0; i < 4; i++) { px += (r() - 0.5) * 50; py += (r() - 0.5) * 50; g.lineTo(px, py); }
      g.stroke();
    }
    // moss
    for (let i = 0; i < 5; i++) {
      if (r() < 0.45) { g.fillStyle = `rgba(90,130,80,${0.18 + r() * 0.2})`; g.beginPath(); g.arc(x0 + r() * unit, y0 + r() * unit, 2 + r() * 5, 0, 7); g.fill(); }
    }
    g.strokeStyle = '#0c0d1a'; g.lineWidth = 2; g.strokeRect(x0 + 1, y0 + 1, unit - 2, unit - 2);
  }
  // coordinates on the border, twice
  g.fillStyle = '#b9bde0'; g.font = `bold ${Math.round(border * 0.78)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const letters = ['А', 'Б', 'В', 'Г', 'Д'];
  const half = border / 2;
  const put = (t: string, x: number, y: number, rot: number) => { g.save(); g.translate(x, y); g.rotate(rot); g.fillText(t, 0, 1); g.restore(); };
  for (let i = 0; i < 5; i++) {
    const cx = border + (i + 0.5) * unit;
    put(letters[i], cx, S - half, 0);            // near seat 0
    put(letters[i], cx, half, Math.PI);          // near seat 1
    const cy = border + (4 - i + 0.5) * unit;
    put(String(i + 1), half, cy, 0);
    put(String(i + 1), S - half, cy, Math.PI);
  }
  return tex(cv, { flipY: false, aniso: 4 });
}

/** Stacked stone courses on a floor; level 2 has an arrow-slit, level 3 a band of faint runes. */
export function floorTexture(level: 1 | 2 | 3): CanvasTexture {
  const S = 128;
  const { cv, g } = canvas(S, S);
  const r = rng(40 + level);
  g.fillStyle = '#cfd2e4'; g.fillRect(0, 0, S, S);
  const rows = level === 1 ? 4 : 3;
  const rh = S / rows;
  for (let j = 0; j < rows; j++) {
    const off = (j % 2) * 16;
    for (let i = -1; i < 4; i++) {
      const w = 32;
      const shade = 200 + r() * 40;
      g.fillStyle = `rgb(${shade},${shade},${shade + 8})`;
      g.fillRect(i * w + off + 1.5, j * rh + 1.5, w - 3, rh - 3);
    }
  }
  g.strokeStyle = 'rgba(20,20,40,0.65)'; g.lineWidth = 2.5;
  for (let j = 0; j <= rows; j++) { g.beginPath(); g.moveTo(0, j * rh); g.lineTo(S, j * rh); g.stroke(); }
  if (level === 2) {
    g.fillStyle = '#10101e';
    for (const x of [16, 80]) g.fillRect(x + 12, 28, 6, 48);
  }
  if (level === 3) {
    g.fillStyle = 'rgba(30,30,60,0.5)'; g.fillRect(0, S * 0.36, S, S * 0.28);
    g.strokeStyle = '#ffe6a6'; g.lineWidth = 2.5; g.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const x = 8 + i * 16;
      g.beginPath();
      g.moveTo(x, S * 0.42); g.lineTo(x + 5 * (r() - 0.3), S * 0.58);
      if (r() < 0.6) { g.moveTo(x - 4, S * 0.5); g.lineTo(x + 5, S * 0.47); }
      g.stroke();
    }
  }
  return tex(cv, { repeat: true });
}

/** The pumpkin: orange ribs and a carved face (also the emissive map: face bright, the rest dark). */
export function pumpkinTextures(): { map: CanvasTexture; glow: CanvasTexture } {
  const S = 128;
  const a = canvas(S, S), b = canvas(S, S);
  // The sphere's u runs round; the face sits on the front (u ~ 0.25 maps to +z, rotated in the mesh), so draw it at the middle of the canvas.
  const ga = a.g, gb = b.g;
  ga.fillStyle = '#e07b1a'; ga.fillRect(0, 0, S, S);
  for (let i = 0; i < 10; i++) {
    const x = (i + 0.5) * (S / 10);
    const gr = ga.createLinearGradient(x - 6, 0, x + 6, 0);
    gr.addColorStop(0, 'rgba(120,50,0,0.0)'); gr.addColorStop(0.5, 'rgba(120,50,0,0.45)'); gr.addColorStop(1, 'rgba(120,50,0,0)');
    ga.fillStyle = gr; ga.fillRect(x - 6, 0, 12, S);
  }
  gb.fillStyle = '#000'; gb.fillRect(0, 0, S, S);
  const face = (g: CanvasRenderingContext2D, fill: string) => {
    g.fillStyle = fill;
    const cx = S * 0.25, cy = S * 0.5;
    g.beginPath(); g.moveTo(cx - 24, cy - 8); g.lineTo(cx - 8, cy - 8); g.lineTo(cx - 16, cy - 26); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(cx + 24, cy - 8); g.lineTo(cx + 8, cy - 8); g.lineTo(cx + 16, cy - 26); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(cx - 4, cy + 2); g.lineTo(cx + 4, cy + 2); g.lineTo(cx, cy - 6); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(cx - 28, cy + 10); g.lineTo(cx - 14, cy + 20); g.lineTo(cx - 6, cy + 14); g.lineTo(cx, cy + 22); g.lineTo(cx + 6, cy + 14); g.lineTo(cx + 14, cy + 20); g.lineTo(cx + 28, cy + 10); g.lineTo(cx + 20, cy + 32); g.lineTo(cx - 20, cy + 32); g.closePath(); g.fill();
  };
  face(ga, '#2a1004');
  face(gb, '#ffffff');
  return { map: tex(a.cv), glow: tex(b.cv) };
}

/** Sky: gradient, seeded stars and a pale cratered moon at u = 0.75 (the -z side, behind the board for seat 0). */
export function skyTexture(): CanvasTexture {
  const W = 1024, H = 512;
  const { cv, g } = canvas(W, H);
  const r = rng(77);
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#05060f'); gr.addColorStop(0.35, '#0b0e24'); gr.addColorStop(0.5, '#2a2148'); gr.addColorStop(0.56, '#141a3a'); gr.addColorStop(1, '#090a16');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 140; i++) {
    const y = r() * H * 0.48;
    g.fillStyle = `rgba(255,255,240,${0.4 + r() * 0.6})`;
    const s = r() < 0.15 ? 2.4 : 1.4;
    g.fillRect(r() * W, y, s, s);
  }
  const mx = W * 0.75, my = H * 0.455, mr = 22;
  const halo = g.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 3);
  halo.addColorStop(0, 'rgba(230,235,255,0.35)'); halo.addColorStop(1, 'rgba(230,235,255,0)');
  g.fillStyle = halo; g.fillRect(mx - mr * 3, my - mr * 3, mr * 6, mr * 6);
  g.fillStyle = '#e8ecf8'; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill();
  for (let i = 0; i < 9; i++) {
    g.fillStyle = `rgba(150,160,190,${0.25 + r() * 0.25})`;
    const a = r() * 6.28, d = r() * mr * 0.75;
    g.beginPath(); g.arc(mx + Math.cos(a) * d, my + Math.sin(a) * d, 2 + r() * 5, 0, 7); g.fill();
  }
  return tex(cv);
}

export function fogTexture(): CanvasTexture {
  const S = 128;
  const { cv, g } = canvas(S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(190,200,240,1)'); gr.addColorStop(1, 'rgba(190,200,240,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return tex(cv);
}

export function webTexture(): CanvasTexture {
  const S = 128;
  const { cv, g } = canvas(S, S);
  g.strokeStyle = 'rgba(235,240,255,0.95)'; g.lineWidth = 2.5; g.lineCap = 'round';
  const c = S / 2;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * 60, c + Math.sin(a) * 60); g.stroke(); }
  for (const rr of [14, 28, 44, 58]) {
    g.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI * 2, rv = rr * (i % 2 ? 0.9 : 1);
      const x = c + Math.cos(a) * rv, y = c + Math.sin(a) * rv;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  return tex(cv);
}

/** A digit on a dark disc for the top view. */
export function digitTexture(n: number): CanvasTexture {
  const S = 64;
  const { cv, g } = canvas(S, S);
  g.fillStyle = 'rgba(13,15,28,0.72)'; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 2, 0, 7); g.fill();
  g.fillStyle = '#eceaf6'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(n), S / 2, S / 2 + 3);
  return tex(cv);
}
