// Shared palette and the stroke style of every icon: flat shapes, 2 px ink outlines, no gradients, no faces.
export const I = '#22303c';       // ink
export const P = '#fbf4e2';       // paper
export const Y = '#f2c230';       // yellow
export const R = '#c8433a';       // red
export const B = '#3b78c2';       // blue
export const G = '#3a9a62';       // green
export const GR = '#aeb8c0';      // grey
export const DG = '#6b7783';      // dark grey
export const BR = '#9a6a3a';      // brown
export const PK = '#f2a7b5';      // pink
export const W = '#ffffff';
export const O = '#e8873a';       // orange

export const INK = { stroke: I, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
export type IconProps = { c: string };

export const DEPT_COLOR = { sales: '#2f6fb5', acc: '#2e8b6a', mgmt: '#7a4fb0', wh: '#b5762f', hr: '#7d8792', rec: '#d4578a', misc: '#b89b1e' } as const;
