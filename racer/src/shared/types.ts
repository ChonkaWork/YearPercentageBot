import type { Rng } from './rng';

export type RegionId = 'saltglass' | 'pinewake' | 'ochre' | 'neonhaven' | 'frostfell' | 'afterglow';
export type TrackId = `${RegionId}-${1 | 2 | 3}`;
export type CarId =
  | 'ember' | 'tidewing' | 'daydream' | 'sundowner' | 'bruin'
  | 'ironbark' | 'sable' | 'voltaic' | 'halcyon' | 'skylance';
export type WeatherKind = 'clear' | 'mist' | 'dust' | 'rain' | 'snow' | 'aurora';
export type Quality = 'low' | 'medium' | 'high';

/** One authored road section. Curve eases in over the first 25%, holds 50%, eases out 25%. */
export interface SectionDef {
  len: number; // segments, >= 4
  curve: number; // -6..6, positive = right
  dy: number; // metres of height change across the section (eased), may be negative
}

export interface TrackDef {
  id: TrackId;
  region: RegionId;
  index: 1 | 2 | 3;
  name: string;
  blurb: string; // <= 60 chars
  laps: number;
  aiLevel: number; // 0..1
  weather: WeatherKind;
  maxCurve: number;
  recommendedCar: CarId;
  sections: SectionDef[];
}

/** Built geometry. Structure-of-arrays, never mutated after build. */
export interface Track {
  id: TrackId;
  segCount: number;
  length: number; // segCount * SEG_LEN
  curve: Float32Array; // per segment
  y: Float32Array; // segCount + 1 heights (y[segCount] === y[0] === 0)
  maxCurveSeg: number; // index of the sharpest segment
}

export interface OrbDef {
  s: number;
  x: number;
  kind: 0 | 1;
} // 0 orb, 1 prism; s within one lap

export interface CarDef {
  id: CarId;
  name: string;
  shape: 'hatch' | 'coupe' | 'muscle' | 'wedge' | 'fastback' | 'hyper' | 'roadster' | 'brute' | 'van' | 'formula';
  topSpeed: number;
  accel: number;
  grip: number;
  boost: number;
  unlockStars: number;
  /** When present, the car unlocks after finishing this many different tracks in co-op (stars are ignored). */
  unlockCoopTracks?: number;
  tier: number; // tier 0..5
}

export interface RegionDef {
  id: RegionId;
  name: string;
  tagline: string;
  unlockStars: number;
  tracks: TrackId[];
}

export const enum CarKind {
  Human = 0,
  Ai = 1,
  Remote = 2,
}
export const enum CarFlag {
  Boosting = 1,
  Braking = 2,
  Offroad = 4,
  Drafting = 8,
  Finished = 16,
  Bumped = 32,
  Lost = 64,
}

export interface CarState {
  slot: number; // 0..7, fixed for the race
  kind: CarKind; // Remote = kinematic, written by the net layer
  owned: boolean; // this client integrates and resolves collisions for it
  carId: CarId;
  paint: number;
  name: string;
  isPartner: boolean;
  s: number;
  x: number;
  v: number;
  ps: number;
  px: number; // values at the previous tick, for render interpolation
  steer: number; // -1..1 visual
  flags: number; // CarFlag bitfield
  meter: number;
  boostT: number;
  orbs: number;
  bumps: number;
  lap: number; // 1..laps
  lapStartMs: number;
  bestLapMs: number; // bestLapMs = -1 until a lap is completed
  finishMs: number; // -1 while running
  place: number; // 1..8, updated every tick
  // AI only
  paceIndex: number;
  lane: number;
  targetX: number;
  targetV: number;
}

export type RacePhase = 'grid' | 'countdown' | 'racing' | 'done';

export interface RaceEntry {
  kind: CarKind;
  owned: boolean;
  carId: CarId;
  paint: number;
  name: string;
  isPartner: boolean;
  paceIndex: number; // paceIndex -1 for humans
}

export interface RaceConfig {
  trackId: TrackId;
  seed: number; // uint32
  mode: 'solo' | 'coop';
  localSlot: number;
  entries: RaceEntry[]; // exactly FIELD_SIZE, index = slot, in grid order (slot 0 = P1)
  laps?: number; // override for tests/debug
}

