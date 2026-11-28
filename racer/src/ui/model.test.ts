import { describe, expect, it } from 'vitest';
import { TRACK_IDS } from '../shared/constants';
import type { FinalRow, RaceOutcome } from '../shared/types';
import type { SessionView } from './../net/session';
import { allResults, fakeContent, FAKE_CARS, midResults } from './dev/fakeContent';
import { formatTime } from './format';
import {
  ALL_TRACKS_MASK,
  carStatBars,
  carVMs,
  coopMask,
  coopPickerVM,
  codeCells,
  connectionLabel,
  defaultTrack,
  isCodeComplete,
  nextTrackId,
  normalizeCode,
  normalizeStat,
  openGameVMs,
  paintVMs,
  regionVMs,
  resultsVM,
  roomVM,
  trackLengthKm,
  trackVMs,
  type RoomView,
} from './model';

describe('campaign view-models (6 regions, 18 tracks)', () => {
  it('has the real data sizes', () => {
    expect(fakeContent.regions).toHaveLength(6);
    expect(fakeContent.tracks).toHaveLength(18);
    expect(fakeContent.tracks.every((t) => t.blurb.length <= 60)).toBe(true);
  });
  it('fresh profile: only the first region and track are open', () => {
    const regions = regionVMs(fakeContent, {});
    expect(regions.map((r) => r.unlocked)).toEqual([true, false, false, false, false, false]);
    expect(regions[1].starsNeeded).toBe(4);
    const tracks = trackVMs(fakeContent, {}, 'saltglass');
    expect(tracks.map((t) => t.unlocked)).toEqual([true, false, false]);
  });
  it('mid profile: stars sum and unlock thresholds', () => {
    const results = midResults();
    const regions = regionVMs(fakeContent, results);
    expect(regions[0].starsEarned).toBe(8);
    expect(regions[0].starsMax).toBe(9);
    expect(regions[2].unlocked).toBe(true);
    expect(regions[3].unlocked).toBe(false);
    expect(regions[3].starsNeeded).toBe(17 - 12);
  });
  it('room mask unlocks the union of both players', () => {
    const a = fakeContent.unlockedTrackMask({});
    const b = fakeContent.unlockedTrackMask(midResults());
    const t = trackVMs(fakeContent, {}, 'ochre', { a, b });
    expect(t[0].unlocked).toBe(true);
    const none = trackVMs(fakeContent, {}, 'afterglow', { a, b });
    expect(none.every((x) => !x.unlocked)).toBe(true);
  });
  it('default track is the first open track without a star', () => {
    expect(defaultTrack(fakeContent, {})).toBe('saltglass-1');
    expect(defaultTrack(fakeContent, midResults())).toBe('pinewake-3');
    expect(defaultTrack(fakeContent, allResults())).toBe('afterglow-3');
    expect(defaultTrack(fakeContent, {}, 'ochre-2')).toBe('ochre-2');
  });
  it('next track follows campaign order', () => {
    expect(nextTrackId(fakeContent, 'saltglass-3')).toBe('pinewake-1');
    expect(nextTrackId(fakeContent, TRACK_IDS[17])).toBeNull();
  });
  it('lap length is plausible', () => {
    for (const t of fakeContent.tracks) {
      const km = trackLengthKm(t);
      expect(km).toBeGreaterThan(1.5);
      expect(km).toBeLessThan(5);
    }
  });
});

