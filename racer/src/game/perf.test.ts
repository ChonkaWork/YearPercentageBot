// Perf smoke: 3 laps of the longest track, stepRace + draw against the fake 2D context. Nothing may grow.
import { describe, expect, it } from 'vitest';
import { botInput } from '../ai';
import { TRACKS } from '../content';
import { stepRace } from '../engine';
import { createRendererWith } from '../render/renderer';
import { createFakeCanvas, createFakeContext, fakeCanvasFactory } from '../render/testing';
import { FIELD_SIZE } from '../shared/constants';
import type { InputFrame } from '../shared/types';
import { buildSoloRace } from './raceController';

function longestTrack() {
  let best = TRACKS[0];
  let len = 0;
  for (const t of TRACKS) {
    const l = t.sections.reduce((a, s) => a + s.len, 0);
    if (l > len) {
      len = l;
      best = t;
    }
  }
  return best;
}

describe('perf smoke', () => {
  it('20 000 x (stepRace + draw): pools, arrays and events stay bounded; heap flat when gc is exposed', () => {
    const def = longestTrack();
    const race = buildSoloRace(def.id, { laps: 3, seed: 1234 });
    const ctx = createFakeContext();
    const r = createRendererWith(createFakeCanvas(960, 540, ctx), { makeCanvas: fakeCanvasFactory() });
    r.setQuality('medium');
    r.setScene(race);
    const input: InputFrame = { steer: 0, throttle: 1, brake: 0, boost: false };
    const slot = race.cfg.localSlot;
    const before = { cars: race.cars.length, orbs: race.orbs.length, order: race.order.length, taken: race.orbTaken.length };
    const dbg0 = JSON.stringify({ p: r.debug().pools, s: r.debug().scratch });
    const atlas0 = r.debug().atlasBuilds;
    const canv0 = r.debug().canvasesCreated;
    const gc = (globalThis as { gc?: () => void }).gc;
    let heapA = 0;
    let maxEvents = 0;
    let now = 0;
    for (let i = 0; i < 20_000; i++) {
      botInput(race, slot, 0.9, input);
      stepRace(race, input);
      let n = 0;
      race.events.drain(() => void n++);
      if (n > maxEvents) maxEvents = n;
      now += 1000 / 60;
      r.draw(race, (i % 7) / 7, now, false);
      if (i === 2000 && gc) {
        gc();
        heapA = process.memoryUsage().heapUsed;
      }
    }
    expect(race.cars.length).toBe(before.cars);
    expect(race.cars.length).toBe(FIELD_SIZE);
    expect(race.orbs.length).toBe(before.orbs);
    expect(race.order.length).toBe(before.order);
    expect(race.orbTaken.length).toBe(before.taken);
    expect(maxEvents).toBeLessThanOrEqual(32);
    expect(JSON.stringify({ p: r.debug().pools, s: r.debug().scratch })).toBe(dbg0);
    expect(r.debug().atlasBuilds).toBe(atlas0);
    expect(r.debug().canvasesCreated).toBe(canv0);
    if (gc && heapA > 0) {
      gc();
      expect(process.memoryUsage().heapUsed - heapA).toBeLessThan(5 * 1024 * 1024);
    }
  });
});
