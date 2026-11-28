// Six regional themes: palettes from PLAN 1.6 plus the art-direction extras the renderer needs.
import type { RegionId, WeatherKind } from '../shared/types';
import { mix } from './colors';

export interface SceneryEntry {
  id: string;
  weight: number;
  /** Lateral band in half-road-widths (road edge = 1, drivable wall = 2.2). */
  xMin: number;
  xMax: number;
  /** 'L' / 'R' restricts the side; omitted = both. */
  side?: 'L' | 'R';
}

export interface SceneryRules {
  density: number; // chance per segment per side
  minGap: number; // segments between props on the same side
  props: SceneryEntry[];
  landmark: string;
  landmarkEvery: number; // segments
  marker: string; // roadside post every `markerEvery` segments
  markerEvery: number;
}

export interface Theme {
  region: RegionId;
  weather: WeatherKind;
  night: boolean;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fog: string;
  fogMax: number;
  ground: [string, string];
  road: [string, string];
  rumble: [string, string];
  edge: string;
  lane: string;
  accent: string;
  orb: string;
  /** Sun disc: fractions of canvas width / of the sky height above the horizon. */
  sun: null | { fx: number; fy: number; r: number; color: string; glow: string };
  sea: null | { color: [string, string]; shore: number };
  glowEdges: boolean;
  wet: boolean;
  scenery: SceneryRules;
}

