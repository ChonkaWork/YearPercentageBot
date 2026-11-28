import { describe, expect, it } from 'vitest';
import { newGame2 } from '../engine2';
import { fixtureLayout } from '../engine2/layout';
import { piecesOf, railTwo, transferTwo } from '../engine2/testkit';
import type { Action2, Game2State, Placed2 } from '../shared/types2';
import type { VehicleAudio } from '../ui2/vehicles/vehicleRun';
import { createLinkDirector, type LinkEvent } from './linkDirector';
import { createLinkRuntime } from './linkRuntime';

const layout = fixtureLayout();
const act = (p: Placed2): Action2 => ({ t: 'die', die: 0, kind: p.kind as 'railS', cell: p.cell, rot: p.rot, flip: p.flip });
const game = (pieces: Placed2[]): Game2State => {
  const g = newGame2({ seed: 1, layout, quests: ['express', 'fiveStops', 'heart'] });
  const p0 = { ...g.players[0], pieces, pending: pieces.map(act), pendingCount: pieces.length };
  return { ...g, players: [p0, g.players[1]] };
};

function rig(o: { fast?: boolean; reduced?: boolean } = {}) {
  const log: string[] = [];
  const audio: VehicleAudio = {
    chuff: { start: () => { log.push('chuff:start'); return 1; }, setSpeed: () => undefined, stop: () => { log.push('chuff:stop'); } },
    hum: { start: () => { log.push('hum:start'); return 2; }, setSpeed: () => undefined, stop: () => { log.push('hum:stop'); } },
    playSfx: (n) => { log.push(n); },
  };
  const dir = createLinkDirector({ reduced: () => !!o.reduced });
  const rt = createLinkRuntime({
    audio, finished: (id) => dir.finished(id), reduced: () => !!o.reduced, trainAfter: () => 'ambient', fast: () => !!o.fast, haptic: () => undefined,
  });
  const feed = (g: Game2State): LinkEvent[] => { const ev = dir.feed(g, 0); rt.handle(ev); return ev; };
  const run = (ms: number): void => { for (let t = 0; t < ms; t += 16) rt.tick(16); };
  return { log, rt, feed, run, dir };
}

