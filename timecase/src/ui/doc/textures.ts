// Procedural paper textures: small tiling PNGs drawn once on a canvas (deterministic), used as CSS background images and masks.
// Nothing here knows any case text. When there is no canvas (tests, odd browsers) every function returns '' and the CSS falls back to flat colour.

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const cache = new Map<string, string>();

function make(key: string, size: number, draw: (g: CanvasRenderingContext2D, r: () => number, n: number) => void, seed: number): string {
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  let url = '';
  try {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const g = c.getContext('2d');
    if (g) { draw(g, rng(seed), size); url = c.toDataURL('image/png'); }
  } catch { url = ''; }
  cache.set(key, url);
  return url;
}

/** Paper fibre and speckle: dark and light dots and short fibres on transparent. `heavy` is for newsprint and old ledgers. */
export function paperGrain(heavy = false): string {
  return make(heavy ? 'grain-h' : 'grain', 512, (g, r, n) => {
    const dots = heavy ? 5200 : 3000;
    for (let i = 0; i < dots; i++) {
      const x = r() * n; const y = r() * n; const s = r() * 1.6 + 0.3; const dark = r() < 0.62;
      g.fillStyle = dark ? `rgba(70,50,20,${(r() * 0.12 + 0.02).toFixed(3)})` : `rgba(255,252,240,${(r() * 0.22 + 0.04).toFixed(3)})`;
      g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
    }
    g.lineWidth = 0.6;
    for (let i = 0; i < (heavy ? 420 : 240); i++) {
      const x = r() * n; const y = r() * n; const a = r() * Math.PI; const l = 5 + r() * 18;
      g.strokeStyle = r() < 0.5 ? `rgba(90,65,30,${(r() * 0.07 + 0.015).toFixed(3)})` : `rgba(255,255,255,${(r() * 0.13 + 0.03).toFixed(3)})`;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 3, y + Math.sin(a) * l * 0.5 + r() * 3, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    // wrap the seams: repeat a few strokes at the opposite edge
  }, heavy ? 71 : 17);
}

/** Large soft mottling, the slow unevenness of old paper (tiles at 1024 page px). */
export function mottling(): string {
  return make('mottle', 256, (g, r, n) => {
    for (let i = 0; i < 46; i++) {
      const x = r() * n; const y = r() * n; const rad = 30 + r() * 80;
      for (const [ox, oy] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n]] as const) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
        const dark = r() < 0.55;
        gr.addColorStop(0, dark ? `rgba(120,85,30,${(r() * 0.06 + 0.015).toFixed(3)})` : `rgba(255,250,235,${(r() * 0.08 + 0.02).toFixed(3)})`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(0, 0, n, n);
      }
    }
  }, 5);
}

/** An alpha mask with small holes: makes rubber-stamp ink uneven. */
export function inkMask(): string {
  return make('ink', 256, (g, r, n) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, n, n);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 520; i++) {
      const x = r() * n; const y = r() * n; const s = r() * 2.8 + 0.4;
      g.fillStyle = `rgba(0,0,0,${(r() * 0.8 + 0.2).toFixed(2)})`;
      g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 40; i++) {
      const x = r() * n; const y = r() * n; const l = 8 + r() * 26; const a = r() * Math.PI;
      g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 1 + r() * 1.5;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  }, 33);
}

/** Wood grain along x for the picture frame and the plaque. */
export function woodGrain(): string {
  return make('wood', 256, (g, r, n) => {
    g.fillStyle = '#4a2c17'; g.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += 1) {
      const wob = Math.sin(y * 0.11) * 4 + Math.sin(y * 0.031) * 9;
      g.strokeStyle = `rgba(${r() < 0.5 ? '20,10,4' : '150,100,55'},${(r() * 0.16 + 0.02).toFixed(3)})`;
      g.lineWidth = r() * 1.6 + 0.3;
      g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(n * 0.3, y + wob, n * 0.6, y - wob, n, y + Math.sin(y * 0.11 + 6.283) * 4); g.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const x = r() * n; const y = r() * n;
      g.strokeStyle = 'rgba(15,8,3,.35)'; g.lineWidth = 1.2;
      for (let k = 1; k < 5; k++) { g.beginPath(); g.ellipse(x, y, 10 * k, 3 * k, 0, 0, Math.PI * 2); g.stroke(); }
    }
  }, 9);
}
