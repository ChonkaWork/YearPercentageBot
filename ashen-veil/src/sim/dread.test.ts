import { describe, expect, it } from 'vitest';
import { createRun } from '../engine/run';
import type { HeroId } from '../engine/types';
import { simulateRun, type SimResult } from './bot';

const RUNS_PER_HERO = Number(process.env.SIM_RUNS ?? 10);
const heroes: HeroId[] = ['knight', 'witch', 'gravebound'];

describe('dread 5 simulation', () => {
  for (const hero of heroes) {
    it(`completes ${RUNS_PER_HERO} ${hero} runs at Dread 5 without errors`, () => {
      const results: SimResult[] = [];
      for (let i = 0; i < RUNS_PER_HERO; i++) {
        const run = createRun(hero, `DREAD-${hero}-${i}`, ['firstWin', 'wardenKill'], { dread: 5 });
        results.push(simulateRun(run));
      }
      const wins = results.filter((r) => r.victory).length;
      const avgFloor = results.reduce((s, r) => s + r.floor, 0) / results.length;
      console.log(`[sim dread5] ${hero}: ${wins}/${results.length} wins, avg floor ${avgFloor.toFixed(1)}`);
      expect(results).toHaveLength(RUNS_PER_HERO);
    });
  }
});
