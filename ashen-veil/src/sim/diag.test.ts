import { it } from 'vitest';
import { createRun } from '../engine/run';
import { botPlayTurn, botFinishEnemyPhase } from './bot';
import { createCombat } from '../engine/combat/api';
import type { HeroId } from '../engine/types';

// Diagnostic: fight each boss/elite with a starter deck at full HP and report turns/HP left.
it.skip('diag', () => {
  const encounters = ['paladin', 'matron', 'colossus', 'murk_mother', 'behemoth', 'revenant', 'sovereign', 'sentinel', 'shambler', 'horror', 'inquisitor'];
  for (const hero of ['knight', 'witch', 'gravebound'] as HeroId[]) {
    const run = createRun(hero, 'DIAG', ['firstWin', 'wardenKill']);
    const line: string[] = [];
    for (const enc of encounters) {
      let wins = 0; let turns = 0; let hpLeft = 0; let dmgPerTurn = 0;
      const N = 30;
      for (let i = 0; i < N; i++) {
        let c = createCombat({ seed: 1000 + i, heroId: hero, hp: run.maxHp, maxHp: run.maxHp, deck: run.deck, relics: run.relics, relicFlags: {}, encounterId: enc, kind: 'elite', backdrop: 'marches' });
        let g = 0;
        while (c.phase !== 'victory' && c.phase !== 'defeat' && g++ < 60) { c = botPlayTurn(c); c = botFinishEnemyPhase(c); }
        if (c.phase === 'victory') { wins++; hpLeft += c.player.hp; }
        turns += c.turn; dmgPerTurn += c.counters.damageDealt / c.turn;
      }
      line.push(`${enc}: win ${wins}/${N} turns ${(turns/N).toFixed(1)} hpLeft ${(wins? hpLeft/wins:0).toFixed(0)} dpt ${(dmgPerTurn/N).toFixed(1)}`);
    }
    console.log(`[diag] ${hero}\n  ${line.join('\n  ')}`);
  }
});
