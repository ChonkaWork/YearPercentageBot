// Colour helpers. Everything here runs at scene-build time only, never inside draw().

export function parseHex(hex: string): [number, number, number] {
  let h = hex.charAt(0) === '#' ? hex.slice(1) : hex;
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function c8(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

export function toHex(r: number, g: number, b: number): string {
  return '#' + ((1 << 24) | (c8(r) << 16) | (c8(g) << 8) | c8(b)).toString(16).slice(1);
}

export function mix(a: string, b: string, t: number): string {
  const A = parseHex(a);
  const B = parseHex(b);
  return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}

export const INK = '#0b0a1c';
export const PAPER = '#fff6e8';

/** t > 0 lightens toward warm white, t < 0 darkens toward deep indigo. */
export function shade(hex: string, t: number): string {
  return t >= 0 ? mix(hex, PAPER, t) : mix(hex, INK, -t);
}

export function rgba(hex: string, a: number): string {
  const c = parseHex(hex);
  return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (Math.round(a * 1000) / 1000) + ')';
}

/** Perceived brightness 0..1. */
export function luma(hex: string): number {
  const c = parseHex(hex);
  return (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114) / 255;
}

/** Rotates the hue of a colour and sets saturation/lightness (0..1), keeping the original hue family. Scene-build time only. */
export function tintHue(hex: string, degrees: number, sat: number, light: number): string {
  const [r, g, b] = parseHex(hex).map((v) => v / 255);
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const d = mx - mn;
  let h = 0;
  if (d > 1e-6) {
    if (mx === r) h = ((g - b) / d + 6) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  h = (((h + degrees) % 360) + 360) % 360;
  const k = (n: number): number => (n + h / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number): number => light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return toHex(f(0) * 255, f(8) * 255, f(4) * 255);
}
