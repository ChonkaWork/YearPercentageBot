// docs/PLAN.md 13.4: the online client bundle contains no case text. Runs only when `dist/` exists (`npm run build` precedes it in the definition of done).
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const dist = fileURLToPath(new URL('../../dist', import.meta.url));
const FORBIDDEN = ['Корчинськ', 'Гриньків', 'дигітоксин', 'конюшина'];

/** Every JS file reachable from index.html through static imports and modulepreloads (a dynamic `import()` is not followed). */
function reachable(): string[] {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const seen = new Set<string>();
  const queue = [...html.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+\.js)"/g)].map((m) => m[1]);
  while (queue.length > 0) {
    const f = queue.pop()!;
    if (seen.has(f)) continue;
    seen.add(f);
    const text = readFileSync(join(dist, f), 'utf8');
    // static: `import ... from "./x.js"`, `import "./x.js"`, `export ... from "./x.js"`; not `import("./x.js")`
    for (const m of text.matchAll(/(?:\bimport|\bexport)\s*(?:[\w*${},\s]*?\bfrom\s*)?["']\.\/([^"']+\.js)["']/g)) queue.push(join('assets', m[1]));
  }
  return [...seen];
}

describe.skipIf(!existsSync(join(dist, 'index.html')))('the built client', () => {
  it('has no case text in anything an online phone loads first', () => {
    const files = reachable();
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const text = readFileSync(join(dist, f), 'utf8');
      for (const w of FORBIDDEN) expect(text.includes(w), `${f} contains «${w}»`).toBe(false);
    }
  });

  it('the case lives in a chunk of its own (the solo session), so the check above is not vacuous', () => {
    const reach = new Set(reachable());
    const holders = readdirSync(join(dist, 'assets')).filter((f) => f.endsWith('.js') && FORBIDDEN.every((w) => readFileSync(join(dist, 'assets', f), 'utf8').includes(w)));
    expect(holders.length).toBeGreaterThan(0);
    for (const h of holders) expect(reach.has(join('assets', h)), `${h} is reachable statically`).toBe(false);
  });
});
