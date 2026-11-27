import { describe, expect, it } from 'vitest';
import { enterNode, createRun, reachableNodeIds } from '../engine/run';
import { createPersistence, KEYS, MemoryStorage, SAVE_VERSION } from './persistence';
import { defaultProfile, recordBossKill, recordRunEnd } from './profile';

describe('save / load', () => {
  it('round-trips a run, including mid-combat state', () => {
    const storage = new MemoryStorage();
    const p = createPersistence(storage);
    let run = createRun('witch', 'SAVE');
    run = enterNode(run, reachableNodeIds(run)[0]).state;
    expect(p.saveRun(run)).toBe(true);
    const loaded = p.loadRun();
    expect(loaded).toEqual(JSON.parse(JSON.stringify(run)));
    expect(loaded!.combat!.hand.length).toBe(5);
  });

  it('discards corrupted or incompatible saves instead of crashing', () => {
    const storage = new MemoryStorage();
    const p = createPersistence(storage);
    storage.setItem(KEYS.run, '{not json');
    expect(p.loadRun()).toBeNull();
    storage.setItem(KEYS.run, JSON.stringify({ saveVersion: SAVE_VERSION + 5, savedAt: 0, data: {} }));
    expect(p.loadRun()).toBeNull();
    const run = createRun('knight', 'BAD');
    storage.setItem(KEYS.run, JSON.stringify({ saveVersion: SAVE_VERSION, savedAt: 0, data: { ...run, deck: [{ uid: 'x', id: 'no_such_card' }] } }));
    expect(p.loadRun()).toBeNull();
    expect(storage.getItem(KEYS.run)).toBeNull();
  });

  it('clears the run save when a run ends but keeps the profile', () => {
    const storage = new MemoryStorage();
    const p = createPersistence(storage);
    const run = createRun('knight', 'END');
    p.saveRun(run);
    p.saveProfile(recordRunEnd(defaultProfile(), { ...run, room: 'defeat', outcome: { victory: false } }).profile);
    p.saveRun({ ...run, room: 'defeat', outcome: { victory: false } });
    expect(p.loadRun()).toBeNull();
    expect(p.loadProfile().runs).toBe(1);
  });

  it('sanitizes settings and profile data', () => {
    const storage = new MemoryStorage();
    const p = createPersistence(storage);
    storage.setItem(KEYS.settings, JSON.stringify({ saveVersion: 1, savedAt: 0, data: { sfxVolume: 7, muted: 'yes' } }));
    const s = p.loadSettings();
    expect(s.sfxVolume).toBe(1);
    expect(s.muted).toBe(false);
    storage.setItem(KEYS.profile, JSON.stringify({ saveVersion: 1, savedAt: 0, data: { runs: -3, unlockedHeroes: ['nobody'] } }));
    const prof = p.loadProfile();
    expect(prof.runs).toBe(0);
    expect(prof.unlockedHeroes).toEqual(['knight', 'witch']);
  });
});

describe('profile and settings sanitizers', () => {
  it('loads older profile and settings envelopes with new fields defaulted', () => {
    const storage = new MemoryStorage();
    const p = createPersistence(storage);
    storage.setItem(KEYS.profile, JSON.stringify({ saveVersion: 1, savedAt: 0, data: { runs: 2 } }));
    const prof = p.loadProfile();
    expect(prof.maxDread).toEqual({});
    expect(prof.seenHints).toEqual([]);
    storage.setItem(KEYS.settings, JSON.stringify({ saveVersion: 1, savedAt: 0, data: { muted: true } }));
    expect(p.loadSettings().hints).toBe(true);
  });

  it('clamps maxDread and drops unknown heroes', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      KEYS.profile,
      JSON.stringify({ saveVersion: 2, savedAt: 0, data: { maxDread: { knight: 9, nobody: 2, witch: -4 }, seenHints: ['a', 3] } }),
    );
    const prof = createPersistence(storage).loadProfile();
    expect(prof.maxDread).toEqual({ knight: 5, witch: 0 });
    expect(prof.seenHints).toEqual(['a']);
  });

  it('unlocks the next Dread level on victory and records an enriched summary', () => {
    const run = { ...createRun('knight', 'D'), room: 'victory' as const, outcome: { victory: true } };
    const res = recordRunEnd(defaultProfile(), run);
    expect(res.profile.maxDread.knight).toBe(1);
    expect(res.notes.join(' ')).toMatch(/Dread 1 unlocked for The Ashen Knight/);
    const h = res.profile.history[0];
    expect(h.dread).toBe(0);
    expect(h.deck!.length).toBe(run.deck.length);
    expect(h.relics).toEqual(run.relics);
    expect(h.stats).toBeDefined();
  });
});

describe('progression', () => {
  it('unlocks the Gravebound after a Warden kill', () => {
    const res = recordBossKill(defaultProfile(), 'colossus', true);
    expect(res.profile.unlockedHeroes).toContain('gravebound');
    expect(res.notes.join(' ')).toMatch(/Gravebound/);
  });

  it('unlocks the Gravebound after three completed runs', () => {
    let p = defaultProfile();
    const run = { ...createRun('knight', 'R'), room: 'defeat' as const, outcome: { victory: false } };
    for (let i = 0; i < 3; i++) p = recordRunEnd(p, run).profile;
    expect(p.runs).toBe(3);
    expect(p.unlockedHeroes).toContain('gravebound');
  });

  it('records victories and discoveries', () => {
    const run = { ...createRun('witch', 'W'), room: 'victory' as const, outcome: { victory: true } };
    const res = recordRunEnd(defaultProfile(), run);
    expect(res.profile.wins).toBe(1);
    expect(res.profile.heroWins.witch).toBe(1);
    expect(res.profile.discoveredCards).toContain('w_ash_strike');
    expect(res.profile.discoveredRelics).toContain('cindered_grimoire');
  });
});
