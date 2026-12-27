// The five glazes and their line colours (docs/PLAN.md 10.1). The same hex values as the `--glaze-*` and `--line-*` tokens,
// written out here because tiles are drawn as self-contained SVG and must not depend on CSS variables.
import type { Color } from '../shared/types';

export const GLAZE: Record<Color, string> = {
  green: '#35a06a', ochre: '#e2a72a', terra: '#a53f24', cobalt: '#2456a6', cream: '#f3ead6',
};
export const LINE: Record<Color, string> = {
  green: '#2c1a10', ochre: '#4a2c12', terra: '#f6efdc', cobalt: '#f6efdc', cream: '#6b3a1e',
};
/** The tile of an empty painted-stove cell is unglazed clay; its picture is the glaze colour (cream is lifted so that it shows). */
export const FAINT_LINE: Record<Color, string> = {
  green: GLAZE.green, ochre: GLAZE.ochre, terra: GLAZE.terra, cobalt: GLAZE.cobalt, cream: '#fff8e8',
};
export const FAINT_OPACITY: Record<Color, number> = { green: 0.5, ochre: 0.5, terra: 0.5, cobalt: 0.5, cream: 0.75 };
export const CLAY = '#d8b48a';
export const INK = '#2c1a10';
export const GOLD = '#e8b23a';
