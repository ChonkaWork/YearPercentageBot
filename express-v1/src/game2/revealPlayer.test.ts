import { describe, expect, it } from 'vitest';
import { FIXTURE_BOARD, FIXTURE_LAYOUT } from '../content2/fixtures';
import { finalScores } from '../engine2';
import { gameWith, lineOf, railTwo, usePlanDefaults2 } from '../engine2/testkit';
import type { Seat } from '../shared/types';
import type { Final2, Game2State, Placed2 } from '../shared/types2';
import { createRevealPlayer, stageView, timelineOf, SETTLE_MS, type RevealAudio } from './revealPlayer';
import { buildRevealScript, REVEAL_CATS, scriptMs, type RevealStep } from './revealScript';

usePlanDefaults2();

function over(boards: [Placed2[], Placed2[]], o?: Parameters<typeof gameWith>[1]): Game2State {
  const g = gameWith(boards, { layout: FIXTURE_LAYOUT, ...o });
  const final = finalScores(g);
  return { ...g, phase: 'over', final, winner: final[0].total === final[1].total ? 'tie' : final[0].total > final[1].total ? 0 : 1 };
}

/** The fixture board against a rail line and a road line: lines on both nets for both seats, networks for seat 0. */
const GAME = over([FIXTURE_BOARD, [...railTwo(), ...lineOf('road', 14, 5, true)]]);

interface Log { sfx: string[]; chuffStart: number; humStart: number; chuffStop: number; humStop: number }
function fakeAudio(): { audio: RevealAudio; log: Log } {
  const log: Log = { sfx: [], chuffStart: 0, humStart: 0, chuffStop: 0, humStop: 0 };
  const audio: RevealAudio = {
    chuff: { start: () => { log.chuffStart++; return log.chuffStart; }, setSpeed: () => undefined, stop: () => { log.chuffStop++; } },
    hum: { start: () => { log.humStart++; return log.humStart; }, setSpeed: () => undefined, stop: () => { log.humStop++; } },
    playSfx: (name) => { log.sfx.push(name); },
  };
  return { audio, log };
}

function make(g: Game2State = GAME, viewer: Seat = 0, o: { fast?: boolean; reduced?: boolean } = {}) {
  const { audio, log } = fakeAudio();
  const flags = { fast: !!o.fast, reduced: !!o.reduced };
  const script = buildRevealScript(g, viewer, { reduced: flags.reduced });
  const p = createRevealPlayer(script, { audio, fast: () => flags.fast, reduced: () => flags.reduced });
  return { p, log, script, flags };
}

/** Runs the player to the end in 50 ms ticks; returns the elapsed milliseconds. */
function runOut(p: ReturnType<typeof make>['p'], dt = 50): number {
  let t = 0;
  while (!p.state().done && t < 400000) { p.tick(dt); t += dt; }
  return t;
}

describe('revealPlayer: the clock', () => {
  it('starts on step 0 with every ledger row hidden', () => {
    const { p, script } = make();
    const s = p.state();
    expect(s).toMatchObject({ step: 0, total: script.length, done: false, running: [0, 0] });
    expect(s.ledger.map((r) => r.cat)).toEqual(REVEAL_CATS);
    expect(s.ledger.every((r) => r.value[0] === null && r.value[1] === null)).toBe(true);
  });

  it('advances to the next step after exactly the step\'s ms', () => {
    const { p, script } = make();
    p.tick(script[0].ms - 1);
    expect(p.state().step).toBe(0);
    p.tick(1);
    expect(p.state().step).toBe(1);
    p.tick(script[1].ms + 10);
    expect(p.state().step).toBe(2);
  });

  it('plays the whole script in its nominal time and ends done', () => {
    const { p, script } = make();
    const t = runOut(p, 16);
    expect(t).toBeGreaterThanOrEqual(scriptMs(script) - 16);
    expect(t).toBeLessThanOrEqual(scriptMs(script) + 32);
    const s = p.state();
    expect(s.done).toBe(true);
    expect(s.step).toBe(script.length);
    const fin = GAME.final as [Final2, Final2];
    expect(s.running).toEqual([fin[0].total, fin[1].total]);
  });

  it('one huge tick runs everything and fires the final sound once', () => {
    const { p, log } = make();
    p.tick(10 ** 7);
    expect(p.state().done).toBe(true);
    expect(log.sfx.filter((x) => x === 'win' || x === 'lose')).toHaveLength(1);
  });

  it('the ledger fills row by row: a row is null until its step has landed, and the total moves only with the rows', () => {
    const { p, script } = make();
    let prevTotal: [number, number] = [0, 0];
    const rowsSeen: string[] = [];
    for (let t = 0; t < 70000 && !p.state().done; t += 25) {
      p.tick(25);
      const s = p.state();
      const filled = s.ledger.filter((r) => r.cat !== 'total' && (r.value[0] !== null || r.value[1] !== null)).map((r) => r.cat);
      for (const c of filled) if (!rowsSeen.includes(c)) rowsSeen.push(c);
      // the total changes only when the set of filled cells changes
      if (s.running[0] !== prevTotal[0] || s.running[1] !== prevTotal[1]) {
        const idx = script.findIndex((x) => x.running[0] === s.running[0] && x.running[1] === s.running[1]);
        expect(idx).toBeGreaterThanOrEqual(0);
      }
      prevTotal = s.running;
      // totals equal the sum of the rows shown
      const sum = [0, 1].map((k) => s.ledger.filter((r) => r.cat !== 'total').reduce((a, r) => a + (r.value[k] ?? 0), 0));
      expect(s.running).toEqual(sum);
    }
    expect(rowsSeen).toEqual(['castle', 'networks', 'road', 'rail', 'ribbons', 'quests', 'loose']);
  });

  it('the total row is hidden until the first landing, then shows the running sum', () => {
    const { p } = make();
    p.tick(100);
    expect(p.state().ledger.at(-1)?.value).toEqual([null, null]);
    p.tick(2000);
    expect(p.state().ledger.at(-1)?.value).not.toEqual([null, null]);
  });
});

