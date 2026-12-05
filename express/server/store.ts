// Atomic JSON autosave of rooms (PLAN 6.1). One file <CODE>.json per room, written via <CODE>.json.tmp + rename,
// debounced per room. Nothing here ever throws into the hub: a failed write is logged once and retried on the next save.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { WIRE_LIMITS } from '../src/shared/wire.ts';

export interface SavedSeat { name: string; token: string }
export interface SavedRoom {
  v: 1;
  code: string;
  seats: [SavedSeat | null, SavedSeat | null];
  game: string | null;               // encodeGame text
  rematch: [boolean, boolean];
  gamesPlayed: number;
  firstSeed: number;
  mapMode?: 'same' | 'different';    // absent in files from before the map mode: 'different'
  rules?: 'night';                   // absent = pax
  exp?: { rivers: boolean; lakes: boolean };   // night rooms with an expansion on; absent = both off
  nightRev?: number;                 // night rooms: the revision of the night rules of the build that saved it; absent or different = not restored (classic rules switch)
  grid?: number;                     // pax rooms: the board size of the build that saved it; absent or different = not restored (8x8 switch)
  savedAt: number;
}

export const SAVE_DEBOUNCE_MS = 200;
const CODE_RE = /^[A-Z0-9]{4}$/;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

function parseSeat(x: unknown): SavedSeat | null | undefined {
  if (x === null) return null;
  if (!isObj(x) || typeof x.name !== 'string' || typeof x.token !== 'string') return undefined;
  if (x.name.length > 64 || x.token.length === 0 || x.token.length > 128) return undefined;
  return { name: x.name, token: x.token };
}

/** Strict shape check of one saved file; null for anything unusable. */
export function parseSavedRoom(raw: unknown): SavedRoom | null {
  if (!isObj(raw) || raw.v !== 1) return null;
  if (typeof raw.code !== 'string' || !CODE_RE.test(raw.code)) return null;
  if (!Array.isArray(raw.seats) || raw.seats.length !== 2) return null;
  const s0 = parseSeat(raw.seats[0]);
  const s1 = parseSeat(raw.seats[1]);
  if (s0 === undefined || s1 === undefined) return null;
  if (raw.game !== null && typeof raw.game !== 'string') return null;
  if (!Array.isArray(raw.rematch) || raw.rematch.length !== 2 || typeof raw.rematch[0] !== 'boolean' || typeof raw.rematch[1] !== 'boolean') return null;
  const int = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= 2 ** 31;
  if (!int(raw.gamesPlayed) || !int(raw.firstSeed)) return null;
  if (typeof raw.savedAt !== 'number' || !Number.isFinite(raw.savedAt)) return null;
  return {
    v: 1, code: raw.code, seats: [s0, s1], game: raw.game as string | null,
    rematch: [raw.rematch[0], raw.rematch[1]], gamesPlayed: raw.gamesPlayed, firstSeed: raw.firstSeed, savedAt: raw.savedAt,
    ...(raw.mapMode === 'same' || raw.mapMode === 'different' ? { mapMode: raw.mapMode } : {}),
    ...(raw.rules === 'night' ? { rules: 'night' as const } : {}),
    ...(isObj(raw.exp) && typeof raw.exp.rivers === 'boolean' && typeof raw.exp.lakes === 'boolean' && (raw.exp.rivers || raw.exp.lakes)
      ? { exp: { rivers: raw.exp.rivers, lakes: raw.exp.lakes } } : {}),
    ...(typeof raw.nightRev === 'number' && Number.isInteger(raw.nightRev) ? { nightRev: raw.nightRev } : {}),
    ...(typeof raw.grid === 'number' && Number.isInteger(raw.grid) ? { grid: raw.grid } : {}),
  };
}

export interface StoreOptions {
  now?: () => number;
  debounceMs?: number;
  log?: (line: string) => void;
}

export class RoomStore {
  private pending = new Map<string, SavedRoom>();
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private closed = false;
  private warned = false;
  private readonly now: () => number;
  private readonly debounceMs: number;
  private readonly log: (line: string) => void;

  constructor(private readonly dir: string, opts: StoreOptions = {}) {
    this.now = opts.now ?? Date.now;
    this.debounceMs = opts.debounceMs ?? SAVE_DEBOUNCE_MS;
    this.log = opts.log ?? ((l) => console.error(l));
  }

  /** Every readable, valid, fresh room on disk. Corrupt and expired files are skipped (expired ones are deleted). */
  load(): SavedRoom[] {
    const out: SavedRoom[] = [];
    let names: string[];
    try {
      names = readdirSync(this.dir);
    } catch {
      return out;
    }
    for (const name of names) {
      const path = join(this.dir, name);
      if (name.endsWith('.json.tmp')) {
        this.unlink(path); // a write that never reached its rename
        continue;
      }
      if (!name.endsWith('.json')) continue;
      let room: SavedRoom | null = null;
      try {
        room = parseSavedRoom(JSON.parse(readFileSync(path, 'utf8')));
      } catch {
        room = null;
      }
      if (!room || `${room.code}.json` !== name) continue;
      if (this.now() - room.savedAt > WIRE_LIMITS.roomIdleMs) {
        this.unlink(path);
        continue;
      }
      out.push(room);
    }
    return out;
  }

  /** Schedules a write of the latest state of this room (debounced). */
  save(room: SavedRoom): void {
    if (this.closed) return;
    this.pending.set(room.code, room);
    if (this.timers.has(room.code)) return;
    const timer = setTimeout(() => {
      this.timers.delete(room.code);
      this.flushOne(room.code);
    }, this.debounceMs);
    timer.unref?.();
    this.timers.set(room.code, timer);
  }

  remove(code: string): void {
    const timer = this.timers.get(code);
    if (timer) clearTimeout(timer);
    this.timers.delete(code);
    this.pending.delete(code);
    this.unlink(join(this.dir, `${code}.json`));
  }

  /** Writes every pending room now. */
  flush(): void {
    for (const code of [...this.pending.keys()]) {
      const timer = this.timers.get(code);
      if (timer) clearTimeout(timer);
      this.timers.delete(code);
      this.flushOne(code);
    }
  }

  /** Flushes and refuses further saves (a late socket-close event must not write after shutdown). */
  close(): void {
    this.flush();
    this.closed = true;
  }

  private flushOne(code: string): void {
    const room = this.pending.get(code);
    if (!room) return;
    this.pending.delete(code);
    try {
      if (!existsSync(this.dir)) mkdirSync(this.dir, { recursive: true });
      const file = join(this.dir, `${code}.json`);
      const tmp = `${file}.tmp`;
      writeFileSync(tmp, JSON.stringify({ ...room, savedAt: this.now() }));
      renameSync(tmp, file);
    } catch (err) {
      if (!this.warned) {
        this.warned = true;
        this.log(`autosave failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  private unlink(path: string): void {
    try {
      unlinkSync(path);
    } catch {
      /* already gone */
    }
  }
}