const BASE: Record<RegionId, Theme> = {
  saltglass: {
    region: 'saltglass', weather: 'clear', night: false,
    skyTop: '#2b3a67', skyMid: '#b0638a', skyHorizon: '#ffb38a', fog: '#f4b79a', fogMax: 0.62,
    ground: ['#e8d9a8', '#e0cf9c'], road: ['#5a5f73', '#555a6d'], rumble: ['#f4f1ea', '#2ec4b6'],
    edge: '#f4f1ea', lane: '#f4f1ea', accent: '#2ec4b6', orb: '#fff1a8',
    sun: { fx: 0.68, fy: 0.07, r: 0.11, color: '#fff3d2', glow: '#ffc896' },
    sea: { color: ['#2c9aae', '#2993a6'], shore: 3.3 },
    glowEdges: false, wet: false,
    scenery: {
      density: 0.2, minGap: 3,
      props: [
        { id: 'sg_palm', weight: 5, xMin: 1.95, xMax: 5.5, side: 'R' },
        { id: 'sg_palm', weight: 1.4, xMin: 1.9, xMax: 3.0, side: 'L' },
        { id: 'sg_hut', weight: 2, xMin: 2.4, xMax: 6, side: 'R' },
        { id: 'sg_umbrella', weight: 2, xMin: 1.95, xMax: 3.1 },
        { id: 'sg_dune', weight: 3, xMin: 4, xMax: 9, side: 'R' },
        { id: 'sg_buoy', weight: 3.2, xMin: 4, xMax: 9, side: 'L' },
        { id: 'sg_mast', weight: 2.4, xMin: 4.5, xMax: 11, side: 'L' },
      ],
      landmark: 'sg_lighthouse', landmarkEvery: 150, marker: 'sg_post', markerEvery: 6,
    },
  },
  pinewake: {
    region: 'pinewake', weather: 'mist', night: false,
    skyTop: '#6f8fa8', skyMid: '#a9bfc4', skyHorizon: '#dfe7d8', fog: '#d4dfd2', fogMax: 0.88,
    ground: ['#4d7a4a', '#47724a'], road: ['#55585c', '#505357'], rumble: ['#e9e6dc', '#f2c14e'],
    edge: '#eceadf', lane: '#eceadf', accent: '#f2c14e', orb: '#ffe36e',
    sun: { fx: 0.3, fy: 0.55, r: 0.06, color: '#f6f2de', glow: '#e9f0dc' },
    sea: null, glowEdges: false, wet: false,
    scenery: {
      density: 0.4, minGap: 2,
      props: [
        { id: 'pw_pine_a', weight: 6, xMin: 1.95, xMax: 8 },
        { id: 'pw_pine_b', weight: 5, xMin: 1.95, xMax: 8 },
        { id: 'pw_logs', weight: 1.2, xMin: 1.95, xMax: 4 },
        { id: 'pw_cabin', weight: 0.7, xMin: 2.5, xMax: 6 },
        { id: 'pw_fern', weight: 2.4, xMin: 1.9, xMax: 4.5 },
        { id: 'pw_stump', weight: 1.4, xMin: 1.9, xMax: 4 },
      ],
      landmark: 'pw_tower', landmarkEvery: 160, marker: 'pw_post', markerEvery: 6,
    },
  },
  ochre: {
    region: 'ochre', weather: 'clear', night: false,
    skyTop: '#3f8fc4', skyMid: '#8fb9cf', skyHorizon: '#f6d6a0', fog: '#efc99a', fogMax: 0.6,
    ground: ['#c9773c', '#c06f36'], road: ['#6b5a4e', '#66564a'], rumble: ['#f0e0c8', '#e4572e'],
    edge: '#f3e6cf', lane: '#f3e6cf', accent: '#e4572e', orb: '#7af0ff',
    sun: { fx: 0.28, fy: 0.78, r: 0.07, color: '#fffbe6', glow: '#fff0c4' },
    sea: null, glowEdges: false, wet: false,
    scenery: {
      density: 0.16, minGap: 4,
      props: [
        { id: 'oc_mesa', weight: 2.4, xMin: 4.5, xMax: 11 },
        { id: 'oc_cactus_a', weight: 4, xMin: 1.95, xMax: 6 },
        { id: 'oc_cactus_b', weight: 3.4, xMin: 1.95, xMax: 6 },
        { id: 'oc_pump', weight: 1.2, xMin: 2.4, xMax: 6 },
        { id: 'oc_boulders', weight: 3, xMin: 1.9, xMax: 7 },
        { id: 'oc_deadtree', weight: 1.6, xMin: 2.0, xMax: 6 },
      ],
      landmark: 'oc_arch', landmarkEvery: 170, marker: 'oc_post', markerEvery: 8,
    },
  },
  neonhaven: {
    region: 'neonhaven', weather: 'clear', night: true,
    skyTop: '#0d1030', skyMid: '#251346', skyHorizon: '#4a2368', fog: '#2b1a4a', fogMax: 0.78,
    ground: ['#161a2e', '#131729'], road: ['#2a2d3a', '#262936'], rumble: ['#ff3fa4', '#3b2a66'],
    edge: '#33e0ff', lane: '#d9d3ff', accent: '#ff3fa4', orb: '#7dffd0',
    sun: null, sea: null, glowEdges: true, wet: false,
    scenery: {
      density: 0.34, minGap: 2,
      props: [
        { id: 'nh_tower_a', weight: 3.5, xMin: 2.1, xMax: 7 },
        { id: 'nh_tower_b', weight: 3.2, xMin: 2.1, xMax: 7 },
        { id: 'nh_shop', weight: 2.2, xMin: 2.0, xMax: 4.5 },
        { id: 'nh_sign', weight: 2.6, xMin: 1.95, xMax: 4 },
        { id: 'nh_lamp', weight: 3, xMin: 2.35, xMax: 2.7 },
        { id: 'nh_barrier', weight: 2, xMin: 2.3, xMax: 2.5 },
      ],
      landmark: 'nh_spire', landmarkEvery: 140, marker: 'nh_post', markerEvery: 5,
    },
  },
  frostfell: {
    region: 'frostfell', weather: 'clear', night: false,
    skyTop: '#1f2f5a', skyMid: '#6a8cc0', skyHorizon: '#a9c6e8', fog: '#bdd0e8', fogMax: 0.74,
    ground: ['#e9f1f7', '#dfe9f2'], road: ['#6c7480', '#666e7a'], rumble: ['#7ae7ff', '#f4f9ff'],
    edge: '#f4f9ff', lane: '#f0f6fb', accent: '#7ae7ff', orb: '#ffd86b',
    sun: null, sea: null, glowEdges: false, wet: false,
    scenery: {
      density: 0.3, minGap: 2,
      props: [
        { id: 'ff_pine', weight: 6, xMin: 1.95, xMax: 8 },
        { id: 'ff_spire', weight: 2.4, xMin: 2.4, xMax: 8 },
        { id: 'ff_cabin', weight: 0.8, xMin: 2.5, xMax: 6 },
        { id: 'ff_drift', weight: 2.6, xMin: 1.9, xMax: 5 },
        { id: 'ff_rock', weight: 2, xMin: 1.9, xMax: 6 },
      ],
      landmark: 'ff_arch', landmarkEvery: 170, marker: 'ff_pole', markerEvery: 5,
    },
  },
  afterglow: {
    region: 'afterglow', weather: 'clear', night: false,
    skyTop: '#2a0f3d', skyMid: '#a8325a', skyHorizon: '#ff6b3d', fog: '#a2384c', fogMax: 0.66,
    ground: ['#2b1b2e', '#271829'], road: ['#3b3340', '#37303c'], rumble: ['#ffd23f', '#2b1b2e'],
    edge: '#ffe58a', lane: '#ffe9a8', accent: '#ffd23f', orb: '#7affd9',
    sun: { fx: 0.62, fy: 0.06, r: 0.13, color: '#ffe9a0', glow: '#ff9a52' },
    sea: null, glowEdges: false, wet: false,
    scenery: {
      density: 0.26, minGap: 3,
      props: [
        { id: 'ag_basalt', weight: 4, xMin: 2.0, xMax: 8 },
        { id: 'ag_vent', weight: 2.6, xMin: 1.95, xMax: 5 },
        { id: 'ag_mast', weight: 1.6, xMin: 2.8, xMax: 6 },
        { id: 'ag_pylon', weight: 2, xMin: 1.95, xMax: 4 },
        { id: 'ag_shard', weight: 2.6, xMin: 1.95, xMax: 7 },
      ],
      landmark: 'ag_ring', landmarkEvery: 150, marker: 'ag_post', markerEvery: 6,
    },
  },
};

