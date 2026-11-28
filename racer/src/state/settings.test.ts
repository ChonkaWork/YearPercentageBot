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