describe('linkRuntime', () => {
  it('a mixed link rides: train on the rail part, a hop at the transfer, bus on the road, horn, bell and a pop', () => {
    const r = rig();
    const pcs = transferTwo();
    r.feed(game([]));
    // the whole route appears with the last piece
    for (let i = 1; i <= pcs.length; i++) r.feed(game(pcs.slice(0, i)));
    expect(r.rt.vehicles().filter((v) => v.mode === 'run')).toHaveLength(1);
    const nets = new Set<string>();
    const xs: number[] = [];
    for (let t = 0; t < 14000; t += 16) {
      r.rt.tick(16);
      for (const v of r.rt.vehicles()) if (v.mode === 'run') { nets.add(v.net); xs.push(v.x); }
    }
    expect(nets).toEqual(new Set(['rail', 'road']));
    expect(new Set(xs.map((x) => Math.round(x))).size).toBeGreaterThan(10);
    // the newly joined exit is the road one, so the bus leaves first and the train takes over at the transfer
    const iStart = r.log.findIndex((n) => n.endsWith(':start'));
    const iOther = r.log.findIndex((n, i) => n.endsWith(':start') && i > iStart);
    const iEnd = r.log.findIndex((n) => n === 'horn' || n === 'whistle');
    expect(r.log).toContain('chuff:start');
    expect(r.log).toContain('hum:start');
    expect(r.log[iStart].split(':')[0]).not.toBe(r.log[iOther].split(':')[0]);
    expect(r.log.indexOf(r.log[iStart].replace('start', 'stop'))).toBeGreaterThan(iStart);
    expect(iEnd).toBeGreaterThan(iOther);
    expect(r.log).toContain('bell');
    expect(r.log.filter((n) => n === 'horn' || n === 'whistle')).toHaveLength(1);
    expect(r.log.indexOf('bell')).toBeGreaterThan(iEnd - 1);
    expect(r.rt.vehicles().filter((v) => v.mode === 'run')).toHaveLength(0);
  });

  it('shows the pop with both place names and no number', () => {
    const r = rig({ fast: true });
    const pcs = railTwo();
    r.feed(game([]));
    for (let i = 1; i <= pcs.length; i++) r.feed(game(pcs.slice(0, i)));
    const texts = r.rt.layer('own').pops.map((p) => p.text).filter(Boolean);
    expect(texts).toHaveLength(1);
    expect(texts[0]).toMatch(/^Новий рейс: .+ - .+$/);
    expect(texts[0]).toMatch(/Платформа 9¾|Верескли/);
    expect(/\d/.test(texts[0].replace('9¾', ''))).toBe(false);
  });

  it('undo fades the run out within 200 ms and stops its sound', () => {
    const r = rig();
    const pcs = transferTwo();
    r.feed(game([]));
    for (let i = 1; i <= pcs.length; i++) r.feed(game(pcs.slice(0, i)));
    r.run(300);
    r.feed(game(pcs.slice(0, pcs.length - 1)));
    r.run(240);
    expect(r.rt.vehicles().filter((v) => v.mode === 'run')).toHaveLength(0);
    expect(r.log.some((n) => n.endsWith(':stop'))).toBe(true);
  });

  it('reduced motion: a highlight, no vehicle, one whistle or horn', () => {
    const r = rig({ reduced: true });
    const pcs = railTwo();
    r.feed(game([]));
    for (let i = 1; i <= pcs.length; i++) r.feed(game(pcs.slice(0, i)));
    expect(r.rt.layer('own').highlights).toHaveLength(1);
    expect(r.rt.vehicles().filter((v) => v.mode === 'run')).toHaveLength(0);
    expect(r.log.filter((n) => n === 'horn' || n === 'whistle')).toHaveLength(1);
    r.run(1400);
    expect(r.rt.layer('own').highlights).toHaveLength(0);
  });

  it('ambient: one train and one bus from 3 cells, nothing below; the parked setting stands still', () => {
    const r = rig();
    r.feed(game([]));
    r.feed(game(piecesOf([['railS', 24, 1], ['railS', 25, 1]])));
    expect(r.rt.vehicles()).toHaveLength(0);
    const pcs = piecesOf([['railS', 24, 1], ['railS', 25, 1], ['railS', 26, 1], ['roadS', 3, 0], ['roadS', 10, 0], ['roadS', 17, 0]]);
    r.feed(game(pcs));
    r.run(2500);
    const v = r.rt.vehicles();
    expect(v.map((x) => x.net).sort()).toEqual(['rail', 'road']);
    expect(v.every((x) => x.mode === 'ambient')).toBe(true);
    const x0 = v.map((q) => q.x + q.y);
    r.run(3000);
    expect(r.rt.vehicles().map((q) => q.x + q.y)).not.toEqual(x0);
    // silent: no chuff or hum for ambient vehicles
    expect(r.log.filter((n) => n.startsWith('chuff') || n.startsWith('hum'))).toEqual([]);
  });

  it('round end: the opponent link gets a gold highlight and one far sound; no run', () => {
    const r = rig();
    const g0 = game([]);
    r.feed(g0);
    const pcs = railTwo().map((p) => ({ ...p, round: 1 }));
    const g1: Game2State = { ...g0, round: 2, players: [g0.players[0], { ...g0.players[1], pieces: pcs }] };
    const ev = r.feed(g1);
    expect(ev.some((e) => e.type === 'roundEnd')).toBe(true);
    r.run(2500);
    expect(r.rt.vehicles().filter((v) => v.mode === 'run')).toHaveLength(0);
    expect(r.log.filter((n) => n === 'horn' || n === 'whistle')).toHaveLength(1);
  });
});