/** Theme for a region under a given weather (fog colour, density and sky are adjusted). */
export function resolveTheme(region: RegionId, weather: WeatherKind): Theme {
  const b = BASE[region];
  const t: Theme = {
    ...b,
    weather,
    ground: [b.ground[0], b.ground[1]],
    road: [b.road[0], b.road[1]],
    rumble: [b.rumble[0], b.rumble[1]],
    sea: b.sea ? { color: [b.sea.color[0], b.sea.color[1]], shore: b.sea.shore } : null,
    scenery: b.scenery,
  };
  switch (weather) {
    case 'mist':
      t.fog = mix(b.fog, '#eef1ea', 0.35);
      t.fogMax = Math.max(b.fogMax, 0.9);
      t.skyHorizon = mix(b.skyHorizon, t.fog, 0.55);
      t.skyMid = mix(b.skyMid, t.fog, 0.35);
      break;
    case 'dust':
      t.fog = '#d9a566';
      t.fogMax = 0.9;
      t.skyTop = mix(b.skyTop, '#b98a5a', 0.45);
      t.skyMid = mix(b.skyMid, '#d9a566', 0.6);
      t.skyHorizon = mix(b.skyHorizon, '#d9a566', 0.7);
      if (t.sun) t.sun = { ...t.sun, color: '#fff0c0', glow: '#e9b36c', r: t.sun.r * 1.2 };
      break;
    case 'rain':
      t.fog = mix(b.fog, '#2f2a52', 0.4);
      t.fogMax = 0.8;
      t.skyTop = mix(b.skyTop, '#05061a', 0.35);
      t.skyHorizon = mix(b.skyHorizon, '#301d58', 0.3);
      t.wet = true;
      break;
    case 'snow':
      t.fog = '#cfdcec';
      t.fogMax = 0.9;
      t.skyTop = mix(b.skyTop, '#5f7396', 0.4);
      t.skyMid = mix(b.skyMid, '#cfdcec', 0.45);
      t.skyHorizon = mix(b.skyHorizon, '#e4edf6', 0.55);
      break;
    case 'aurora':
      t.night = true;
      t.skyTop = '#0b0520';
      t.skyMid = '#1d1040';
      t.skyHorizon = '#5a2358';
      t.fog = '#33193f';
      t.fogMax = 0.7;
      t.sun = null;
      t.glowEdges = true;
      break;
    default:
      break;
  }
  return t;
}

export function regionOrder(): RegionId[] {
  return ['saltglass', 'pinewake', 'ochre', 'neonhaven', 'frostfell', 'afterglow'];
}
