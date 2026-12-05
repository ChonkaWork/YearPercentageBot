// Builds two night saves (a game in round 4 and a sealed game) with a hand-made board for the screenshots of the expansions.
// Usage: npx tsx scripts/shots-save.ts <out-dir>. Not part of the game; the saves are loaded into localStorage by the screenshot script.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodeGame2, rollRound2 } from '../src/engine2/index.ts';
import { gameWith, piecesOf, railTwo } from '../src/engine2/testkit.ts';
import { SAVE_VERSION } from '../src/state/persistence.ts';
import { NIGHT_RULES_REV } from '../src/shared/constants2.ts';
import type { Expansions } from '../src/shared/types2.ts';

const out = process.argv[2] ?? '.';
const exp: Expansions = { rivers: true, lakes: true };
const SEED = Number(process.argv[3] ?? 14);

const mine = piecesOf([
  // the river down column 2, under a road bridge and a rail bridge
  ['riverS', 2, 0, false, 1], ['riverS', 9, 0, false, 1], ['bridgeRoad', 16, 0, false, 2], ['riverS', 23, 0, false, 2], ['riverS', 30, 0, false, 3],
  ['bridgeRail', 37, 0, false, 3], ['riverS', 44, 0, false, 3],
  ['roadS', 15, 1, false, 2], ['roadC', 14, 1, false, 2], ['roadC', 21, 3, false, 2],            // the road west of the bridge to the exit
  ['railS', 36, 1, false, 3], ['railS', 35, 1, false, 3],                                           // the rail west of the bridge to the exit
  // top rail: exit 3 down and east to the pier
  ['railS', 3, 0, false, 1], ['railC', 10, 0, false, 1], ['railS', 11, 1, false, 1], ['railC', 12, 2, false, 1], ['pierRail', 19, 0, false, 2],
  // east rail: exit 41 to the second pier
  ['railS', 41, 1, false, 1], ['railC', 40, 0, false, 1], ['pierRail', 33, 2, false, 2],
  // the lake, and a road pier that carries the bottom road into it
  ['lakeT', 26, 1, false, 3], ['lakeC', 25, 0, false, 3], ['pierRoad', 32, 2, false, 3],
  ['roadS', 39, 0, false, 3], ['roadC', 46, 0, false, 3], ['roadC', 47, 2, false, 3],
]);
const theirs = railTwo();

const base = gameWith([mine, theirs], { seed: SEED, expansions: exp });
const mk = (round: number, phase: 'place' | 'sealed') => ({ ...base, round, phase, dice: rollRound2(SEED, round, exp) });
const save = (game: ReturnType<typeof mk>) => JSON.stringify({
  saveVersion: SAVE_VERSION, savedAt: Date.now(),
  data: { rev: NIGHT_RULES_REV, game: encodeGame2(game), gameIndex: 0, seed: SEED, level: 'strong', name: 'Машиніст' },
});
writeFileSync(join(out, 'save-round4.json'), save(mk(4, 'place')));
writeFileSync(join(out, 'save-sealed.json'), save(mk(6, 'sealed')));
const d = mk(4, 'place').dice;
console.log(JSON.stringify(d));
