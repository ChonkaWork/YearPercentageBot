import { it } from 'vitest';
import { createRun } from '../engine/run';
import type { HeroId } from '../engine/types';
import { simulateRun, type FightRecord } from './bot';

// Per-encounter statistics across many simulated runs (diagnostic; run with SIM_FIGHTS=1).
it.skipIf(!process.env.SIM_FIGHTS)('fight statistics', () => {
  for (const hero of ['knight', 'witch', 'gravebound'] as HeroId[]) {
    const fights: FightRecord[] = [];
    for (let i = 0; i < 60; i++) simulateRun(createRun(hero, `F-${hero}-${i}`, ['firstWin', 'wardenKill']), 4000, fights);
    const by = new Map<string, FightRecord[]>();
    for (const f of fights) by.set(f.encounter, [...(by.get(f.encounter) ?? []), f]);
    const rows = [...by.entries()]
      .map(([enc, fs]) => {
        const wins = fs.filter((f) => f.victory).length;
        const loss = fs.reduce((s, f) => s + (f.hpBefore - f.hpAfter), 0) / fs.length;
        const turns = fs.reduce((s, f) => s + f.turns, 0) / fs.length;
        const hpIn = fs.reduce((s, f) => s + f.hpBefore, 0) / fs.length;
        return `${enc.padEnd(18)} n=${String(fs.length).padStart(3)} win=${((wins / fs.length) * 100).toFixed(0).padStart(3)}% hpIn=${hpIn.toFixed(0).padStart(3)} hpLost=${loss.toFixed(1).padStart(5)} turns=${turns.toFixed(1)}`;
      })
      .sort();
    console.log(`[fights] ${hero}\n  ${rows.join('\n  ')}`);
  }
});
