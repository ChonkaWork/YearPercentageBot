// Plain constants shared by the 3D and the flat clock. No three.js in here: the flat clock (and so the Title chunk) must not pull the 3D library in.
export const ROSETTE_X = [-1.05, -0.35, 0.35, 1.05] as const;
export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
/** The colour of the line on the label of each bottle (heart drops red, valerian green, mint blue). */
export const BAND_COLOR: Record<string, string> = { heart: '#b8362c', valer: '#3f8a4c', mint: '#3b74b8' };
