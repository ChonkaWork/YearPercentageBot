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
