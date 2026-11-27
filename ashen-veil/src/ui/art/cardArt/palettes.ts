import type { PaletteId } from '../../../content/artIds';

/** Colour set driving one procedural illustration. */
export interface Palette {
  /** Sky gradient: zenith, middle, horizon. */
  sky: [string, string, string];
  /** Distant silhouette layer colour. */
  far: string;
  /** Near silhouette layer colour. */
  near: string;
  /** Atmospheric fog tint. */
  fog: string;
  /** Main light colour (halo, rays). */
  glow: string;
  /** Bright accent (glowing parts, runes). */
  accent: string;
  /** White-hot core colour. */
  hot: string;
  /** Motif material: lit side. */
  light: string;
  /** Motif material: mid tone. */
  mid: string;
  /** Motif material: shadow side. */
  dark: string;
  /** Cloth / leather tones (light, dark). */
  cloth: [string, string];
  /** Floating particle colour. */
  ember: string;
  /** Rim-light highlight colour. */
  rim: string;
  /** Ink outline colour. */
  outline: string;
}

export const PALETTES: Record<PaletteId, Palette> = {
  ember: {
    sky: ['#0d0706', '#2e140b', '#6a2c10'],
    far: '#3a1a10',
    near: '#0c0605',
    fog: '#b8582a',
    glow: '#e07a2a',
    accent: '#ffb44a',
    hot: '#fff2c8',
    light: '#f0d49a',
    mid: '#a8763a',
    dark: '#3a2210',
    cloth: ['#a83a1e', '#3a120a'],
    ember: '#ffb24a',
    rim: '#ffe2a8',
    outline: '#0a0504',
  },
  veil: {
    sky: ['#05070c', '#13202e', '#1f4a50'],
    far: '#18323c',
    near: '#04070b',
    fog: '#3f8a94',
    glow: '#3fb6a8',
    accent: '#7fe0d4',
    hot: '#e8fffb',
    light: '#cfeee8',
    mid: '#5e8f98',
    dark: '#16262e',
    cloth: ['#3a6e78', '#121e2a'],
    ember: '#8ff0e2',
    rim: '#dafff9',
    outline: '#03060a',
  },
  blood: {
    sky: ['#0b0406', '#2a0a10', '#561219'],
    far: '#3a0e14',
    near: '#0a0304',
    fog: '#8e2a30',
    glow: '#c23a3a',
    accent: '#ff7060',
    hot: '#ffe0d0',
    light: '#ecc4b4',
    mid: '#9a4a44',
    dark: '#2e0c10',
    cloth: ['#8e1f2a', '#2a0609'],
    ember: '#ff6a50',
    rim: '#ffcfc0',
    outline: '#080203',
  },
  bone: {
    sky: ['#0c0b0a', '#26221e', '#4a4335'],
    far: '#3a342c',
    near: '#0a0908',
    fog: '#8c826e',
    glow: '#cfc3a6',
    accent: '#f4ead2',
    hot: '#ffffff',
    light: '#f2ead8',
    mid: '#a89c84',
    dark: '#3a332a',
    cloth: ['#6e6454', '#24201a'],
    ember: '#efe2c4',
    rim: '#fffaf0',
    outline: '#080706',
  },
  rot: {
    sky: ['#070906', '#1a2010', '#384118'],
    far: '#262e14',
    near: '#060805',
    fog: '#6a7a32',
    glow: '#9aa84a',
    accent: '#d4e47a',
    hot: '#f4ffd0',
    light: '#d0dc96',
    mid: '#6b7a3a',
    dark: '#1c2210',
    cloth: ['#4a5a24', '#161c0a'],
    ember: '#c8dc64',
    rim: '#f0ffc0',
    outline: '#050604',
  },
  iron: {
    sky: ['#07080b', '#1a2029', '#3a424e'],
    far: '#262c36',
    near: '#06070a',
    fog: '#64728a',
    glow: '#8ea6c4',
    accent: '#d8e6f6',
    hot: '#ffffff',
    light: '#e2e8ef',
    mid: '#7c8896',
    dark: '#1e242c',
    cloth: ['#4a5a72', '#151b25'],
    ember: '#c8dcf0',
    rim: '#f4f8ff',
    outline: '#040507',
  },
  void: {
    sky: ['#050309', '#170e24', '#30204a'],
    far: '#221636',
    near: '#040208',
    fog: '#4a3566',
    glow: '#7a5aa8',
    accent: '#c4a4f4',
    hot: '#f4ecff',
    light: '#d6c8f0',
    mid: '#6a4c93',
    dark: '#1a1028',
    cloth: ['#4a3566', '#140c20'],
    ember: '#b898ec',
    rim: '#efe4ff',
    outline: '#030106',
  },
  gold: {
    sky: ['#0b0805', '#2a1f0e', '#58441b'],
    far: '#3a2c12',
    near: '#090704',
    fog: '#9a7a3c',
    glow: '#d8b05a',
    accent: '#ffe49a',
    hot: '#fffbe8',
    light: '#f8e2a4',
    mid: '#c9a35b',
    dark: '#3a2a10',
    cloth: ['#8a5a1a', '#2a1a06'],
    ember: '#ffe08a',
    rim: '#fff4cc',
    outline: '#080603',
  },
};