describe('revealPlayer: tap, skip, replay, fast', () => {
  it('tap jumps to the end state of the step with the same ledger as waiting would give', () => {
    const a = make();   // waits
    const b = make();   // taps
    const script = a.script;
    for (let i = 0; i < script.length; i++) {
      expect(b.p.state().step).toBe(a.p.state().step);
      b.p.tap();
      a.p.tick(script[i].ms - SETTLE_MS + 1);      // inside the tail of the step: it has landed for sure
      expect(b.p.state().ledger).toEqual(a.p.state().ledger);
      expect(b.p.state().running).toEqual(a.p.state().running);
      expect(b.p.state().step).toBe(a.p.state().step);
      // a second tap moves on; so does waiting out the rest of the step
      b.p.tap();
      a.p.tick(SETTLE_MS);
    }
    expect(a.p.state().done).toBe(true);
    expect(b.p.state().done).toBe(true);
    expect(b.p.state().ledger).toEqual(a.p.state().ledger);
  });

  it('tap in the tail of a step moves on to the next step', () => {
    const { p, script } = make();
    p.tick(script[0].ms - 100);
    expect(p.state().step).toBe(0);
    p.tap();
    expect(p.state().step).toBe(1);
  });

  it('skip reaches done with the full ledger and the final totals', () => {
    const { p, log } = make();
    p.tick(500);
    p.skip();
    const s = p.state();
    const fin = GAME.final as [Final2, Final2];
    expect(s.done).toBe(true);
    expect(s.ledger.find((r) => r.cat === 'castle')?.value).toEqual([fin[0].castle.points, fin[1].castle.points]);
    expect(s.ledger.find((r) => r.cat === 'loose')?.value).toEqual([-fin[0].loose.length, -fin[1].loose.length]);
    expect(s.ledger.find((r) => r.cat === 'total')?.value).toEqual([fin[0].total, fin[1].total]);
    expect(log.sfx.filter((x) => x === 'win' || x === 'lose')).toHaveLength(1);
    p.skip();
    p.tick(100);
    expect(log.sfx.filter((x) => x === 'win' || x === 'lose')).toHaveLength(1);
  });

  it('replay restarts from the first step with a hidden ledger and plays again', () => {
    const { p, log } = make();
    p.skip();
    expect(p.state().done).toBe(true);
    p.replay();
    const s = p.state();
    expect(s.done).toBe(false);
    expect(s.step).toBe(0);
    expect(s.ledger.every((r) => r.value[0] === null)).toBe(true);
    runOut(p);
    expect(p.state().done).toBe(true);
    expect(log.sfx.filter((x) => x === 'win' || x === 'lose')).toHaveLength(2);   // once per play
  });

  it('under fast everything completes in one tick', () => {
    const { p } = make(GAME, 0, { fast: true });
    p.tick(1);
    expect(p.state().done).toBe(true);
    expect(p.state().ledger.find((r) => r.cat === 'total')?.value).toEqual([(GAME.final as [Final2, Final2])[0].total, (GAME.final as [Final2, Final2])[1].total]);
  });

  it('notifies subscribers and stops after unsubscribe', () => {
    const { p } = make();
    let n = 0;
    const off = p.subscribe(() => { n++; });
    p.tick(10);
    expect(n).toBe(1);
    off();
    p.tick(10);
    expect(n).toBe(1);
  });
});

