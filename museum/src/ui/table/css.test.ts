// All styles of the game are global, so the table and the screens around it must not share a class by accident: `.bar` of the
// one would restyle `.bar` of the other as soon as both are loaded.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = (name: string): string => readFileSync(new URL(`../../styles/${name}.css`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/** The classes a selector stands on: the first class of each compound («.card.chosen .name» → card, name). */
const bases = (text: string): Set<string> => new Set([...text.matchAll(/(?:^|[\s,>+~(}])(?:[a-z]+)?\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]));
const frames = (text: string): string[] => [...text.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]);
/** What base.css gives to all, and the table may adjust inside its own places. */
const SHARED = ['sheet', 'toasts', 'toast', 'btn', 'plate', 'note', 'row'];

describe('the styles of the table', () => {
  const mine = css('table') + css('tips');
  const others = readdirSync(new URL('../../styles', import.meta.url)).filter((f) => f.endsWith('.css') && f !== 'table.css' && f !== 'tips.css').map((f) => css(f.replace('.css', ''))).join('\n');
  it('stand on classes that no other screen uses', () => {
    const theirs = bases(others);
    expect([...bases(mine)].filter((c) => theirs.has(c) && !SHARED.includes(c))).toEqual([]);
  });
  it('name their movements differently', () => {
    const theirs = new Set(frames(others));
    expect(frames(mine).length).toBeGreaterThan(10);
    expect(frames(mine).filter((f) => theirs.has(f))).toEqual([]);
  });
});