describe('garage view-models', () => {
  it('normalises stats into a visible bounded range', () => {
    expect(normalizeStat(5, 5, 10)).toBeCloseTo(0.12);
    expect(normalizeStat(10, 5, 10)).toBe(1);
    expect(normalizeStat(7.5, 5, 10)).toBeGreaterThan(0.12);
    expect(normalizeStat(99, 5, 10)).toBe(1);
    expect(normalizeStat(1, 1, 1)).toBe(1);
  });
  it('bars: fastest car tops speed, slowest sits at the floor', () => {
    const skylance = carStatBars(FAKE_CARS[9], FAKE_CARS);
    const daydream = carStatBars(FAKE_CARS[2], FAKE_CARS);
    expect(skylance[0].value).toBe(1);
    expect(skylance[0].text).toBe('295 km/h');
    expect(skylance[1].value).toBe(1); // accel 16.5 is the top of the range
    expect(skylance[2].value).toBe(1); // grip 1.3
    expect(skylance[3].value).toBeCloseTo(0.12); // boost 0.12 is the bottom
    expect(daydream[0].value).toBeCloseTo(0.12); // 63 is now the slowest
    expect(daydream[3].value).toBe(1); // boost 0.32
    for (const car of FAKE_CARS) for (const b of carStatBars(car, FAKE_CARS)) {
      expect(b.value).toBeGreaterThanOrEqual(0.12);
      expect(b.value).toBeLessThanOrEqual(1);
    }
  });
  it('car and paint locks follow the star and badge totals', () => {
    const cars = carVMs(fakeContent, midResults());
    // 12 stars: ember, tidewing and sundowner (10) are open; daydream needs co-op finishes, the rest need more stars
    expect(cars.map((c) => c.unlocked)).toEqual([true, true, false, true, false, false, false, false, false, false]);
    expect(cars[4].starsNeeded).toBe(2);
    expect(cars[2].lockHint).toBe('Finish 2 tracks together');
    expect(cars[2].lockLabel).toBe('2 tracks together');
    expect(cars[4].lockLabel).toBe('14\u2605');
    expect(cars[4].lockHint).toBe('2 more \u2605');
    expect(cars[3].lockLabel).toBe('');
    const paints = paintVMs(fakeContent, midResults());
    expect(paints.slice(0, 4).every((p) => p.unlocked)).toBe(true);
    expect(paints[4].unlocked).toBe(false);
    expect(paints[4].badgesRequired).toBe(3);
    expect(paints[9].badgesRequired).toBe(18);
    expect(paintVMs(fakeContent, allResults()).every((p) => p.unlocked)).toBe(true);
  });
});

describe('code input', () => {
  it('normalises case, spaces and bad characters', () => {
    expect(normalizeCode('K7mq')).toBe('k7mq');
    expect(normalizeCode(' k 7 m q ')).toBe('k7mq');
    expect(normalizeCode('k7mq99')).toBe('k7mq');
    expect(normalizeCode('i1l0o')).toBe('');
    expect(normalizeCode('‮k7m')).toBe('k7m');
  });
  it('completeness and display cells', () => {
    expect(isCodeComplete('k7m')).toBe(false);
    expect(isCodeComplete('K7MQ')).toBe(true);
    expect(codeCells('k7')).toEqual(['K', '7', '', '']);
  });
});

const baseView = (over: Partial<SessionView>): SessionView => ({
  status: 'idle',
  transport: 'lan',
  connected: true,
  openGames: [],
  error: null,
  room: null,
  ...over,
});

describe('multiplayer view-models', () => {
  it('connection label', () => {
    expect(connectionLabel(baseView({ status: 'unavailable', transport: 'none' }), false).tone).toBe('off');
    expect(connectionLabel(baseView({}), false)).toEqual({ text: 'Connected via home hub', tone: 'ok' });
    expect(connectionLabel(baseView({ connected: false }), false).tone).toBe('warn');
    expect(connectionLabel(baseView({}), true).tone).toBe('warn');
  });
  it('open games map track index and paint', () => {
    const v = baseView({ openGames: [{ code: 'k7mq', nick: 'Ana', paint: 9, trackIndex: 4 }] });
    const [g] = openGameVMs(v, fakeContent);
    expect(g.trackName).toBe('Timberline Switchbacks');
    expect(g.paintHex2).toBe('#7a5cff');
    const bad = openGameVMs(baseView({ openGames: [{ code: 'aaaa', nick: 'x', paint: 99, trackIndex: 99 }] }), fakeContent);
    expect(bad[0].trackName).toBe('Any track');
  });
  const room = (over: Partial<RoomView>): RoomView => ({
    code: 'k7mq',
    role: 'host',
    phase: 'lobby',
    raceId: 0,
    trackIndex: 0,
    meReady: false,
    canStart: false,
    partner: null,
    duel: [7, 5],
    notice: null,
    ...over,
  });
  it('room vm: host start label and enablement', () => {
    expect(roomVM(room({ canStart: true })).startLabel).toBe('Start solo in room');
    expect(roomVM(room({ canStart: true })).startEnabled).toBe(true);
    const p = { nick: 'Ana', paint: 1, carIndex: 0, ready: false, progMask: 1, suggest: -1, link: 'ok' as const };
    const vm = roomVM(room({ partner: p, canStart: false }));
    expect(vm.startLabel).toBe('Start race');
    expect(vm.startEnabled).toBe(false);
    expect(vm.waitingForReady).toBe(true);
    expect(vm.duelText).toBe('7 : 5');
  });
  it('room vm: guest cannot start; phases map to modes', () => {
    expect(roomVM(room({ role: 'guest', canStart: true })).startEnabled).toBe(false);
    expect(roomVM(room({ phase: 'count' })).mode).toBe('loading');
    expect(roomVM(room({ phase: 'spectate' })).mode).toBe('spectate');
    expect(roomVM(room({ phase: 'race' })).mode).toBe('racing');
  });
});

