import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PEOPLE_UK } from '../../content/theme/names.ts';
import { PersonCard } from './PersonCard.tsx';
import { Portrait } from './Portrait.tsx';
import { portraitOf, roleOfPerson } from './parts.ts';

const IDS = Object.keys(PEOPLE_UK);
/** A portrait's markup without what names the person or the instance. */
const face = (id: string): string =>
  renderToStaticMarkup(createElement(Portrait, { id, width: 74 })).replace(/tb[\w]+/g, '').replace(/aria-label="[^"]*"/, '');

describe('portraits', () => {
  it('has a drawing for every one of the sixty', () => {
    expect(IDS).toHaveLength(60);
    for (const id of IDS) expect(face(id)).toContain('<svg');
    expect(() => portraitOf('p61')).toThrow();
  });

  it('gives no two people the same face', () => {
    expect(new Set(IDS.map(face)).size).toBe(60);
  });

  it('keeps people of one craft clearly apart', () => {
    const keys = ['skin', 'hair', 'hairColor', 'hat', 'facial', 'cloth', 'mood', 'age', 'build', 'props'] as const;
    for (const a of IDS) {
      for (const b of IDS) {
        if (a >= b || roleOfPerson(a) !== roleOfPerson(b)) continue;
        const x = portraitOf(a), y = portraitOf(b);
        const differ = keys.filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k]));
        expect(differ.length, `${a} ${b}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('is deterministic', () => {
    for (const id of IDS) {
      expect(portraitOf(id)).toEqual(portraitOf(id));
      const card = () => renderToStaticMarkup(createElement(PersonCard, { id, width: 83, height: 116 }));
      expect(card()).toBe(card());
    }
  });

  it('draws what the nickname says about the person', () => {
    for (const id of IDS) {
      const spec = portraitOf(id), { look, mood = 'calm' } = PEOPLE_UK[id]!;
      if (look) expect(spec.look, id).toBe(look);
      if (PEOPLE_UK[id]!.mood) expect(spec.mood, id).toBe(mood);
      if (spec.look === 'f') {
        expect(spec.facial, id).toBe('none');
        expect(['cap', 'tufts', 'bowl', 'wet'], id).not.toContain(spec.hair);
      }
    }
  });

  it('splits the crafts 14, 13, 12, 10, 11', () => {
    const count = (role: string) => IDS.filter((id) => roleOfPerson(id) === role).length;
    expect(['r1', 'r2', 'r3', 'r4', 'r5'].map(count)).toEqual([14, 13, 12, 10, 11]);
  });
});
