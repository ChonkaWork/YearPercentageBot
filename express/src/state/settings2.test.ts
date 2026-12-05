import { describe, expect, it } from 'vitest';
import { defaultSettings, expansionsOf, hintsOn, rulesetOf, sanitizeSettings, seenHowTo2Of } from './settings';
import { useGame } from './store';

describe('night settings (PLAN-V2 3.4)', () => {
  it('default to pax, hints on, how-to unseen, and are absent from the default object', () => {
    const d = defaultSettings();
    expect(rulesetOf(d)).toBe('pax');
    expect(hintsOn(d)).toBe(true);
    expect(seenHowTo2Of(d)).toBe(false);
    expect('ruleset' in d || 'hints' in d || 'seenHowTo2' in d).toBe(false);
  });
  it('an old saved settings object without the fields loads unchanged with the defaults', () => {
    const old = { ...defaultSettings(), name: 'Оля', mapMode: 'different' };
    const s = sanitizeSettings(JSON.parse(JSON.stringify(old)));
    expect(s).toEqual(old);
    expect(rulesetOf(s)).toBe('pax');
    expect(hintsOn(s)).toBe(true);
    expect(seenHowTo2Of(s)).toBe(false);
  });
  it('keeps valid night values', () => {
    const s = sanitizeSettings({ ...defaultSettings(), ruleset: 'night', hints: false, seenHowTo2: true });
    expect(rulesetOf(s)).toBe('night');
    expect(hintsOn(s)).toBe(false);
    expect(seenHowTo2Of(s)).toBe(true);
    expect(sanitizeSettings(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  it('rejects unknown or wrongly typed values', () => {
    const s = sanitizeSettings({ ruleset: 'chess', hints: 'no', seenHowTo2: 1 });
    expect(rulesetOf(s)).toBe('pax');
    expect(hintsOn(s)).toBe(true);
    expect(seenHowTo2Of(s)).toBe(false);
    expect(rulesetOf(sanitizeSettings({ ruleset: 3 }))).toBe('pax');
  });
  it('updateSettings merges and sanitises them, and switching back to pax clears the field', () => {
    useGame.getState().updateSettings({ ruleset: 'night', hints: false });
    expect(rulesetOf(useGame.getState().settings)).toBe('night');
    expect(hintsOn(useGame.getState().settings)).toBe(false);
    useGame.getState().updateSettings({ ruleset: 'pax', hints: true });
    expect(useGame.getState().settings).toEqual(defaultSettings());
    useGame.getState().updateSettings({ ruleset: 'bogus' as never });
    expect(rulesetOf(useGame.getState().settings)).toBe('pax');
  });
});

describe('expansion settings', () => {
  it('are off and absent by default, and an old settings object loads unchanged', () => {
    const d = defaultSettings();
    expect(expansionsOf(d)).toEqual({ rivers: false, lakes: false });
    expect('expRivers' in d || 'expLakes' in d).toBe(false);
    const old = { ...defaultSettings(), ruleset: 'night' as const };
    expect(sanitizeSettings(JSON.parse(JSON.stringify(old)))).toEqual(old);
  });
  it('keep a true toggle, drop anything else, and round trip', () => {
    const s = sanitizeSettings({ ...defaultSettings(), ruleset: 'night', expRivers: true, expLakes: 'yes' });
    expect(expansionsOf(s)).toEqual({ rivers: true, lakes: false });
    expect(sanitizeSettings(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(expansionsOf(sanitizeSettings({ expRivers: false, expLakes: true }))).toEqual({ rivers: false, lakes: true });
  });
  it('updateSettings toggles them one at a time', () => {
    useGame.getState().updateSettings({ expLakes: true });
    expect(expansionsOf(useGame.getState().settings)).toEqual({ rivers: false, lakes: true });
    useGame.getState().updateSettings({ expRivers: true });
    expect(expansionsOf(useGame.getState().settings)).toEqual({ rivers: true, lakes: true });
    useGame.getState().updateSettings({ expLakes: undefined, expRivers: undefined });
    expect(useGame.getState().settings).toEqual(defaultSettings());
  });
});

describe('store (night additions)', () => {
  it('has session2 null by default, setSession2 and the new screens', () => {
    expect(useGame.getState().session2).toBeNull();
    for (const sc of ['game2', 'results2', 'howto2'] as const) {
      useGame.getState().nav(sc);
      expect(useGame.getState().screen).toBe(sc);
    }
    useGame.getState().nav('title');
    useGame.getState().setSession2(null);
    expect(useGame.getState().session2).toBeNull();
  });
});