describe('results view-model', () => {
  const row = (slot: number, place: number, over: Partial<FinalRow> = {}): FinalRow => ({
    slot, name: `CAR${slot}`, carId: 'ember', paint: 0, human: false, isLocal: false, isPartner: false, place, timeMs: 100_000 + place * 900, ...over,
  });
  const outcome = (over: Partial<RaceOutcome> = {}): RaceOutcome => ({
    trackId: 'saltglass-1',
    mode: 'solo',
    rows: [row(3, 2), row(0, 1), row(7, 3, { isLocal: true, human: true, name: 'ANA' }), row(5, 8, { timeMs: -1 })],
    place: 3, teamPlace: 2, stars: 2, badge: true, tandem: false, timeMs: 102_700, bestLapMs: 33_100, orbs: 30, orbsTotal: 45, duel: null,
    ...over,
  });
  it('sorts rows, marks DNF and uses own place in solo', () => {
    const vm = resultsVM(outcome(), null, fakeContent, formatTime);
    expect(vm.rows.map((r) => r.place)).toEqual([1, 2, 3, 8]);
    expect(vm.rows[3].timeText).toBe('DNF');
    expect(vm.rows[2].isLocal).toBe(true);
    expect(vm.placeLabel).toBe('3rd');
    expect(vm.orbsText).toBe('30 / 45');
  });
  it('co-op uses team place and computes the duel verdict', () => {
    const vm = resultsVM(outcome({ mode: 'coop', tandem: true, duel: { me: 3, partner: 1 } }), null, fakeContent, formatTime);
    expect(vm.placeLabel).toBe('2nd');
    expect(vm.duel?.verdict).toBe('win');
    expect(vm.tandem).toBe(true);
    expect(vm.split).toBe(false);
    expect(resultsVM(outcome({ mode: 'coop-split' }), null, fakeContent, formatTime).split).toBe(true);
    expect(resultsVM(outcome({ mode: 'coop', duel: { me: 0, partner: 4 } }), null, fakeContent, formatTime).duel?.verdict).toBe('loss');
  });
  it('lists unlocks with names and clamps stars', () => {
    const vm = resultsVM(
      outcome({ stars: 9 }),
      { regions: ['pinewake'], tracks: ['saltglass-2'], cars: ['tidewing'], paints: [4] },
      fakeContent,
      formatTime,
    );
    expect(vm.unlocks.map((u) => u.label)).toEqual(['Pinewake Highlands', 'Lighthouse Loop', 'Tidewing', 'Violet Hour']);
    expect(vm.stars).toBe(3);
  });
});

describe('co-op unlocks everything', () => {
  it('all 18 tracks in all 6 regions are selectable on a fresh profile', () => {
    expect(ALL_TRACKS_MASK).toBe((1 << 18) - 1);
    const m = coopMask();
    let open = 0;
    for (const r of fakeContent.regions) {
      const t = trackVMs(fakeContent, {}, r.id, m);
      expect(t.every((x) => x.unlocked), r.id).toBe(true);
      open += t.length;
    }
    expect(open).toBe(18);
    for (const id of TRACK_IDS) expect(fakeContent.trackFromMask(m.a, m.b, id)).toBe(true);
  });
  it('solo rules are unchanged by it', () => {
    const t = trackVMs(fakeContent, {}, 'afterglow');
    expect(t.every((x) => !x.unlocked)).toBe(true);
    expect(carVMs(fakeContent, {}).filter((c) => c.unlocked).length).toBeLessThan(FAKE_CARS.length);
  });
  it('car picker offers every car and paint with the current choice marked', () => {
    const vm = coopPickerVM(fakeContent, { carId: 'skylance', paint: 7 });
    expect(vm.cars.map((c) => c.id)).toEqual(FAKE_CARS.map((c) => c.id));
    expect(vm.cars).toHaveLength(10);
    expect(vm.paints).toHaveLength(10);
    expect(vm.cars.filter((c) => c.selected).map((c) => c.id)).toEqual(['skylance']);
    expect(vm.paints.filter((p) => p.selected).map((p) => p.index)).toEqual([7]);
    // locked in the solo garage, available here
    expect(carVMs(fakeContent, {}).find((c) => c.id === 'skylance')!.unlocked).toBe(false);
  });
});
