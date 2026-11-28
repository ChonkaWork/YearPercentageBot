// Enforces the dependency rules of PLAN.md 2.1 by scanning import statements.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = join(root, 'src');
const serverDir = join(root, 'server');

// Allowed top-level src folders per folder (a folder may always import itself).
const ALLOWED: Record<string, string[]> = {
  shared: [],
  engine: ['shared'],
  content: ['shared', 'engine'],
  ai: ['shared', 'engine', 'content'],
  sim: ['shared', 'engine', 'content', 'ai'],
  session: ['shared', 'engine', 'content', 'ai', 'state'], // refined per file below
  audio: ['shared'],
  platform: ['shared'],
  state: ['shared'],
  ui: ['shared', 'engine', 'content', 'ai', 'state', 'platform', 'audio', 'session', 'game'],
  game: ['shared', 'engine', 'content', 'ai', 'state', 'platform', 'audio', 'session', 'ui', 'game2'],
  styles: [],
  // Second ruleset (PLAN-V2 3.5).
  engine2: ['shared', 'engine'],       // of `engine` only `path` (checked below)
  content2: ['shared', 'engine2', 'content'],   // of `content` only `places` (checked below)
  ai2: ['shared', 'engine2', 'content2'],
  sim2: ['shared', 'engine2', 'content2', 'ai2'],
  ui2: ['shared', 'engine', 'content', 'ai', 'state', 'platform', 'audio', 'session', 'game', 'ui', 'engine2', 'content2', 'ai2', 'game2'],
  game2: ['shared', 'engine', 'content', 'ai', 'state', 'platform', 'audio', 'session', 'game', 'ui', 'engine2', 'content2', 'ai2', 'ui2'],
};
const REACT_OK = new Set(['ui', 'game', 'ui2', 'game2']);
/** The only files of v1 folders that a v2 folder may import (PLAN-V2 3.5). */
const V2_NARROW: Record<string, { folder: string; files: string[] }> = {
  engine2: { folder: 'engine', files: ['path'] },
  content2: { folder: 'content', files: ['places'] },
};
const ROOT_FILES = new Set(['App.tsx', 'main.tsx', 'vite-env.d.ts']);
const PURE = new Set(['engine', 'ai', 'content', 'sim', 'engine2', 'ai2', 'content2', 'sim2']);
const ONLINE_FILES = new Set(['onlineSession.ts', 'socket.ts']);
const SESSION2 = new Set(['localSession2.ts']);

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === 'node_modules' || name === 'dist') continue;
      walk(p, out);
    } else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

