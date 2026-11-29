// «Нічний рейс» has its own 7x7 board and 7 rounds. It must not follow the GRID / ROUNDS of «Пасажири» (8x8 / 8 rounds):
// no night source file may import the v1 constants or the v1 board geometry (docs/SIZE8-EXPERIMENT.md).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ROUNDS2 } from './constants2';

const src = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => {
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
});
const NIGHT = ['engine2', 'content2', 'ai2', 'sim2', 'ui2', 'game2'].flatMap((d) => walk(join(src, d)))
  .concat(walk(join(src, 'session')).filter((f) => /2\.ts$/.test(f)), [join(src, 'shared', 'constants2.ts'), join(src, 'shared', 'types2.ts')]);

describe('the night ruleset does not depend on the v1 board size', () => {
  it('has 7 rounds', () => { expect(ROUNDS2).toBe(7); });
  it('no night file imports shared/constants (GRID, ROUNDS), the v1 Board, or a grid-dependent helper of the v1 geometry', () => {
    const bad: string[] = [];
    const GRID_FREE = new Set(['CELL', 'MID', 'traversal', 'vec']);   // the only names of ui/board/geometry the night board may use
    for (const f of NIGHT) {
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(/import\s+(?:type\s+)?(\{[^}]*\}|[^'{]*?)\s+from\s+'([^']+)'|export\s+(\{[^}]*\})\s+from\s+'([^']+)'/g)) {
        const names = (m[1] ?? m[3] ?? '').replace(/[{}]/g, '').split(',').map((x) => x.trim().split(/\s+as\s+/)[0]).filter(Boolean);
        const target = m[2] ?? m[4];
        if (/(^|\/)shared\/constants$/.test(target)) bad.push(`${f}: ${target}`);
        if (/ui\/board\/Board$/.test(target)) bad.push(`${f}: ${target}`);
        if (/ui\/board\/geometry$/.test(target)) for (const n of names) if (!GRID_FREE.has(n)) bad.push(`${f}: ${n} from ${target}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
