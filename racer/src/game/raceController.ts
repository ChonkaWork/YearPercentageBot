// Solo race controller: builds the field, steps the race, handles pause / retry / quit and the finish.
import { buildEntries } from '../ai';
import { createRace, finalRows, forceFinish } from '../engine';
import type { FinalRow, RaceState } from '../shared/types';
import { CarKind } from '../shared/types';
import { useGame } from '../state';
import { RaceCore, buildOutcome, commitRace, type CoreEnv } from './raceCore';
import type { RaceController, RaceOptions } from './runtime';
import type { TrackId } from '../shared/types';

export function randomSeed(): number {
  try {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0];
  } catch {
    return (Math.random() * 0x100000000) >>> 0;
  }
}

/** Build a solo race for the local profile. `opts` come from the debug API or `?seed=`. */
export function buildSoloRace(trackId: TrackId, opts: RaceOptions = {}, fallbackSeed: number | null = null): RaceState {
  const profile = useGame.getState().profile;
  const seed = (opts.seed ?? fallbackSeed ?? randomSeed()) >>> 0;
  const built = buildEntries({
    trackId,
    seed,
    mode: 'solo',
    humans: [{ carId: opts.carId ?? profile.carId, paint: profile.paint, name: profile.nickname, isLocal: true }],
    raceId: 1,
    localIsHost: true,
  });
  return createRace({
    trackId,
    seed,
    mode: 'solo',
    localSlot: built.localSlot,
    entries: built.entries,
    ...(opts.laps ? { laps: opts.laps } : {}),
  });
}

/** Debug: rank the local car at `place` with plausible times for everybody (UI tests). */
export function syntheticRows(race: RaceState, place: number): FinalRow[] {
  const local = race.cfg.localSlot;
  const base = Math.max(60000, race.timeMs > 0 ? race.timeMs : 0);
  const rows = finalRows(race);
  const mine = rows.find((r) => r.slot === local);
  const others = rows.filter((r) => r.slot !== local);
  if (!mine) return rows;
  const p = Math.min(Math.max(1, Math.round(place)), rows.length);
  const out: FinalRow[] = [];
  let n = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = i === p - 1 ? mine : others[n++];
    out.push({ ...r, place: i + 1, timeMs: base + (i - (p - 1)) * 900 });
  }
  return out;
}

export class SoloController implements RaceController {
  readonly mode = 'solo' as const;
  readonly core: RaceCore;
  private menu = false;
  private suspended = false;
  private over = false;
  private disposed = false;

  constructor(
    readonly race: RaceState,
    env: CoreEnv,
  ) {
    this.core = new RaceCore(race, env, false, -1);
    this.core.begin();
  }

  get ended(): boolean {
    return this.over;
  }

  private paused(): boolean {
    return this.menu || this.suspended;
  }

  tick(): void {
    if (this.paused() || this.over) return;
    const core = this.core;
    core.readInput();
    core.step();
    if (this.race.phase === 'done') this.finish(null);
  }

  private finish(rows: FinalRow[] | null): void {
    this.over = true;
    const outcome = buildOutcome(this.race, 'solo', rows ?? finalRows(this.race), null);
    commitRace(outcome);
  }

  render(alpha: number, nowMs: number): void {
    // while paused the sim does not advance, so interpolating would make the cars shuttle
    this.core.render(this.paused() ? 1 : alpha, nowMs);
  }

  setMenu(open: boolean): void {
    this.menu = open;
  }
  setSuspended(on: boolean): void {
    this.suspended = on;
  }
  menuOpen(): boolean {
    return this.menu;
  }

  finishNow(place = 1): void {
    if (this.over || this.disposed) return;
    const race = this.race;
    const me = race.cars[race.cfg.localSlot];
    if (me.kind !== CarKind.Human) return;
    const t = race.timeMs > 0 ? race.timeMs : 60000;
    forceFinish(race, race.cfg.localSlot, t);
    this.finish(syntheticRows(race, place));
  }

  dispose(): void {
    this.disposed = true;
    this.core.dispose();
  }
}
