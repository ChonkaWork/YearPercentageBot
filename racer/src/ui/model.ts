// Pure view-model selectors and input helpers. No React, no DOM.
import { TRACK_IDS } from '../shared/constants';
import type { CarDef, CarId, FinalRow, Profile, RaceOutcome, RegionId, TrackDef, TrackId, TrackResult } from '../shared/types';
import type { SessionView } from '../net/session';
import { WEATHER_LABEL, type ContentApi, type PaintDef } from './contentApi';
import { formatPlace } from './format';

type Results = Profile['results'];

/* ---------------- campaign ---------------- */

export interface RegionVM {
  id: RegionId;
  name: string;
  tagline: string;
  unlockStars: number;
  unlocked: boolean;
  starsEarned: number;
  starsMax: number;
  /** stars still missing to open the region (0 when open) */
  starsNeeded: number;
  tracks: TrackId[];
}

export interface TrackVM {
  id: TrackId;
  def: TrackDef;
  unlocked: boolean;
  stars: number;
  badge: boolean;
  coop: boolean;
  played: boolean;
  bestPlace: number;
  bestTimeMs: number;
  bestLapMs: number;
  lengthKm: number;
  weather: string;
  recommendedCar: string;
  lockReason: string;
}

export function trackLengthKm(def: TrackDef): number {
  let seg = 0;
  for (const s of def.sections) seg += s.len;
  return (seg * 4) / 1000;
}

export function regionStars(results: Results, tracks: readonly TrackId[]): number {
  let n = 0;
  for (const id of tracks) n += Math.min(3, Math.max(0, results[id]?.stars ?? 0));
  return n;
}

export function regionVMs(content: ContentApi, results: Results): RegionVM[] {
  const total = content.totalStars(results);
  return content.regions.map((r) => ({
    id: r.id,
    name: r.name,
    tagline: r.tagline,
    unlockStars: r.unlockStars,
    unlocked: content.isRegionUnlocked(results, r.id),
    starsEarned: regionStars(results, r.tracks),
    starsMax: r.tracks.length * 3,
    starsNeeded: Math.max(0, r.unlockStars - total),
    tracks: r.tracks.slice(),
  }));
}

/** `mask` (union of both players' unlocked-track masks) switches to co-op room rules. */
export function trackVMs(
  content: ContentApi,
  results: Results,
  regionId: RegionId,
  mask?: { a: number; b: number },
): TrackVM[] {
  const region = content.getRegion(regionId);
  const regionOpen = content.isRegionUnlocked(results, regionId);
  const out: TrackVM[] = [];
  for (let i = 0; i < region.tracks.length; i++) {
    const id = region.tracks[i];
    const def = content.getTrack(id);
    const r: TrackResult | undefined = results[id];
    const unlocked = mask ? content.trackFromMask(mask.a, mask.b, id) : content.isTrackUnlocked(results, id);
    out.push({
      id,
      def,
      unlocked,
      stars: r?.stars ?? 0,
      badge: r?.badge ?? false,
      coop: r?.coop ?? false,
      played: !!r,
      bestPlace: r?.bestPlace ?? 0,
      bestTimeMs: r?.bestTimeMs ?? -1,
      bestLapMs: r?.bestLapMs ?? -1,
      lengthKm: trackLengthKm(def),
      weather: WEATHER_LABEL[def.weather],
      recommendedCar: content.getCar(def.recommendedCar).name,
      lockReason: mask ? 'Not open for either player' : !regionOpen || i === 0 ? 'Region locked' : 'Earn a star on the previous track',
    });
  }
  return out;
}

/** First open track without a star, else the last open track, else the first track. */
export function defaultTrack(content: ContentApi, results: Results, preferred?: TrackId | null): TrackId {
  if (preferred && content.tracks.some((t) => t.id === preferred)) return preferred;
  let lastOpen: TrackId | null = null;
  for (const t of content.tracks) {
    if (!content.isRegionUnlocked(results, t.region) || !content.isTrackUnlocked(results, t.id)) continue;
    lastOpen = t.id;
    if ((results[t.id]?.stars ?? 0) === 0) return t.id;
  }
  return lastOpen ?? content.tracks[0].id;
}

