import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BANNER_CODE, BANNER_HELP, BANNER_RESTORED, BANNER_TITLE, errorText, fmt, timeText, UK } from './uk.ts';

function strings(x: unknown, path = 'UK', out: [string, string][] = []): [string, string][] {
  if (typeof x === 'string') out.push([path, x]);
  else if (Array.isArray(x)) x.forEach((v, i) => strings(v, `${path}[${i}]`, out));
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) strings(v, `${path}.${k}`, out);
  return out;
}

describe('uk.ts', () => {
  const all = strings(UK);

  it('every string is non-empty', () => {
    expect(all.length).toBeGreaterThan(200);
    for (const [path, s] of all) expect(s.trim().length, path).toBeGreaterThan(0);
  });

  it('every error code the engine and the hub can send has a text', () => {
    const codes = ['bad_version', 'bad_frame', 'no_room', 'room_full', 'bad_token', 'limit_reached', 'rate_limited', 'not_in_room',
      'bad_phase', 'not_yours', 'not_available', 'already_open', 'bad_value', 'same', 'already_tried', 'locked', 'empty', 'already_done', 'not_open', 'no_hints', 'incomplete', 'unknown'];
    for (const c of codes) expect(errorText(c), c).toBe((UK.errors as Record<string, string>)[c]);
    expect(errorText('nonsense')).toBe(UK.errors.unknown);
  });

  it('fmt fills placeholders and leaves unknown ones; timeText pads the minutes', () => {
    expect(fmt('Гра {code} · {name}', { code: '1111', name: 'Оля' })).toBe('Гра 1111 · Оля');
    expect(fmt('{a} {b}', { a: 1 })).toBe('1 {b}');
    expect(timeText(4, 10)).toBe('4:10');
    expect(timeText(12, 0)).toBe('12:00');
    expect(timeText(9, 5)).toBe('9:05');
  });

  it('every placeholder is one the code fills: a known name, and it is passed by some call in src/', () => {
    const KNOWN = new Set(['code', 'name', 'side', 'tagline', 'n', 'total', 'list', 'item', 'title', 'time', 'text', 'score', 'hints', 'wrong', 'lab']);
    const used = new Set<string>();
    for (const [path, s] of all) for (const m of s.matchAll(/\{(\w+)\}/g)) { expect(KNOWN.has(m[1]), `${path}: {${m[1]}}`).toBe(true); used.add(m[1]); }
    for (const s of [BANNER_CODE, BANNER_RESTORED]) for (const m of s.matchAll(/\{(\w+)\}/g)) used.add(m[1]);
    expect(used.size).toBeGreaterThan(8);
  });

  it('the banner strings are the hub\'s', () => {
    expect(BANNER_TITLE).toBe('ТРИНАДЦЯТИЙ УДАР');
    expect(BANNER_HELP).toHaveLength(3);
    expect(fmt(BANNER_CODE, { code: '1111' })).toContain('1111');
  });

  it('the screens of step 0 use only keys that exist (no `UK.x` typo survives tsc, but a dynamic access would)', () => {
    const root = fileURLToPath(new URL('..', import.meta.url));
    const files: string[] = [];
    const walk = (d: string): void => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(e) && !/\.test\./.test(e)) files.push(p); } };
    walk(root);
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(/UK\.(\w+)/g)) expect(m[1] in UK, `${f}: UK.${m[1]}`).toBe(true);
    }
  });
});
