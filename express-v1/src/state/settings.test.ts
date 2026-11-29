import { describe, expect, it } from 'vitest';
import { DEFAULT_NAME, defaultSettings, NAME_MAX_CHARS, sanitizeName, sanitizeSettings } from './settings';

describe('settings defaults (PLAN 5.7)', () => {
  it('match the plan', () => {
    expect(defaultSettings()).toEqual({
      name: 'Машиніст',
      master: 0.8,
      music: 0.3,
      sfx: 0.8,
      muted: false,
      musicSource: 'files',
      haptics: true,
      trainAfter: 'ambient',
      reducedMotion: 'auto',
      botLevel: 'strong',
      mapMode: 'same',
      seenHowTo: false,
    });
    expect(DEFAULT_NAME).toBe('Машиніст');
  });

  it('returns a fresh object each time', () => {
    const a = defaultSettings();
    a.master = 0;
    expect(defaultSettings().master).toBe(0.8);
  });
});

describe('sanitizeSettings', () => {
  it('returns defaults for anything that is not an object', () => {
    for (const raw of [null, undefined, 3, 'x', [], true]) expect(sanitizeSettings(raw)).toEqual(defaultSettings());
  });

  it('keeps valid values', () => {
    const raw = {
      name: 'Оля',
      master: 0.25,
      music: 1,
      sfx: 0,
      muted: true,
      musicSource: 'box',
      haptics: false,
      trainAfter: 'parked',
      reducedMotion: 'on',
      botLevel: 'greedy',
      mapMode: 'different',
      seenHowTo: true,
    };
    expect(sanitizeSettings(raw)).toEqual(raw);
  });

  it('clamps numbers to 0..1', () => {
    const s = sanitizeSettings({ master: 7, music: -3, sfx: 0.5 });
    expect(s.master).toBe(1);
    expect(s.music).toBe(0);
    expect(s.sfx).toBe(0.5);
  });

  it('falls back per field for non-finite or wrongly typed numbers', () => {
    const d = defaultSettings();
    expect(sanitizeSettings({ master: NaN, music: Infinity, sfx: '0.5' })).toMatchObject({ master: d.master, music: d.music, sfx: d.sfx });
  });

  it('rejects unknown enum values and wrong booleans, keeping the others', () => {
    const s = sanitizeSettings({ musicSource: 'radio', trainAfter: 'never', reducedMotion: 'yes', botLevel: 'expert', muted: 'true', haptics: 0, seenHowTo: 1, master: 0.4 });
    expect(s.musicSource).toBe('files');
    expect(s.trainAfter).toBe('ambient');
    expect(s.reducedMotion).toBe('auto');
    expect(s.botLevel).toBe('strong');
    expect(s.muted).toBe(false);
    expect(s.haptics).toBe(true);
    expect(s.seenHowTo).toBe(false);
    expect(s.master).toBe(0.4);
  });

  it('ignores unknown keys', () => {
    expect(Object.keys(sanitizeSettings({ extra: 1, master: 0.5 })).sort()).toEqual(Object.keys(defaultSettings()).sort());
  });
});

describe('sanitizeName', () => {
  it('trims, strips control characters and cuts to 16 characters', () => {
    expect(sanitizeName('  Оля\u0007\n ')).toBe('Оля');
    expect(sanitizeName('а'.repeat(40))).toBe('а'.repeat(NAME_MAX_CHARS));
    expect(Array.from(sanitizeName('😀'.repeat(20)) ?? '').length).toBe(NAME_MAX_CHARS);
  });

  it('returns null for empty, blank or non-string input', () => {
    expect(sanitizeName('   ')).toBeNull();
    expect(sanitizeName('\u0001\u0002')).toBeNull();
    expect(sanitizeName(42)).toBeNull();
    expect(sanitizeName(undefined)).toBeNull();
  });

  it('a bad name falls back to the default name in settings', () => {
    expect(sanitizeSettings({ name: '   ' }).name).toBe(DEFAULT_NAME);
    expect(sanitizeSettings({ name: 7 }).name).toBe(DEFAULT_NAME);
  });
});
