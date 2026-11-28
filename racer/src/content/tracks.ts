import type { CarId, RegionId, SectionDef, TrackDef, TrackId, WeatherKind } from '../shared/types';

// Track DSL (PLAN 2.4). curve: positive = right. dy in metres, eased across the section.
export const st = (len: number): SectionDef => ({ len, curve: 0, dy: 0 });
export const turn = (len: number, curve: number): SectionDef => ({ len, curve, dy: 0 });
export const hill = (len: number, dy: number): SectionDef => ({ len, curve: 0, dy });
export const sweep = (len: number, curve: number, dy: number): SectionDef => ({ len, curve, dy });

interface Meta {
  id: TrackId;
  name: string;
  blurb: string;
  segs: number; // authored lap length (the table value)
  laps: number;
  aiLevel: number;
  maxCurve: number;
  maxHill: number;
  weather: WeatherKind;
  car: CarId;
  sections: SectionDef[];
}

const META: Meta[] = [
  // ---- Saltglass Coast: gentle, wide, learn the glow meter ----
  {
    id: 'saltglass-1', name: 'Harbor Mile', blurb: 'Seaside boulevard with a double-apex sweeper.',
    segs: 520, laps: 3, aiLevel: 0.09, maxCurve: 2.5, maxHill: 8, weather: 'clear', car: 'ember',
    sections: [st(40), sweep(60, 1.5, 6), st(50), turn(44, 2.5), turn(44, 2.2), st(52), hill(40, -6), turn(50, -2), st(60), turn(56, -1.8), st(24)],
  },
  {
    id: 'saltglass-2', name: 'Lighthouse Loop', blurb: 'One long headland wrap around the lighthouse.',
    segs: 600, laps: 3, aiLevel: 0.15, maxCurve: 3, maxHill: 12, weather: 'clear', car: 'ember',
    sections: [st(40), hill(50, 10), turn(70, 2.5), st(50), turn(130, -3), st(44), sweep(60, 2, -10), turn(40, -1.5), st(60), turn(32, 1.2), st(24)],
  },
  {
    id: 'saltglass-3', name: 'Tidebreak Causeway', blurb: 'A mile-long causeway, then a fast S-chicane.',
    segs: 700, laps: 3, aiLevel: 0.24, maxCurve: 3.5, maxHill: 12, weather: 'mist', car: 'ember',
    sections: [st(40), turn(50, 3), st(130), turn(36, -3.5), turn(36, 3.5), st(90), hill(70, 10), turn(60, 2.5), hill(70, -10), turn(50, -3), st(44), st(24)],
  },
  // ---- Pinewake Highlands: crests, dips, blind rises ----
  {
    id: 'pinewake-1', name: 'Fernhollow Rise', blurb: 'Dip into the hollow, blind crest, then a right.',
    segs: 640, laps: 3, aiLevel: 0.25, maxCurve: 3.5, maxHill: 30, weather: 'mist', car: 'ember',
    sections: [st(40), hill(60, -10), turn(50, 2.5), st(44), hill(70, 26), sweep(60, -3.5, -12), st(50), sweep(60, 3, -4), turn(50, -2.5), st(60), turn(72, 3.2), st(24)],
  },
  {
    id: 'pinewake-2', name: 'Timberline Switchbacks', blurb: 'Four climbing switchbacks, then a long plunge.',
    segs: 720, laps: 3, aiLevel: 0.45, maxCurve: 4.5, maxHill: 40, weather: 'mist', car: 'tidewing',
    sections: [
      st(40), sweep(40, 4.5, 8), st(20), sweep(40, -4.5, 8), st(20), sweep(40, 4.5, 8), st(20), sweep(40, -4.5, 8),
      st(60), hill(60, 6), turn(50, 3), hill(90, -38), st(40), turn(60, -3.5), st(44), turn(32, 2.5), st(24),
    ],
  },
  {
    id: 'pinewake-3', name: 'Cloudrest Summit', blurb: 'Climb above the clouds, then a blind summit drop.',
    segs: 820, laps: 3, aiLevel: 0.38, maxCurve: 4.5, maxHill: 55, weather: 'mist', car: 'tidewing',
    sections: [
      st(40), hill(100, 25), turn(60, 3), hill(60, 15), sweep(70, -3.5, 10), st(50), hill(40, 5), hill(80, -30),
      turn(40, 4.5), hill(70, -25), st(60), turn(50, -3.5), st(40), turn(36, 2.5), st(24),
    ],
  },
  // ---- Ochre Mesa: long straights into hard corners ----
  {
    id: 'ochre-1', name: 'Redwall Canyon', blurb: 'Long canyon straight into a tight hairpin.',
    segs: 700, laps: 3, aiLevel: 0.35, maxCurve: 4.5, maxHill: 25, weather: 'clear', car: 'tidewing',
    sections: [st(40), turn(40, 2), st(120), turn(30, 4.5), st(50), hill(50, 20), turn(70, -3), hill(50, -20), st(80), turn(36, -4.5), st(60), turn(50, 3), st(24)],
  },
  {
    id: 'ochre-2', name: 'Mirage Flats', blurb: 'Endless straights and two huge U-turns. Draft!',
    segs: 900, laps: 2, aiLevel: 0.64, maxCurve: 3.5, maxHill: 10, weather: 'clear', car: 'bruin',
    sections: [st(40), st(180), turn(100, 3.5), turn(100, 3.5), st(150), hill(60, 5), turn(60, -3), hill(60, -5), st(90), turn(36, 2), st(24)],
  },
  {
    id: 'ochre-3', name: 'Duststorm Gulch', blurb: 'Blind four-gate slalom through the dust.',
    segs: 780, laps: 3, aiLevel: 0.55, maxCurve: 5, maxHill: 30, weather: 'dust', car: 'bruin',
    sections: [
      st(40), st(100), turn(34, 5), turn(34, -5), turn(34, 5), turn(34, -4.5), st(60), hill(60, 28), turn(40, 4), hill(60, -28),
      st(50), turn(60, -3.5), st(60), turn(40, 3), st(50), st(24),
    ],
  },
  // ---- Neonhaven: city grid, right angles, overpasses ----
  {
    id: 'neonhaven-1', name: 'Arcade Avenue', blurb: 'City blocks: back-to-back right-angle corners.',
    segs: 620, laps: 3, aiLevel: 0.50, maxCurve: 5.5, maxHill: 10, weather: 'clear', car: 'bruin',
    sections: [
      st(40), turn(30, 5.5), st(44), turn(30, -5.5), st(50), turn(30, 5.5), st(40), turn(30, 5.5), st(60), turn(30, -5.5),
      st(44), hill(40, 8), hill(40, -8), st(50), turn(38, -5), st(24),
    ],
  },
  {
    id: 'neonhaven-2', name: 'Overpass Nine', blurb: 'Climb the flyover, dive into a wet right-angle.',
    segs: 760, laps: 3, aiLevel: 0.695, maxCurve: 5.5, maxHill: 35, weather: 'rain', car: 'sable',
    sections: [
      st(40), turn(40, 4), st(50), hill(80, 30), st(30), hill(60, -30), turn(30, 5.5), st(50), turn(36, -5.5), st(60),
      hill(40, 10), turn(50, 3.5), hill(40, -10), st(60), turn(40, -4.5), turn(30, 4.5), st(24),
    ],
  },
  {
    id: 'neonhaven-3', name: 'Rainline Circuit', blurb: 'Huge main straight, then a wet hairpin and esses.',
    segs: 840, laps: 3, aiLevel: 0.67, maxCurve: 6, maxHill: 20, weather: 'rain', car: 'sable',
    sections: [
      st(40), st(160), turn(30, 6), st(40), turn(40, -4), turn(40, 4), turn(40, -4), st(70), hill(60, 18), turn(40, 5), hill(60, -18),
      st(50), turn(36, -5.5), turn(36, 5.5), st(44), turn(30, -3.5), st(24),
    ],
  },
  // ---- Frostfell Pass: elevation and ice ----
  {
    id: 'frostfell-1', name: 'Icicle Bend', blurb: 'A falling three-turn corkscrew on glass-smooth ice.',
    segs: 700, laps: 3, aiLevel: 0.76, maxCurve: 5, maxHill: 45, weather: 'clear', car: 'sable',
    sections: [
      st(40), hill(80, 30), turn(40, 3), st(40), sweep(60, 4, -12), sweep(60, 4.5, -12), sweep(60, 5, -12), st(50), hill(60, 12),
      turn(50, -4), hill(60, -6), turn(36, 3), st(40), st(24),
    ],
  },
  {
    id: 'frostfell-2', name: 'Whiteout Ridge', blurb: 'Snowy ridge-top zigzag, blind on both ends.',
    segs: 860, laps: 3, aiLevel: 0.60, maxCurve: 5, maxHill: 60, weather: 'snow', car: 'voltaic',
    sections: [
      st(40), hill(120, 40), turn(50, 3), hill(60, 20), turn(34, 5), turn(34, -5), turn(34, 5), turn(34, -5), st(50), hill(100, -40),
      turn(50, -4), hill(60, -20), st(60), turn(50, 3.5), st(60), st(24),
    ],
  },
  {
    id: 'frostfell-3', name: 'Glacier Drop', blurb: 'Seventy metres of descent ending in a hairpin.',
    segs: 960, laps: 2, aiLevel: 0.67, maxCurve: 5.5, maxHill: 70, weather: 'snow', car: 'voltaic',
    sections: [
      st(40), hill(120, 45), turn(60, 3.5), hill(80, 25), st(60), turn(40, 4), st(40), sweep(110, -4, -35), hill(80, -35),
      turn(30, 5.5), st(80), turn(50, -4), st(60), turn(50, 3), turn(36, 2.5), st(24),
    ],
  },
  // ---- Afterglow Ring: everything, fast ----
  {
    id: 'afterglow-1', name: 'Cinder Shore', blurb: 'Linked shoreline esses past glowing vents.',
    segs: 800, laps: 3, aiLevel: 0.85, maxCurve: 5.5, maxHill: 30, weather: 'clear', car: 'voltaic',
    sections: [
      st(40), sweep(70, 3, 6), sweep(70, -4, -6), sweep(70, 5, 10), sweep(70, -5.5, -10), st(60), hill(60, 25), turn(40, 4), hill(60, -25),
      st(70), turn(60, -4.5), turn(50, 4.5), st(56), st(24),
    ],
  },
  {
    id: 'afterglow-2', name: 'Aurora Span', blurb: 'Fly the arched bridge, hairpin at the far end.',
    segs: 940, laps: 3, aiLevel: 0.975, maxCurve: 6, maxHill: 50, weather: 'aurora', car: 'halcyon',
    sections: [
      st(40), turn(36, 4), hill(140, 50), st(100), hill(140, -50), turn(30, 6), st(50), turn(40, -5), turn(40, 5), st(60), turn(50, 5.5),
      st(44), turn(36, -6), turn(36, 5), st(50), turn(24, 3), st(24),
    ],
  },
  {
    id: 'afterglow-3', name: 'The Afterglow', blurb: 'The finale: crest hairpin, slalom, summit, corkscrew.',
    segs: 1100, laps: 3, aiLevel: 0.98, maxCurve: 6, maxHill: 60, weather: 'aurora', car: 'halcyon',
    sections: [
      st(40), turn(44, 3), turn(44, 4.5), st(70), hill(70, 30), sweep(36, 6, -12), st(44), turn(34, -5.5), turn(34, 5.5), turn(34, -5.5),
      turn(34, 5), st(60), hill(100, 42), turn(50, -4), hill(80, -30), sweep(60, 5, -15), sweep(60, 5.5, -15), st(110),
      turn(36, -6), st(60),
    ],
  },
];

export const TRACKS: TrackDef[] = META.map((m) => {
  const region = m.id.split('-')[0] as RegionId;
  return {
    id: m.id,
    region,
    index: Number(m.id.split('-')[1]) as 1 | 2 | 3,
    name: m.name,
    blurb: m.blurb,
    laps: m.laps,
    aiLevel: m.aiLevel,
    weather: m.weather,
    maxCurve: m.maxCurve,
    recommendedCar: m.car,
    sections: m.sections,
  };
});

/** Authoring targets from PLAN 1.6 (lap segments and max hill), used by the tests. */
export const TRACK_TARGETS: Record<string, { segs: number; maxHill: number }> = Object.fromEntries(
  META.map((m) => [m.id, { segs: m.segs, maxHill: m.maxHill }]),
);

export function getTrack(id: TrackId): TrackDef {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[0];
}
