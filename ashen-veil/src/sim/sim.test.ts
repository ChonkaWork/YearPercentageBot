import { describe, expect, it } from 'vitest';
import { createRun } from '../engine/run';
import type { HeroId } from '../engine/types';
import { simulateRun, type SimResult } from './bot';

const RUNS_PER_HERO = Number(process.env.SIM_RUNS ?? 120);
const heroes: HeroId[] = ['knight', 'witch', 'gravebound'];

describe('automated full-run simulation', () => {
  for (const hero of heroes) {
    it(`completes ${RUNS_PER_HERO} ${hero} runs without errors or stuck states`, () => {
      const results: SimResult[] = [];
      for (let i = 0; i < RUNS_PER_HERO; i++) {
        const run = createRun(hero, `SIM-${hero}-${i}`, ['firstWin', 'wardenKill']);
        results.push(simulateRun(run));
      }
      const wins = results.filter((r) => r.victory).length;
      const avgFloor = results.reduce((s, r) => s + r.floor, 0) / results.length;
      const killers: Record<string, number> = {};
      for (const r of results) if (!r.victory && r.killedBy) killers[r.killedBy] = (killers[r.killedBy] ?? 0) + 1;
      const avgVials = results.reduce((a, r) => a + r.vialsUsed, 0) / results.length;
      const pastWarden = results.filter((r) => r.floor > 8).length;
      console.log(
        `[sim] ${hero}: ${wins}/${results.length} wins, past warden ${pastWarden}, avg floor ${avgFloor.toFixed(1)}, avg vials used ${avgVials.toFixed(2)}, killers ${JSON.stringify(killers)}`,
      );
      expect(results).toHaveLength(RUNS_PER_HERO);
      expect(avgVials).toBeGreaterThan(0);
    });
  }
});
