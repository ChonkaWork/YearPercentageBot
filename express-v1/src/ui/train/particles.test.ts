import { describe, expect, it } from 'vitest';
import { ParticlePool, SPARK, STEAM } from './particles';

describe('particle pool', () => {
  it('never grows: the oldest slot is reused when full', () => {
    const p = new ParticlePool(4);
    for (let i = 0; i < 20; i++) p.emit(i % 2 ? SPARK : STEAM, i, 0, 0, 0, 1000, 1);
    expect(p.size).toBe(4);
    let alive = 0;
    for (let i = 0; i < 4; i++) if (p.isAlive(i)) alive++;
    expect(alive).toBe(4);
    expect([...p.x].sort((a, b) => a - b)).toEqual([16, 17, 18, 19]);
  });
  it('particles move and die', () => {
    const p = new ParticlePool(2);
    p.emit(STEAM, 0, 0, 10, -20, 500, 1);
    expect(p.step(250)).toBe(1);
    expect(p.x[0]).toBeCloseTo(2.5);
    expect(p.y[0]).toBeCloseTo(-5);
    expect(p.step(300)).toBe(0);
  });
});
