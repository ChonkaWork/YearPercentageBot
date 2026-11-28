import { describe, expect, it } from 'vitest';
import { defaultSettings, sanitizeSettings } from './settings';

describe('defaultSettings', () => {
  it('matches the PLAN defaults for a desktop without reduced motion', () => {
    expect(defaultSettings({ isTouch: false, reducedMotion: false })).toEqual({
      version: 1,
      master: 0.8,
      music: 0.6,
      sfx: 0.9,
      muted: false,
      controlScheme: 'buttons',
      autoAccel: false,
      quality: 'auto',
      reducedMotion: false,
      forceRotate: false,
      autoFullscreen: true,
      haptics: true,
      showFps: false,
      hintsSeen: false,
      coopCar: '',
      coopPaint: -1,
    });
  });

  it('takes autoAccel and reducedMotion from the environment', () => {
    const s = defaultSettings({ isTouch: true, reducedMotion: true });
    expect(s.autoAccel).toBe(true);
    expect(s.reducedMotion).toBe(true);
  });
});

describe('sanitizeSettings', () => {
  const env = { isTouch: false, reducedMotion: false };

  it('clamps volumes to 0..1', () => {
    const s = sanitizeSettings({ master: 7, music: -2, sfx: 0.25 }, env);
    expect(s.master).toBe(1);
    expect(s.music).toBe(0);
    expect(s.sfx).toBe(0.25);
  });

  it('falls back to defaults for NaN, Infinity and wrong types', () => {
    const d = defaultSettings(env);
    expect(sanitizeSettings({ master: Number.NaN, sfx: Infinity, music: '0.5' }, env)).toMatchObject({
      master: d.master,
      sfx: d.sfx,
      music: d.music,
    });
  });

  it('keeps enums only when they are known values', () => {
    expect(sanitizeSettings({ controlScheme: 'slide', quality: 'high' }, env)).toMatchObject({
      controlScheme: 'slide',
      quality: 'high',
    });
    expect(sanitizeSettings({ controlScheme: 'wheel', quality: 'ultra' }, env)).toMatchObject({
      controlScheme: 'buttons',
      quality: 'auto',
    });
  });

  it('keeps booleans only when they are booleans', () => {
    expect(sanitizeSettings({ muted: 'yes', hintsSeen: 1, showFps: true }, env)).toMatchObject({
      muted: false,
      hintsSeen: false,
      showFps: true,
    });
  });

  it('returns defaults for a non-object', () => {
    expect(sanitizeSettings(null, env)).toEqual(defaultSettings(env));
    expect(sanitizeSettings([1, 2], env)).toEqual(defaultSettings(env));
  });

  it('keeps unknown fields out of the result', () => {
    expect(sanitizeSettings({ junk: 1 }, env)).not.toHaveProperty('junk');
  });
});

describe('co-op loadout settings', () => {
  const env = { isTouch: false, reducedMotion: false };
  it('defaults to following the garage', () => {
    const d = defaultSettings(env);
    expect(d.coopCar).toBe('');
    expect(d.coopPaint).toBe(-1);
  });
  it('keeps valid choices, including locked-in-solo cars', () => {
    const s = sanitizeSettings({ coopCar: 'skylance', coopPaint: 9 }, env);
    expect(s.coopCar).toBe('skylance');
    expect(s.coopPaint).toBe(9);
  });
  it('sanitizes garbage back to follow-the-garage or clamps', () => {
    for (const bad of [null, 5, 'warp', {}, [], 'EMBER']) expect(sanitizeSettings({ coopCar: bad }, env).coopCar).toBe('');
    for (const bad of ['x', NaN, null, undefined, {}]) expect(sanitizeSettings({ coopPaint: bad }, env).coopPaint).toBe(-1);
    expect(sanitizeSettings({ coopPaint: 99 }, env).coopPaint).toBe(9);
    expect(sanitizeSettings({ coopPaint: -50 }, env).coopPaint).toBe(-1);
    expect(sanitizeSettings({ coopPaint: 3.6 }, env).coopPaint).toBe(4);
  });
  it('is independent of the solo garage fields', () => {
    const s = sanitizeSettings({ coopCar: 'halcyon' }, env);
    expect(Object.keys(s)).not.toContain('carId');
  });
});
