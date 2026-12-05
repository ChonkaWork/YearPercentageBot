import { describe, expect, it } from 'vitest';
import type { StepDone, TurnRecord } from '../shared/types.ts';
import { logText } from './logText.ts';

const names = ['Оля', 'Андрій'];
const rec = (steps: StepDone[], o: Partial<TurnRecord> = {}): TurnRecord => ({ n: 12, seat: 1, steps, win: false, charm: false, ...o });

describe('logText', () => {
  it('the example of the plan', () => {
    expect(logText(rec([
      { k: 'move', w: 0, from: 6, to: 12, fromLevel: 1, toLevel: 2, jump: false },
      { k: 'build', w: 0, at: 18, level: 2, self: false, far: false },
    ]), names)).toBe('12. Андрій: Б2 → В3 ↑, другий поверх на Г4');
  });
  it('place, level and down moves, jump', () => {
    expect(logText(rec([{ k: 'place', w: 0, to: 0 }], { n: 1, seat: 0 }), names)).toBe('1. Оля: відьма на А1');
    expect(logText(rec([{ k: 'move', w: 0, from: 0, to: 1, fromLevel: 0, toLevel: 0, jump: false }]), names)).toBe('12. Андрій: А1 → Б1');
    expect(logText(rec([{ k: 'move', w: 0, from: 7, to: 6, fromLevel: 2, toLevel: 0, jump: false }]), names)).toBe('12. Андрій: В2 → Б2 ↓');
    expect(logText(rec([{ k: 'move', w: 0, from: 0, to: 2, fromLevel: 0, toLevel: 0, jump: true }]), names)).toBe('12. Андрій: мітлою А1 → В1');
  });
  it('builds: pumpkin, self, first floor', () => {
    expect(logText(rec([{ k: 'build', w: 0, at: 24, level: 4, self: false, far: false }]), names)).toBe('12. Андрій: гарбуз на Д5');
    expect(logText(rec([{ k: 'build', w: 0, at: 24, level: 1, self: true, far: false }]), names)).toBe('12. Андрій: перший поверх під собою на Д5');
    expect(logText(rec([{ k: 'build', w: 0, at: 24, level: 3, self: false, far: true }]), names)).toBe('12. Андрій: третій поверх на Д5');
  });
  it('butt, raze, web and the win', () => {
    expect(logText(rec([{ k: 'butt', w: 0, victim: 1, from: 6, to: 11, fromLevel: 1, toLevel: 0 }]), names)).toBe('12. Андрій: буцає Б2 → Б3');
    expect(logText(rec([{ k: 'raze', w: 0, at: 4, level: 1 }]), names)).toBe('12. Андрій: зриває поверх на Д1');
    expect(logText(rec([{ k: 'web', w: 0, at: 4 }]), names)).toBe('12. Андрій: павутина на Д1');
    expect(logText(rec([{ k: 'move', w: 0, from: 7, to: 8, fromLevel: 2, toLevel: 3, jump: false }], { win: true }), names)).toBe('12. Андрій: В2 → Г2 ↑ і злітає!');
  });
  it('joins the steps with the separator', () => {
    const t = logText(rec([{ k: 'move', w: 0, from: 0, to: 1, fromLevel: 0, toLevel: 0, jump: false }, { k: 'move', w: 0, from: 1, to: 2, fromLevel: 0, toLevel: 0, jump: false }]), names);
    expect(t).toBe('12. Андрій: А1 → Б1, Б1 → В1');
  });
});