/** Next track in campaign order, or null at the end. */
export function nextTrackId(content: ContentApi, id: TrackId): TrackId | null {
  const i = content.tracks.findIndex((t) => t.id === id);
  return i >= 0 && i + 1 < content.tracks.length ? content.tracks[i + 1].id : null;
}

export function trackIndexOf(id: TrackId): number {
  return TRACK_IDS.indexOf(id);
}

export function trackAtIndex(content: ContentApi, index: number): TrackDef | null {
  const id = TRACK_IDS[index];
  if (!id) return null;
  const t = content.tracks.find((x) => x.id === id);
  return t ?? null;
}

/* ---------------- garage ---------------- */

export interface StatBar {
  key: 'speed' | 'accel' | 'grip' | 'boost';
  label: string;
  /** 0.12..1, normalised over the car table */
  value: number;
  text: string;
}

/** Maps v within [min, max] to 0.12..1 (so the weakest car still shows a visible bar). */
export function normalizeStat(v: number, min: number, max: number): number {
  if (!(max > min)) return 1;
  const t = (v - min) / (max - min);
  return 0.12 + 0.88 * Math.min(1, Math.max(0, t));
}

export function carStatBars(car: CarDef, cars: readonly CarDef[]): StatBar[] {
  const range = (pick: (c: CarDef) => number): [number, number] => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const c of cars) {
      lo = Math.min(lo, pick(c));
      hi = Math.max(hi, pick(c));
    }
    return [lo, hi];
  };
  const [sLo, sHi] = range((c) => c.topSpeed);
  const [aLo, aHi] = range((c) => c.accel);
  const [gLo, gHi] = range((c) => c.grip);
  const [bLo, bHi] = range((c) => c.boost);
  return [
    { key: 'speed', label: 'Top speed', value: normalizeStat(car.topSpeed, sLo, sHi), text: `${Math.round(car.topSpeed * 3.6)} km/h` },
    { key: 'accel', label: 'Accel', value: normalizeStat(car.accel, aLo, aHi), text: car.accel.toFixed(1) },
    { key: 'grip', label: 'Grip', value: normalizeStat(car.grip, gLo, gHi), text: car.grip.toFixed(2) },
    { key: 'boost', label: 'Boost', value: normalizeStat(car.boost, bLo, bHi), text: `+${Math.round(car.boost * 100)}%` },
  ];
}

export interface CarVM {
  id: CarId;
  def: CarDef;
  unlocked: boolean;
  starsNeeded: number;
  /** Short lock text for a thumbnail, e.g. "20 stars" or "2 tracks together" (empty when unlocked). */
  lockLabel: string;
  /** Longer lock text for the Select button (empty when unlocked). */
  lockHint: string;
}
export function carVMs(content: ContentApi, results: Results): CarVM[] {
  const total = content.totalStars(results);
  return content.cars.map((def) => {
    const unlocked = content.isCarUnlocked(results, def.id);
    const coop = def.unlockCoopTracks;
    const starsNeeded = coop !== undefined ? 0 : Math.max(0, def.unlockStars - total);
    const lockLabel = unlocked ? '' : coop !== undefined ? `${coop} tracks together` : `${def.unlockStars}\u2605`;
    const lockHint = unlocked
      ? ''
      : coop !== undefined
        ? `Finish ${coop} tracks together`
        : `${starsNeeded} more \u2605`;
    return { id: def.id, def, unlocked, starsNeeded, lockLabel, lockHint };
  });
}

export interface PaintVM extends PaintDef {
  index: number;
  unlocked: boolean;
  /** badges required in total (0 for the free paints) */
  badgesRequired: number;
}
export function paintVMs(content: ContentApi, results: Results): PaintVM[] {
  return content.paints.map((p, index) => ({
    ...p,
    index,
    unlocked: content.isPaintUnlocked(results, index),
    badgesRequired: index < 4 ? 0 : 3 * (index - 3),
  }));
}

