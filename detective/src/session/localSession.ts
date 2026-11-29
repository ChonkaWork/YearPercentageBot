// One-device mode (docs/PLAN.md 9.2): the engine runs here and one browser plays both seats.
// Imports the case, so the UI must load this module through `await import()` (bundle leak test, 11.4).
import { CASE } from '../content/case';
import { applyIntent, newGame } from '../engine/engine';
import { viewFor } from '../engine/view';
import { STORAGE } from '../shared/constants';
import type { Session, Snapshot } from '../shared/session';
import type { CaseData, GameState, Intent, Seat } from '../shared/types';

export interface LocalOptions {
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;   // default: window.localStorage when present
  now?: () => number;
  data?: CaseData;
}

function defaultStorage(): LocalOptions['storage'] {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

export class LocalSession implements Session {
  private state: GameState | null = null;
  private snap: Snapshot;
  private listeners = new Set<(s: Snapshot) => void>();
  private readonly storage: LocalOptions['storage'];
  private readonly now: () => number;
  private readonly data: CaseData;

  constructor(opts: LocalOptions = {}) {
    this.storage = opts.storage === undefined ? defaultStorage() : opts.storage;
    this.now = opts.now ?? Date.now;
    this.data = opts.data ?? CASE;
    this.snap = {
      status: 'idle', link: 'local', code: null, seat: 0, names: [null, null], connected: [true, true],
      rooms: [], view: null, lastError: null, lastWrong: null,
    };
  }

  get(): Snapshot { return this.snap; }

  subscribe(fn: (s: Snapshot) => void): () => void {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }

  /** Starts a game, or resumes the one saved in storage (same case, same version). */
  create(name: string): void {
    this.state = this.load() ?? newGame(this.data);
    this.save();
    this.publish({ status: 'game', code: null, names: [name, name], lastError: null, lastWrong: null });
  }

  join(_code: string, name: string): void { this.create(name); }

  send(intent: Intent): void {
    if (!this.state) return;
    const r = applyIntent(this.data, this.state, this.snap.seat, intent, this.now());
    if (!r.ok) { this.publish({ lastError: r.error }); return; }
    this.state = r.state;
    this.save();
    const n = (this.snap.lastWrong?.n ?? 0) + 1;
    this.publish({ lastError: null, ...(r.wrong ? { lastWrong: { ...r.wrong, n } } : {}) });
  }

  setSeat(seat: Seat): void {
    if (seat !== this.snap.seat) this.publish({ seat });
  }

  leave(): void {
    this.state = null;
    try { this.storage?.removeItem(STORAGE.solo); } catch { /* storage unavailable */ }
    this.snap = { ...this.snap, status: 'idle', view: null, seat: 0, lastError: null, lastWrong: null };
    this.emit();
  }

  dispose(): void { this.listeners.clear(); }

  private publish(patch: Partial<Snapshot>): void {
    const seat = patch.seat ?? this.snap.seat;
    this.snap = { ...this.snap, ...patch, seat, view: this.state ? viewFor(this.data, this.state, seat) : null };
    this.emit();
  }

  private emit(): void { for (const fn of [...this.listeners]) fn(this.snap); }

  private load(): GameState | null {
    try {
      const raw = this.storage?.getItem(STORAGE.solo);
      if (!raw) return null;
      const s = JSON.parse(raw) as GameState;
      return s.v === 1 && s.caseId === this.data.id ? s : null;
    } catch { return null; }
  }

  private save(): void {
    try { if (this.state) this.storage?.setItem(STORAGE.solo, JSON.stringify(this.state)); } catch { /* storage unavailable */ }
  }
}

export function createLocalSession(opts?: LocalOptions): LocalSession { return new LocalSession(opts); }