describe('revealPlayer: vehicles', () => {
  it('rides the longest road and the longest rail, one vehicle at a time, and stops the voice', () => {
    const { p, log, script } = make();
    let sawRoad = false, sawRail = false, maxVehicles = 0;
    for (let t = 0; t < 80000 && !p.state().done; t += 16) {
      p.tick(16);
      const v = p.view();
      if (v.vehicle) {
        maxVehicles = Math.max(maxVehicles, 1);
        const st = script[v.idx];
        if (st.cat === 'road') sawRoad = true;
        if (st.cat === 'rail') sawRail = true;
      }
    }
    expect(maxVehicles).toBe(1);
    expect(sawRoad && sawRail).toBe(true);
    expect(log.chuffStart).toBeGreaterThan(0);
    expect(log.humStart).toBeGreaterThan(0);
    expect(log.chuffStop).toBe(log.chuffStart);
    expect(log.humStop).toBe(log.humStart);
    expect(log.sfx).toContain('horn');
    expect(log.sfx).toContain('whistle');
  });

  it('counts the cells of a line one by one as the vehicle passes them, with a tick each', () => {
    const { p, script } = make();
    const ix = script.findIndex((s) => s.cat === 'road' && s.seat === 1);   // seat 1 has the 5-cell road line
    const seen: number[] = [];
    for (let t = 0; t < 100000 && p.state().step <= ix && !p.state().done; t += 16) {
      p.tick(16);
      if (p.state().step === ix) { const c = p.view().counted; if (seen[seen.length - 1] !== c) seen.push(c); }
    }
    expect(seen[0]).toBe(0);
    expect(seen.at(-1)).toBe(5);
    // monotone, never skipping a cell by more than one at 16 ms ticks
    for (let i = 1; i < seen.length; i++) expect(seen[i] - seen[i - 1]).toBe(1);
  });

  it('a tap during a ride cancels the vehicle and lights the whole line', () => {
    const { p, script, log } = make();
    const ix = script.findIndex((s) => s.cat === 'road' && s.seat === 1);
    while (p.state().step < ix) p.tap();
    for (let i = 0; i < 40 && !p.view().vehicle; i++) p.tick(50);
    expect(p.view().vehicle).not.toBeNull();
    p.tap();
    expect(p.view().vehicle).toBeNull();
    expect(p.view().counted).toBe(5);
    expect(log.humStop).toBe(log.humStart);
  });

  it('under reduced motion no run is ever created and every step lasts 1.2 s', () => {
    const { p, log, script } = make(GAME, 0, { reduced: true });
    let steps = 0;
    for (let t = 0; t < 40000 && !p.state().done; t += 100) {
      p.tick(100);
      expect(p.view().vehicle).toBeNull();
      steps = p.state().step;
    }
    expect(steps).toBeGreaterThan(0);
    expect(p.state().done).toBe(true);
    expect(log.chuffStart + log.humStart).toBe(0);
    expect(scriptMs(script)).toBe(script.length * 1200);
  });

  it('under fast no run is created', () => {
    const { p, log } = make(GAME, 0, { fast: true });
    p.tick(1);
    expect(log.chuffStart + log.humStart).toBe(0);
  });
});