export function importsOf(text: string): string[] {
  const re = /(?:import|export)\s[^'";]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

const topOf = (file: string): string => relative(src, file).split(sep)[0];
const stripComments = (t: string): string => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

describe('import boundaries', () => {
  it('detects imports', () => {
    expect(importsOf("import a from './a';\nimport type { B } from \"../b\";\nexport * from './c';\nimport './d';\nconst e = import('./e');")).toEqual([
      './a', '../b', './c', './d', './e',
    ]);
  });

  const files = walk(src);

  it('src folders respect the dependency rules', () => {
    const problems: string[] = [];
    for (const f of files) {
      const top = topOf(f);
      const rel = relative(src, f);
      if (!rel.includes(sep)) {
        if (!ROOT_FILES.has(rel)) problems.push(`unexpected file directly in src: ${rel}`);
        continue;
      }
      const allowed = ALLOWED[top];
      if (!allowed) {
        problems.push(`unknown src folder: ${top}`);
        continue;
      }
      const file = rel.split(sep).slice(1).join('/');
      for (const spec of importsOf(readFileSync(f, 'utf8'))) {
        if (spec.startsWith('.')) {
          const target = resolve(dirname(f), spec);
          if (target.startsWith(serverDir)) {
            problems.push(`${rel} imports server/`);
            continue;
          }
          if (!target.startsWith(src + sep)) continue;
          const tt = topOf(target);
          if (top === 'session' && tt !== 'session') {
            const base = file.replace(/\.test\.ts$/, '.ts');
            if (ONLINE_FILES.has(base)) {
              const rt = relative(src, target).replace(/\.tsx?$/, '');
              const ok = tt === 'shared' || rt === join('engine', 'serialize') || rt === join('engine2', 'serialize');
              if (!ok) problems.push(`${rel} imports ${spec} (online session may use only shared and engine/serialize, engine2/serialize)`);
            } else if (SESSION2.has(base)) {
              if (!['shared', 'engine2', 'content2', 'ai2', 'state'].includes(tt)) problems.push(`${rel} imports ${tt} (${spec})`);
            } else if (!allowed.includes(tt)) problems.push(`${rel} imports ${tt} (${spec})`);
          } else if (tt !== top && !allowed.includes(tt)) {
            problems.push(`${rel} imports ${tt} (${spec})`);
          } else if (tt !== top && V2_NARROW[top] && tt === V2_NARROW[top].folder) {
            const base = relative(join(src, tt), target).replace(/\.tsx?$/, '');
            if (!V2_NARROW[top].files.includes(base)) problems.push(`${rel} imports ${spec} (${top} may import only ${tt}/${V2_NARROW[top].files.join(', ')})`);
          }
        } else if (/^react(-dom)?(\/|$)/.test(spec) && !REACT_OK.has(top)) {
          problems.push(`${rel} imports React`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('only ui, game, App.tsx and main.tsx import React', () => {
    const problems: string[] = [];
    for (const f of files) {
      const rel = relative(src, f);
      const okTop = rel.includes(sep) ? REACT_OK.has(topOf(f)) : ROOT_FILES.has(rel);
      if (okTop) continue;
      if (importsOf(readFileSync(f, 'utf8')).some((s) => /^react(-dom)?(\/|$)/.test(s))) problems.push(rel);
    }
    expect(problems).toEqual([]);
  });

  it('nothing in src imports server/', () => {
    const problems: string[] = [];
    for (const f of files) {
      for (const spec of importsOf(readFileSync(f, 'utf8'))) {
        if (spec.startsWith('.') && resolve(dirname(f), spec).startsWith(serverDir)) problems.push(relative(src, f));
      }
    }
    expect(problems).toEqual([]);
  });

  it('server imports only node built-ins, ws, qrcode-terminal, shared, engine, engine2 and content/maps', () => {
    const problems: string[] = [];
    for (const f of walk(serverDir)) {
      const isTest = /\.test\.ts$/.test(f);
      for (const spec of importsOf(readFileSync(f, 'utf8'))) {
        if (spec.startsWith('.')) {
          const target = resolve(dirname(f), spec).replace(/\.ts$/, '');
          const ok =
            target.startsWith(serverDir + sep) ||
            target.startsWith(join(src, 'shared') + sep) ||
            target.startsWith(join(src, 'engine') + sep) ||
            target === join(src, 'engine') ||
            target.startsWith(join(src, 'engine2') + sep) ||
            target === join(src, 'engine2') ||
            target === join(src, 'content', 'maps') ||
            target === join(src, 'content', 'mapPairs.json');
          if (!ok) problems.push(`${relative(root, f)} imports ${spec}`);
        } else if (!/^(node:|ws$|qrcode-terminal$)/.test(spec) && !(isTest && spec === 'vitest')) {
          problems.push(`${relative(root, f)} imports ${spec}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('shared imports nothing outside shared', () => {
    for (const f of files.filter((x) => topOf(x) === 'shared')) {
      for (const spec of importsOf(readFileSync(f, 'utf8'))) {
        if (spec.startsWith('.')) expect(resolve(dirname(f), spec).startsWith(join(src, 'shared'))).toBe(true);
      }
    }
  });

  it('shared, engine, ai, content and sim are pure: no DOM, timers, Math.random or Date', () => {
    const problems: string[] = [];
    const bad = /Math\.random|Date\.now|new Date\b|performance\.now|\b(?:setTimeout|setInterval|requestAnimationFrame)\b|\b(?:document|window|localStorage)\./;
    for (const f of files.filter((x) => (PURE.has(topOf(x)) || topOf(x) === 'shared') && !/\.test\.ts$/.test(x))) {
      if (bad.test(stripComments(readFileSync(f, 'utf8')))) problems.push(relative(src, f));
    }
    expect(problems).toEqual([]);
  });
});