/* ---------------- multiplayer / room ---------------- */

/** Co-op: every track is open for both players (solo campaign rules are untouched). */
export const ALL_TRACKS_MASK = (1 << TRACK_IDS.length) - 1;
export function coopMask(): { a: number; b: number } {
  return { a: ALL_TRACKS_MASK, b: ALL_TRACKS_MASK };
}

export interface CoopCarVM {
  id: CarId;
  def: CarDef;
  selected: boolean;
}
export interface CoopPaintVM extends PaintDef {
  index: number;
  selected: boolean;
}
/** Car and paint options of the room's picker: every car and paint, whatever the garage says. */
export function coopPickerVM(content: ContentApi, sel: { carId: CarId; paint: number }): { cars: CoopCarVM[]; paints: CoopPaintVM[] } {
  return {
    cars: content.cars.map((def) => ({ id: def.id, def, selected: def.id === sel.carId })),
    paints: content.paints.map((p, index) => ({ ...p, index, selected: index === sel.paint })),
  };
}

export const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export const CODE_LENGTH = 4;

/** Accepts either case, strips spaces and anything outside the code alphabet, cuts to 4. */
export function normalizeCode(raw: string): string {
  let out = '';
  for (const ch of raw.toLowerCase()) {
    if (CODE_ALPHABET.includes(ch)) out += ch;
    if (out.length >= CODE_LENGTH) break;
  }
  return out;
}
export function isCodeComplete(code: string): boolean {
  return normalizeCode(code).length === CODE_LENGTH;
}
/** The four display cells for a (possibly partial) code. */
export function codeCells(code: string): string[] {
  const c = normalizeCode(code).toUpperCase();
  return Array.from({ length: CODE_LENGTH }, (_, i) => c[i] ?? '');
}

export interface OpenGameVM {
  code: string;
  nick: string;
  paintHex: string;
  paintHex2?: string;
  trackName: string;
}
export function openGameVMs(view: SessionView, content: ContentApi): OpenGameVM[] {
  return view.openGames.slice(0, 8).map((g) => {
    const p = content.paints[Math.max(0, Math.min(content.paints.length - 1, g.paint))];
    const t = trackAtIndex(content, g.trackIndex);
    return { code: g.code, nick: g.nick, paintHex: p?.hex ?? '#ffb000', paintHex2: p?.hex2, trackName: t?.name ?? 'Any track' };
  });
}

export function connectionLabel(view: SessionView, busy: boolean): { text: string; tone: 'ok' | 'warn' | 'off' } {
  if (view.status === 'unavailable') return { text: 'Solo only', tone: 'off' };
  if (busy || view.status === 'joining') return { text: 'Connecting to the game...', tone: 'warn' };
  if (!view.connected) return { text: 'Reconnecting...', tone: 'warn' };
  const via = view.transport === 'lan' ? 'home hub' : view.transport === 'room' ? 'Claude room' : view.transport === 'none' ? 'offline' : view.transport;
  return { text: `Connected via ${via}`, tone: 'ok' };
}

export type RoomView = NonNullable<SessionView['room']>;
export type RoomMode = 'lobby' | 'loading' | 'racing' | 'spectate' | 'results';

export interface RoomVM {
  mode: RoomMode;
  isHost: boolean;
  hasPartner: boolean;
  startLabel: string;
  startEnabled: boolean;
  readyLabel: string;
  partnerLink: 'ok' | 'weak' | 'lost' | null;
  linkLabel: string;
  duelText: string;
  /** host: partner is in and not ready yet */
  waitingForReady: boolean;
}