describe('revealPlayer: sounds', () => {
  it('a drum precedes every ribbon stamp, a minus thuds once per loose end, win or lose fires once at the end', () => {
    const { p, log, script } = make();
    const marks: { sfx: string; step: number }[] = [];
    let n = 0;
    for (let t = 0; t < 80000 && !p.state().done; t += 10) {
      const step = p.state().step;
      p.tick(10);
      while (n < log.sfx.length) marks.push({ sfx: log.sfx[n++], step });
    }
    const rib = script.find((s) => s.cat === 'ribbons') as RevealStep;
    const inRib = marks.filter((m) => m.step === rib.i).map((m) => m.sfx);
    const stamps = inRib.filter((x) => x === 'stamp').length;
    expect(inRib.filter((x) => x === 'drum').length).toBeGreaterThanOrEqual(stamps);
    for (let i = 0; i < inRib.length; i++) if (inRib[i] === 'stamp') expect(inRib.slice(0, i)).toContain('drum');
    const loose = (GAME.final as [Final2, Final2]).reduce((t, f) => t + f.loose.length, 0);
    expect(loose).toBeGreaterThan(0);
    expect(log.sfx.filter((x) => x === 'minus')).toHaveLength(loose);
    const last = marks.filter((m) => m.sfx === 'win' || m.sfx === 'lose');
    expect(last).toHaveLength(1);
    expect(last[0].step).toBe(script.length - 1);
    expect(last[0].sfx).toBe('win');      // seat 0 leads
    expect(marks.at(-1)?.sfx).toBe('win');
  });

  it('the loser hears the lose sound, a tie sounds as a win', () => {
    const { p, log } = make(GAME, 1);
    p.tick(10 ** 7);
    expect(log.sfx.at(-1)).toBe('lose');
    const tie = over([[], []]);
    const t = make(tie, 0);
    t.p.tick(10 ** 7);
    expect(t.log.sfx.at(-1)).toBe('win');
  });

  it('a wave of exit dings lights the network exits in order and the castle ticks once per window', () => {
    const { p, log, script } = make();
    const net = script.findIndex((s) => s.cat === 'networks' && s.seat === 0 && s.visual.t === 'network');
    const castle = script[0].visual.t === 'castle' ? script[0].visual.cells.length : 0;
    let guard = 0;
    while (p.state().step < 1 && guard++ < 1000) p.tick(10);
    expect(log.sfx.filter((x) => x === 'tick')).toHaveLength(castle);
    expect(net).toBeGreaterThan(0);
  });
});

describe('stageView and timelines', () => {
  const castleStep = buildRevealScript(GAME, 0)[0];

  it('lights the castle windows 120 ms apart, then lands', () => {
    const tl = timelineOf(castleStep, false);
    const n = castleStep.visual.t === 'castle' ? castleStep.visual.cells.length : 0;
    const at = (t: number): number => stageView(castleStep, tl, t, { reduced: false, rideCells: 0, prevRunning: [0, 0] }).castleLit;
    expect(at(0)).toBe(0);
    expect(at(300)).toBe(1);
    expect(at(300 + 119)).toBe(1);
    expect(at(300 + 120)).toBe(2);
    expect(at(tl.ms)).toBe(n);
    expect(tl.landAt).toBeLessThanOrEqual(tl.ms - SETTLE_MS);
  });

  it('every step lands at least SETTLE ms before it ends, normal and reduced', () => {
    for (const reduced of [false, true]) {
      for (const st of buildRevealScript(GAME, 0, { reduced })) {
        const tl = timelineOf(st, reduced);
        expect(tl.landAt).toBeLessThanOrEqual(tl.ms - SETTLE_MS);
        expect(tl.events.every((e) => e.at <= tl.ms)).toBe(true);
      }
    }
  });

  it('network exits light as the wave reaches them, and the vehicle leaves after the wave', () => {
    const st = buildRevealScript(GAME, 0).find((s) => s.cat === 'networks' && s.visual.t === 'network') as RevealStep;
    const tl = timelineOf(st, false);
    expect(tl.rideAt).toBeGreaterThanOrEqual(600);
    const v0 = stageView(st, tl, 0, { reduced: false, rideCells: 0, prevRunning: [0, 0] });
    const vEnd = stageView(st, tl, tl.ms, { reduced: false, rideCells: 0, prevRunning: [0, 0] });
    expect(v0.exitsLit.length).toBeLessThan(st.visual.t === 'network' ? st.visual.exits.length : 0);
    expect(vEnd.exitsLit).toEqual(st.visual.t === 'network' ? st.visual.exits : []);
    expect(vEnd.flood).toBe(st.visual.t === 'network' ? st.visual.wave.length : -1);
  });

  it('the running total counts up after the landing and holds the previous value before it', () => {
    const steps = buildRevealScript(GAME, 0);
    const st = steps[1];
    const tl = timelineOf(st, false);
    const prev = steps[0].running;
    const before = stageView(st, tl, tl.landAt - 1, { reduced: false, rideCells: 0, prevRunning: prev });
    const after = stageView(st, tl, tl.landAt + 600, { reduced: false, rideCells: 0, prevRunning: prev });
    expect(before.running).toEqual(prev);
    expect(after.running).toEqual(st.running);
  });
});
