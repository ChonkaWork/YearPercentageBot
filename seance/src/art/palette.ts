// The eight palettes (docs/PLAN.md 8.2). Literal hex values, so that a card renders identically in the app, the tests and the contact sheet.
import type { PaletteId } from '../shared/types.ts';

export interface Palette {
  /** dream: the night gradient, top and bottom */
  night1: string; night2: string;
  /** dream: the luminous thing and its brightest accent */
  fig: string; glow: string;
  /** memory: the paper sky, top and bottom */
  paper1: string; paper2: string;
  /** memory: the saturated middle tone (ground when this palette is the accent) and the dark ink */
  mid: string; deep: string;
}

export const PALETTES: Record<PaletteId, Palette> = {
  ember: { night1: '#1d0b10', night2: '#8a2a1c', fig: '#ffb25c', glow: '#ffe6ad', paper1: '#fbe3cf', paper2: '#f3b08a', mid: '#d2502e', deep: '#5a1612' },
  honey: { night1: '#2e1c06', night2: '#b9801f', fig: '#ffe9a8', glow: '#fffbe6', paper1: '#fdf3cf', paper2: '#f4d37a', mid: '#dba21c', deep: '#5e3c06' },
  moss: { night1: '#0b1810', night2: '#3f6b38', fig: '#d9eaa6', glow: '#f4fbd6', paper1: '#eef3d6', paper2: '#bcd696', mid: '#5c8f3e', deep: '#1c3a1c' },
  sea: { night1: '#061a20', night2: '#1f7f82', fig: '#bff1e2', glow: '#eefffa', paper1: '#dff4ee', paper2: '#96d6cd', mid: '#1f9a98', deep: '#0b3d44' },
  ink: { night1: '#050818', night2: '#27398f', fig: '#c2d0ff', glow: '#eff2ff', paper1: '#e2e8fb', paper2: '#a3b4ec', mid: '#3a52bd', deep: '#131c56' },
  lilac: { night1: '#140a22', night2: '#6c49a8', fig: '#e8d6ff', glow: '#faf2ff', paper1: '#f0e6fb', paper2: '#c9aeea', mid: '#8658c4', deep: '#34185c' },
  rose: { night1: '#220915', night2: '#b34a70', fig: '#ffd3df', glow: '#fff1f5', paper1: '#fde6ec', paper2: '#f2a9bf', mid: '#d2517e', deep: '#5c1232' },
  ash: { night1: '#101012', night2: '#6a6a70', fig: '#eceae4', glow: '#ffffff', paper1: '#f1f0ec', paper2: '#c4c3bf', mid: '#84838a', deep: '#26262b' },
};

/** The border of an old photograph (memories) and the page behind everything. */
export const PHOTO_EDGE = '#f6eedd';
export const PHOTO_EDGE_SHADE = '#d9cdb4';
