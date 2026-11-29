import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WIRE_LIMITS } from '../src/shared/wire.ts';
import { RoomStore, SAVE_DEBOUNCE_MS, parseSavedRoom, type SavedRoom } from './store.ts';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'chuh-store-'));
});
afterEach(() => {
  vi.useRealTimers();
  rmSync(dir, { recursive: true, force: true });
});

const room = (code: string, extra: Partial<SavedRoom> = {}): SavedRoom => ({
  v: 1, code, seats: [{ name: 'Аня', token: 'aa11' }, { name: 'Богдан', token: 'bb22' }], game: '{"v":1}',
  rematch: [false, true], gamesPlayed: 2, firstSeed: 12345, savedAt: 0, ...extra,
});

describe('RoomStore', () => {
  it('round-trips rooms and leaves no .tmp file', () => {
    const store = new RoomStore(dir, { now: () => 5000 });
    store.save(room('ABCD'));
    store.save(room('WXYZ', { seats: [{ name: 'x', token: 't' }, null], game: null }));
    store.close();
    expect(readdirSync(dir).sort()).toEqual(['ABCD.json', 'WXYZ.json']);
    const loaded = new RoomStore(dir, { now: () => 6000 }).load().sort((a, b) => a.code.localeCompare(b.code));
    expect(loaded).toEqual([room('ABCD', { savedAt: 5000 }), room('WXYZ', { seats: [{ name: 'x', token: 't' }, null], game: null, savedAt: 5000 })]);
  });

  it('debounces writes per room and keeps the latest state', () => {
    vi.useFakeTimers();
    const store = new RoomStore(dir, { now: () => Date.now() });
    store.save(room('ABCD', { gamesPlayed: 1 }));
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS - 10);
    expect(existsSync(join(dir, 'ABCD.json'))).toBe(false);
    store.save(room('ABCD', { gamesPlayed: 5 }));
    vi.advanceTimersByTime(20);   // the first timer fires once and writes the latest state
    expect(JSON.parse(readFileSync(join(dir, 'ABCD.json'), 'utf8')).gamesPlayed).toBe(5);
    vi.advanceTimersByTime(SAVE_DEBOUNCE_MS * 3);
    expect(readdirSync(dir)).toEqual(['ABCD.json']);
  });

  it('flushes pending writes on close and ignores saves afterwards', () => {
    const store = new RoomStore(dir);
    store.save(room('ABCD'));
    store.close();
    expect(existsSync(join(dir, 'ABCD.json'))).toBe(true);
    store.remove('ABCD');
    store.save(room('ABCD'));
    store.close();
    expect(existsSync(join(dir, 'ABCD.json'))).toBe(false);
  });

  it('remove cancels a pending write', () => {
    const store = new RoomStore(dir);
    store.save(room('ABCD'));
    store.remove('ABCD');
    store.close();
    expect(readdirSync(dir)).toEqual([]);
  });

  it('skips corrupted and misnamed files and deletes stale .tmp files', () => {
    const store = new RoomStore(dir, { now: () => 1000 });
    store.save(room('GOOD', { savedAt: 1000 }));
    store.flush();
    writeFileSync(join(dir, 'BADJ.json'), '{ not json');
    writeFileSync(join(dir, 'ABCD.json'), JSON.stringify({ ...room('ABCD'), seats: 'x' }));
    writeFileSync(join(dir, 'NAME.json'), JSON.stringify(room('OTHR')));
    writeFileSync(join(dir, 'HALF.json.tmp'), '{"v":1');
    writeFileSync(join(dir, 'notes.txt'), 'hello');
    const loaded = store.load();
    expect(loaded.map((r) => r.code)).toEqual(['GOOD']);
    expect(existsSync(join(dir, 'HALF.json.tmp'))).toBe(false);
    expect(existsSync(join(dir, 'notes.txt'))).toBe(true);
  });

  it('drops rooms older than 24 hours', () => {
    let now = 1_000_000;
    const store = new RoomStore(dir, { now: () => now });
    store.save(room('OLDD'));
    store.flush();
    now += WIRE_LIMITS.roomIdleMs - 1000;
    store.save(room('NEWW'));
    store.flush();
    now += 2000;
    expect(store.load().map((r) => r.code)).toEqual(['NEWW']);
    expect(existsSync(join(dir, 'OLDD.json'))).toBe(false);
  });

  it('loads from a directory that does not exist', () => {
    expect(new RoomStore(join(dir, 'nope')).load()).toEqual([]);
  });

  it('creates the directory on first write and never throws on a failing write', () => {
    const logs: string[] = [];
    const nested = join(dir, 'a', 'b');
    const ok = new RoomStore(nested);
    ok.save(room('ABCD'));
    ok.close();
    expect(existsSync(join(nested, 'ABCD.json'))).toBe(true);
    writeFileSync(join(dir, 'file'), 'x');
    const bad = new RoomStore(join(dir, 'file', 'sub'), { log: (l) => logs.push(l) });
    bad.save(room('ABCD'));
    bad.save(room('WXYZ'));
    expect(() => bad.close()).not.toThrow();
    expect(logs.length).toBe(1);
  });

  it('parseSavedRoom validates the shape', () => {
    expect(parseSavedRoom(room('ABCD'))).not.toBeNull();
    for (const bad of [null, 1, {}, { ...room('ABCD'), v: 2 }, room('abcd'), room('ABC'), { ...room('ABCD'), rematch: [1, 2] },
      { ...room('ABCD'), seats: [null] }, { ...room('ABCD'), game: 5 }, { ...room('ABCD'), firstSeed: -1 }, { ...room('ABCD'), savedAt: 'x' },
      { ...room('ABCD'), seats: [{ name: 'a', token: '' }, null] }]) {
      expect(parseSavedRoom(bad)).toBeNull();
    }
  });
});
