// Enforces the dependency rules of PLAN.md 2.1 by scanning source files for imports.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = join(root, 'src');
const serverDir = join(root, 'server');

const ALL = ['shared', 'content', 'engine', 'ai', 'net', 'input', 'platform', 'audio', 'state', 'ui', 'render', 'game', 'sim'];

// Allowed top-level src folders per folder (a folder may always import itself).
// `ui` also gets `net` (CoopSession types) and `audio` (sfx), which 5.10 says it consumes.
const ALLOWED: Record<string, string[]> = {
  shared: [],
  content: ['shared'],
  engine: ['shared', 'content', 'ai'],
  ai: ['shared', 'content'],
  net: ['shared'],
  state: ['shared'],
  render: ['shared', 'content'],
  input: ['shared'],
  platform: ['shared'],
  audio: ['shared'],
  ui: ['shared', 'content', 'state', 'platform', 'input', 'render', 'net', 'audio'],
  game: ALL,
  sim: ALL,
  styles: [],
};

const REACT_OK = new Set(['ui', 'input', 'platform', 'game']);
const ROOT_FILES = new Set(['App.tsx', 'main.tsx', 'vite-env.d.ts']);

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

function topOf(file: string): string {
  return relative(src, file).split(sep)[0];
}

describe('import boundaries', () => {
  it('detects imports', () => {
    expect(importsOf("import a from './a';\nimport type { B } from \"../b\";\nexport * from './c';\nimport './d';\nconst e = import('./e');")).toEqual([
      './a',
      '../b',
      './c',
      './d',
      './e',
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
      for (const spec of importsOf(readFileSync(f, 'utf8'))) {
        if (spec.startsWith('.')) {
          const target = resolve(dirname(f), spec);
          if (target.startsWith(serverDir)) problems.push(`${rel} imports server/`);
          else if (target.startsWith(src + sep)) {
            const tt = topOf(target);
            if (tt !== top && !allowed.includes(tt)) problems.push(`${rel} imports ${tt} (${spec})`);
            if (tt === 'game' && top !== 'game') problems.push(`${rel} imports game`);
          }
        } else if (/^react(-dom)?(\/|$)/.test(spec) && !REACT_OK.has(top)) {
          problems.push(`${rel} imports React`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('only App.tsx and main.tsx import game, and only they may import React outside the UI folders', () => {
    const problems: string[] = [];
    for (const name of ROOT_FILES) {
      const p = join(src, name);
      if (!existsSync(p)) continue;
      // root files may import anything in src; nothing to check except server/
      for (const spec of importsOf(readFileSync(p, 'utf8'))) {
        if (spec.startsWith('.') && resolve(src, spec).startsWith(serverDir)) problems.push(`${name} imports server/`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('server imports only node built-ins, ws, qrcode-terminal and net/lanWire', () => {
    const problems: string[] = [];
    for (const f of walk(serverDir)) {
      for (const spec of importsOf(readFileSync(f, 'utf8'))) {
        if (spec.startsWith('.')) {
          const target = resolve(dirname(f), spec).replace(/\.ts$/, '');
          const ok = target.startsWith(serverDir + sep) || target === join(src, 'net', 'lanWire');
          // tests may also use vitest and import the adapter under test
          const isTest = /\.test\.ts$/.test(f);
          if (!ok && !(isTest && target.startsWith(src + sep))) problems.push(`${relative(root, f)} imports ${spec}`);
        } else if (!/^(node:|ws$|qrcode-terminal$)/.test(spec) && !(/\.test\.ts$/.test(f) && spec === 'vitest')) {
          problems.push(`${relative(root, f)} imports ${spec}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('shared never imports other project folders', () => {
    for (const f of files.filter((x) => topOf(x) === 'shared')) {
      for (const spec of importsOf(readFileSync(f, 'utf8'))) {
        if (spec.startsWith('.')) expect(resolve(dirname(f), spec).startsWith(join(src, 'shared'))).toBe(true);
      }
    }
  });

  it('does not use Math.random, Date.now or performance.now in the deterministic folders', () => {
    const problems: string[] = [];
    for (const f of files.filter((x) => ['shared', 'engine', 'ai', 'content'].includes(topOf(x)) && !/\.test\.ts$/.test(x))) {
      const text = readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '');
      if (/Math\.random|Date\.now|performance\.now/.test(text)) problems.push(relative(src, f));
    }
    expect(problems).toEqual([]);
  });
});
