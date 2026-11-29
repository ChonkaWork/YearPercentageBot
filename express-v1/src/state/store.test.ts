import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { flushSaves, initState, useGame } from './store';
import { MemoryStorage } from './persistence';
import { defaultProfile } from './profile';
import { defaultSettings } from './settings';

describe('client store', () => {
  let storage: MemoryStorage;
  beforeEach(() => {
    storage = new MemoryStorage();
    initState({ storage });
  });
  afterEach(() => {
    initState({ storage: new MemoryStorage() });
  });

  it('loads defaults from empty storage', () => {
    expect(useGame.getState().settings).toEqual(defaultSettings());
    expect(useGame.getState().profile).toEqual(defaultProfile());
    expect(useGame.getState().screen).toBe('title');
    expect(useGame.getState().session).toBeNull();
  });

  it('navigates and holds the session snapshot without persisting it', () => {
    useGame.getState().nav('lobby');
    expect(useGame.getState().screen).toBe('lobby');
    useGame.getState().setSession(null);
    flushSaves();
    expect(storage.getItem('chuh.settings')).not.toContain('screen');
  });

  it('sanitises settings patches', () => {
    useGame.getState().updateSettings({ master: 3, botLevel: 'expert' as never, name: '  Ігор  ' });
    const s = useGame.getState().settings;
    expect(s.master).toBe(1);
    expect(s.botLevel).toBe('strong');
    expect(s.name).toBe('Ігор');
  });

  it('records games and persists after flushSaves', () => {
    useGame.getState().recordGame({ won: true, score: 30, seed: 7 });
    useGame.getState().recordGame({ won: false, score: 10, seed: 8 });
    expect(useGame.getState().profile).toEqual({ games: 2, wins: 1, best: 30, lastSeed: 8 });
    flushSaves();
    initState({ storage });
    expect(useGame.getState().profile).toEqual({ games: 2, wins: 1, best: 30, lastSeed: 8 });
  });

  it('resetAll restores defaults and saves them at once', () => {
    useGame.getState().recordGame({ won: true, score: 5, seed: 1 });
    useGame.getState().updateSettings({ muted: true });
    useGame.getState().resetAll();
    expect(useGame.getState().profile).toEqual(defaultProfile());
    expect(useGame.getState().settings).toEqual(defaultSettings());
    expect(JSON.parse(storage.getItem('chuh.profile')!).data).toEqual(defaultProfile());
  });

  it('a second init switches slot and does not leak the first slot', () => {
    useGame.getState().recordGame({ won: true, score: 9, seed: 2 });
    initState({ storage, slot: 'b' });
    expect(useGame.getState().profile).toEqual(defaultProfile());
    flushSaves();
    expect(storage.getItem('chuh.profile.b')).not.toBeNull();
    initState({ storage, slot: null });
    // the unsuffixed slot kept its own game, flushed when we left it
    expect(useGame.getState().profile.games).toBe(1);
  });

  it('a corrupted save is replaced by defaults on load', () => {
    const bad = new MemoryStorage();
    bad.setItem('chuh.profile', 'oops');
    initState({ storage: bad });
    expect(useGame.getState().profile).toEqual(defaultProfile());
  });
});