export type RaceEventType =
  | 'countdown'
  | 'go'
  | 'orb'
  | 'prism'
  | 'boost'
  | 'boostEnd'
  | 'bump'
  | 'pass'
  | 'passed'
  | 'draft'
  | 'glowLink'
  | 'lap'
  | 'finalLap'
  | 'finish'
  | 'partnerFinish'
  | 'partnerLost';
export interface RaceEvent {
  type: RaceEventType;
  slot: number;
  value: number;
}
/** Fixed ring of 32 preallocated events. Consumers call drain(cb) once per frame. */
export interface RaceEventBuffer {
  push(type: RaceEventType, slot: number, value: number): void;
  drain(cb: (e: RaceEvent) => void): void;
}

export interface RaceState {
  cfg: RaceConfig;
  track: Track;
  trackDef: TrackDef;
  laps: number;
  orbs: OrbDef[];
  orbsPerLap: number;
  orbTaken: Uint8Array; // orbs.length, for the LOCAL car's current lap
  tick: number;
  timeMs: number; // timeMs < 0 during countdown, 0 at GO
  phase: RacePhase;
  cars: CarState[]; // length FIELD_SIZE, never reallocated
  order: Uint8Array; // slots sorted by place
  rng: Rng;
  events: RaceEventBuffer;
  firstHumanFinishMs: number; // -1 until set
}

export interface InputFrame {
  steer: number;
  throttle: number;
  brake: number;
  boost: boolean;
}

export interface FinalRow {
  slot: number;
  name: string;
  carId: CarId;
  paint: number;
  human: boolean;
  isLocal: boolean;
  isPartner: boolean;
  place: number;
  timeMs: number /* -1 = DNF */;
}
export interface RaceOutcome {
  trackId: TrackId;
  mode: 'solo' | 'coop' | 'coop-split';
  rows: FinalRow[]; // 8 rows sorted by place
  place: number;
  teamPlace: number;
  stars: number;
  badge: boolean;
  tandem: boolean;
  timeMs: number;
  bestLapMs: number;
  orbs: number;
  orbsTotal: number;
  duel: null | { me: number; partner: number };
}

export interface HudModel {
  // one object, mutated in place by the controller
  place: number;
  field: number;
  lap: number;
  laps: number;
  speedKmh: number;
  meter: number;
  boosting: boolean;
  drafting: boolean;
  timeMs: number;
  countdown: number; // 3,2,1,0(GO),-1 none
  progress: Float32Array; // FIELD_SIZE values 0..1 by slot
  kinds: Uint8Array; // per slot: 0 ai, 1 me, 2 partner
  partner: null | { name: string; gapM: number; link: 'ok' | 'weak' | 'lost'; finished: boolean };
  banner: string; // '' or 'FINAL LAP', 'FINAL DASH 14', 'WAITING FOR PARTNER'
  wrongWayOrOffroad: boolean;
  /** Co-op: "NICK \u{1F525}" for 2 s when the partner reacted from off screen; '' otherwise. */
  chipNote?: string;
}

export interface TrackResult {
  stars: number;
  badge: boolean;
  bestPlace: number;
  bestTimeMs: number;
  bestLapMs: number;
  coop: boolean;
}
export interface Profile {
  version: 1;
  nickname: string; // 1..12 chars
  carId: CarId;
  paint: number;
  results: Partial<Record<TrackId, TrackResult>>;
  stats: {
    races: number;
    wins: number;
    coopRaces: number;
    duelWins: number;
    duelLosses: number;
    orbs: number;
    distanceKm: number;
  };
  lastRoomCode: string; // '' or 4 chars
}
export interface Settings {
  version: 1;
  master: number;
  music: number;
  sfx: number;
  muted: boolean; // volumes 0..1
  controlScheme: 'buttons' | 'slide';
  autoAccel: boolean;
  quality: 'auto' | Quality;
  reducedMotion: boolean;
  forceRotate: boolean; // "play sideways" stage rotation
  autoFullscreen: boolean;
  haptics: boolean;
  showFps: boolean;
  hintsSeen: boolean; // first-run hint overlay has been shown (added by WS0 for WS10)
  /** Co-op loadout, separate from the solo garage: everything is unlocked in a room. '' / -1 = follow the garage. */
  coopCar: CarId | '';
  coopPaint: number;
}
