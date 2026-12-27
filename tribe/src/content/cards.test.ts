import { describe, expect, it } from 'vitest';
import { ROLES } from '../shared/types.ts';
import { CAKES, CARDS, isCake, isTask, PEOPLE, ROLE_SIZE, roleOf, RULES, taskOf, TASK_IDS, TASKS } from './cards.ts';

describe('the deck', () => {
  it('has 60 people in five crafts and four cakes, all ids different', () => {
    expect(PEOPLE.length).toBe(60);
    expect(CAKES).toEqual(['l1', 'l2', 'l3', 'l4']);
    expect(new Set(CARDS).size).toBe(64);
    for (const r of ROLES) expect(PEOPLE.filter((p) => roleOf(p) === r).length).toBe(ROLE_SIZE[r]);
    expect(ROLES.map((r) => ROLE_SIZE[r])).toEqual([14, 13, 12, 10, 11]);
  });
  it('gives the crafts by id range', () => {
    const first = ['p01', 'p15', 'p28', 'p40', 'p50']; const last = ['p14', 'p27', 'p39', 'p49', 'p60'];
    ROLES.forEach((r, i) => { expect(roleOf(first[i])).toBe(r); expect(roleOf(last[i])).toBe(r); });
    expect(roleOf('l1')).toBeNull();
    expect(roleOf('p61')).toBeNull();
    expect(isCake('l1')).toBe(true);
    expect(isCake('p01')).toBe(false);
  });
});

describe('the jobs', () => {
  it('are 20, worth 3, 5, 7 or 10 for crews of 3, 4, 5 or 6', () => {
    expect(TASK_IDS).toEqual(Array.from({ length: 20 }, (_, i) => `t${String(i + 1).padStart(2, '0')}`));
    const worth: Record<number, number> = { 3: 3, 4: 5, 5: 7, 6: 10 };
    for (const t of TASKS) {
      expect(t.size, t.id).toBe(ROLES.reduce((s, r) => s + t.crew[r], 0));
      expect(t.points, t.id).toBe(worth[t.size]);
      expect(t.size).toBeLessThanOrEqual(RULES.homeMax);
      expect(Math.max(...ROLES.map((r) => t.crew[r])), t.id).toBeLessThanOrEqual(3);
    }
  });
  it('ask for the crafts in step with how many there are', () => {
    expect(ROLES.map((r) => TASKS.reduce((s, t) => s + t.crew[r], 0))).toEqual([19, 17, 17, 13, 16]);   // 82 places in all
  });
  it('taskOf and isTask know exactly these', () => {
    expect(taskOf('t16').crew).toEqual({ r1: 3, r2: 3, r3: 0, r4: 0, r5: 0 });
    expect(() => taskOf('t21')).toThrow();
    expect(isTask('t20')).toBe(true);
    expect(isTask('t21')).toBe(false);
    expect(isTask(null)).toBe(false);
  });
});
