import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LURE_UK, PEOPLE_UK, TASK_UK } from '../../content/theme/names.ts';
import type { Role } from '../../shared/types.ts';
import { CakeCard } from './CakeCard.tsx';
import { CraftCell } from './CraftCell.tsx';
import { JOB_NAME_WIDTH, JobCard, jobNameLines, pipLayout } from './JobCard.tsx';
import { PersonCard } from './PersonCard.tsx';
import { SunBar } from './SunBar.tsx';
import { NAME_BOX, nameLines, textWidth, wrapText } from './wrap.ts';

describe('names on cards', () => {
  it('fits every nickname into three lines inside the card, broken at spaces only', () => {
    for (const { name } of [...Object.values(PEOPLE_UK), LURE_UK]) {
      const { lines, size } = nameLines(name);
      expect(lines.join(' '), name).toBe(name);
      expect(lines.length, name).toBeLessThanOrEqual(3);
      for (const line of lines) expect(textWidth(line, size), `${name}: ${line}`).toBeLessThanOrEqual(NAME_BOX.width);
    }
  });

  it('knows the width of every letter it writes', () => {
    const letters = new Set([...Object.values(PEOPLE_UK), ...Object.values(TASK_UK), LURE_UK].flatMap((t) => [...t.name]));
    for (const c of letters) expect(textWidth(c, 1000), c).not.toBe(700);
  });

  it('breaks evenly', () => {
    expect(wrapText('Знову Забув Весло', 11.4, 75)).toEqual(['Знову Забув', 'Весло']);
    expect(wrapText('Знає Короткий Шлях', 11.4, 75)).toEqual(['Знає', 'Короткий', 'Шлях']);
  });

  it('fits every job name beside its points', () => {
    for (const { name } of Object.values(TASK_UK)) {
      const { lines, size } = jobNameLines(name);
      expect(size, name).toBeGreaterThanOrEqual(10);
      expect(lines.length, name).toBeLessThanOrEqual(3);
      for (const line of lines) expect(textWidth(line, size), `${name}: ${line}`).toBeLessThanOrEqual(JOB_NAME_WIDTH);
    }
  });
});

describe('cards', () => {
  const card = (props: Partial<Parameters<typeof PersonCard>[0]>) => renderToStaticMarkup(createElement(PersonCard, { id: 'p01', width: 83, ...props }));

  it('writes the nickname at full size and leaves it off a mini card', () => {
    expect(card({})).toContain('>Весло</text>');
    expect(card({ width: 56 })).not.toContain('</text>');
  });

  it('shows the order and the tag', () => {
    expect(card({ state: 'coming', order: 2 })).toContain('>2</text>');
    expect(card({ state: 'pushed', tag: 'випаде' })).toContain('>випаде</text>');
    expect(card({ state: 'staying' })).toContain('opacity:0.6');
  });

  it('takes the box it is given, tall or short', () => {
    for (const height of [104, 116, 150]) {
      expect(card({ height })).toContain(`height="${height}"`);
      expect(renderToStaticMarkup(createElement(CakeCard, { width: 83, height }))).toContain(`height="${height}"`);
    }
  });

  it('keeps a crew of six inside the job card and marks who is missing', () => {
    const crew: Role[] = ['r5', 'r3', 'r4', 'r3', 'r5', 'r4'], have = [true, false, true, true, false, false];
    const pips = pipLayout(crew, have);
    expect(pips.map((p) => p.role)).toEqual(['r3', 'r3', 'r4', 'r4', 'r5', 'r5']);
    expect(pips.map((p) => p.have)).toEqual([false, true, true, false, true, false]);
    expect(pips[5]!.x + pips[5]!.size).toBeLessThanOrEqual(108);
    const html = renderToStaticMarkup(createElement(JobCard, { name: TASK_UK.t15!.name, points: 10, crew, have, width: 112 }));
    expect(html.match(/data-have="false"/g)).toHaveLength(3);
  });

  it('draws the small pieces the same way every time', () => {
    for (const el of [
      createElement(CraftCell, { role: 'r4', count: 0, upTo: 2, width: 64, height: 60 }),
      createElement(SunBar, { progress: .5, left: 20, width: 360 }),
      createElement(SunBar, { progress: 1, left: 0, width: 360, last: true }),
    ]) expect(renderToStaticMarkup(el)).toBe(renderToStaticMarkup(el));
  });
});