export function roomVM(room: RoomView): RoomVM {
  const isHost = room.role === 'host';
  const hasPartner = room.partner !== null;
  const mode: RoomMode =
    room.phase === 'lobby'
      ? 'lobby'
      : room.phase === 'load' || room.phase === 'count'
        ? 'loading'
        : room.phase === 'race'
          ? 'racing'
          : room.phase === 'spectate'
            ? 'spectate'
            : 'results';
  const link = room.partner?.link ?? null;
  return {
    mode,
    isHost,
    hasPartner,
    startLabel: hasPartner ? 'Start race' : 'Start solo in room',
    startEnabled: isHost && room.canStart && mode === 'lobby',
    readyLabel: room.meReady ? 'Ready' : 'Ready up',
    partnerLink: link,
    linkLabel: link === 'ok' ? 'Link good' : link === 'weak' ? 'Link weak' : link === 'lost' ? 'Link lost' : '',
    duelText: `${room.duel[0]} : ${room.duel[1]}`,
    waitingForReady: isHost && hasPartner && !room.canStart,
  };
}

/* ---------------- results ---------------- */

export interface ResultRowVM {
  place: number;
  placeLabel: string;
  name: string;
  carName: string;
  paintHex: string;
  paintHex2?: string;
  timeText: string;
  isLocal: boolean;
  isPartner: boolean;
  human: boolean;
  dnf: boolean;
}
export interface UnlockVM {
  kind: 'region' | 'track' | 'car' | 'paint';
  label: string;
}
export interface ResultsVM {
  placeLabel: string;
  place: number;
  stars: number;
  badge: boolean;
  tandem: boolean;
  coop: boolean;
  split: boolean;
  duel: null | { me: number; partner: number; verdict: 'win' | 'loss' | 'draw' };
  orbsText: string;
  rows: ResultRowVM[];
  unlocks: UnlockVM[];
  timeMs: number;
  bestLapMs: number;
}

export function resultsVM(
  outcome: RaceOutcome,
  unlocks: { regions: RegionId[]; tracks: TrackId[]; cars: CarId[]; paints: number[] } | null,
  content: ContentApi,
  formatTime: (ms: number) => string,
): ResultsVM {
  const rows = outcome.rows.slice().sort((a, b) => a.place - b.place);
  const toRow = (r: FinalRow): ResultRowVM => {
    const p = content.paints[r.paint] ?? content.paints[0];
    return {
      place: r.place,
      placeLabel: formatPlace(r.place),
      name: r.name,
      carName: content.getCar(r.carId).name,
      paintHex: p?.hex ?? '#ffb000',
      paintHex2: p?.hex2,
      timeText: r.timeMs < 0 ? 'DNF' : formatTime(r.timeMs),
      isLocal: r.isLocal,
      isPartner: r.isPartner,
      human: r.human,
      dnf: r.timeMs < 0,
    };
  };
  const list: UnlockVM[] = [];
  if (unlocks) {
    for (const id of unlocks.regions) list.push({ kind: 'region', label: content.getRegion(id).name });
    for (const id of unlocks.tracks) list.push({ kind: 'track', label: content.getTrack(id).name });
    for (const id of unlocks.cars) list.push({ kind: 'car', label: content.getCar(id).name });
    for (const p of unlocks.paints) list.push({ kind: 'paint', label: content.paints[p]?.name ?? `Paint ${p + 1}` });
  }
  const coop = outcome.mode !== 'solo';
  const duel = outcome.duel
    ? {
        me: outcome.duel.me,
        partner: outcome.duel.partner,
        verdict: (outcome.duel.me > outcome.duel.partner ? 'win' : outcome.duel.me < outcome.duel.partner ? 'loss' : 'draw') as 'win' | 'loss' | 'draw',
      }
    : null;
  const place = coop ? outcome.teamPlace : outcome.place;
  return {
    placeLabel: formatPlace(place),
    place,
    stars: Math.max(0, Math.min(3, outcome.stars)),
    badge: outcome.badge,
    tandem: outcome.tandem,
    coop,
    split: outcome.mode === 'coop-split',
    duel,
    orbsText: `${outcome.orbs} / ${outcome.orbsTotal}`,
    rows: rows.map(toRow),
    unlocks: list,
    timeMs: outcome.timeMs,
    bestLapMs: outcome.bestLapMs,
  };
}
