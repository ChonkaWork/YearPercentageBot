// Test helper (WS10 task 5): two full co-op stacks (real engine, real ai, real createSession) over one MemoryHub in
// virtual time. Mirrors what game/coopController does each frame, so the e2e and integration work can reuse the order
// of calls: onRaceStart -> createRace + raceLoaded; count/race: preTick -> stepRace -> postTick; else update at 4 Hz.
import { botInput, buildEntries } from '../ai';
import { computeOutcome } from '../content';
import { adoptCars, createRace, dropCar, finalRows, forceFinish, setRemoteCar, stepRace } from '../engine';
import { MemoryHub } from '../net/memoryAdapter';
import { createSession, type CoopSession, type RaceStartInfo, type SessionIdentity } from '../net/session';
import type { NetTransport } from '../net/transport';
import { TRACK_IDS } from '../shared/constants';
import type { CarId, FinalRow, InputFrame, RaceOutcome, RaceState, TrackId } from '../shared/types';

export interface RaceResults {
  rows: FinalRow[];
  partner: { orbs: number; bestLapMs: number } | null;
}

export interface Stack {
  id: string;
  t: NetTransport;
  s: CoopSession;
  race: RaceState | null;
  info: RaceStartInfo | null;
  inp: InputFrame;
  skill: number;
  splits: ('partner-lost' | 'host-lost')[];
  results: RaceResults[];
  /** Hub (host-clock) time at which this stack's race flipped from countdown to racing. */
  goAt: number | null;
  /** Ticks stepped, for sanity checks. */
  ticks: number;
  dead: boolean;
  /** Last race this stack played (kept after results for outcome maths). */
  lastRace: RaceState | null;
}

export interface CoopRigOptions {
  seed?: number;
  lag?: number;
  jitter?: number;
  drop?: number;
  /** Laps override applied to both races (tests only). */
  laps?: number;
  skill?: number;
}

export function identity(nick: string, carId: CarId = 'ember', paint = 1): SessionIdentity {
  return { nick, paint, carId, progMask: (1 << TRACK_IDS.length) - 1 };
}

export class CoopRig {
  hub: MemoryHub;
  stacks: Stack[] = [];
  laps: number | undefined;
  private stepNo = 0;
  private skill: number;

  constructor(opts: CoopRigOptions = {}) {
    this.hub = new MemoryHub(opts.seed ?? 1);
    this.hub.setLink({ lag: opts.lag ?? 80, jitter: opts.jitter ?? 30, drop: opts.drop ?? 0.03 });
    this.laps = opts.laps;
    this.skill = opts.skill ?? 0.9;
  }

  addStack(id: string, nick: string, carId: CarId = 'ember'): Stack {
    const t = this.hub.createTransport(id);
    const s = createSession(t, identity(nick, carId), { setRemoteCar, forceFinish, dropCar, adoptCars, finalRows, buildEntries });
    const st: Stack = {
      id,
      t,
      s,
      race: null,
      info: null,
      inp: { steer: 0, throttle: 0, brake: 0, boost: false },
      skill: this.skill,
      splits: [],
      results: [],
      goAt: null,
      ticks: 0,
      dead: false,
      lastRace: null,
    };
    s.onRaceStart((info) => {
      st.info = info;
      st.goAt = null;
      st.ticks = 0;
      st.race = createRace({
        trackId: info.trackId,
        seed: info.seed,
        mode: info.partnerSlot >= 0 ? 'coop' : 'solo',
        localSlot: info.localSlot,
        entries: info.entries,
        laps: this.laps,
      });
      st.lastRace = st.race;
      s.raceLoaded(info.raceId);
    });
    s.onSplit((r) => st.splits.push(r));
    s.onResults((r) => st.results.push(r));
    this.stacks.push(st);
    return st;
  }

  phaseOf(st: Stack): string | undefined {
    return st.s.view().room?.phase;
  }

  /** One 60 Hz frame of virtual time for every live stack. */
  private frame(): void {
    this.hub.advance(1000 / 60);
    this.stepNo++;
    const now = this.hub.now();
    for (const st of this.stacks) {
      if (st.dead) continue;
      const phase = st.s.view().room?.phase;
      const race = st.race;
      if (race && (phase === 'count' || phase === 'race') && race.phase !== 'done') {
        st.s.preTick(race, now);
        botInput(race, race.cfg.localSlot, st.skill, st.inp);
        const was = race.phase;
        stepRace(race, st.inp);
        st.ticks++;
        if (was === 'countdown' && race.phase === 'racing') st.goAt = now;
        st.s.postTick(race, now);
      } else if (this.stepNo % 4 === 0) st.s.update(now);
    }
  }

  async run(ms: number): Promise<void> {
    const steps = Math.round((ms * 60) / 1000);
    for (let i = 0; i < steps; i++) {
      this.frame();
      // the memory transport resolves joins/creates through promises: let them settle between frames
      if (i % 6 === 0) await Promise.resolve();
    }
  }

  async until(pred: () => boolean, maxMs = 20000): Promise<boolean> {
    for (let t = 0; t < maxMs; t += 100) {
      if (pred()) return true;
      await this.run(100);
    }
    return pred();
  }

  /** Host creates, guest joins by code and readies. Returns the code. */
  async pair(host: Stack, guest: Stack, trackId: TrackId): Promise<string> {
    const p = host.s.create();
    await this.run(1700);
    await p;
    const code = host.s.view().room?.code ?? '';
    const j = guest.s.join(code);
    await this.run(800);
    await j;
    guest.s.setReady(true);
    host.s.selectTrack(TRACK_IDS.indexOf(trackId));
    await this.run(500);
    return code;
  }

  /** Host taps Start; resolves when both stacks are in the race phase. */
  async start(host: Stack, guest: Stack): Promise<boolean> {
    host.s.start();
    return this.until(() => this.phaseOf(host) === 'race' && this.phaseOf(guest) === 'race', 30000);
  }

  kill(st: Stack): void {
    this.hub.kill(st.id);
    st.dead = true;
  }

  /** The local car's progress as a fraction of the race distance (0 before the grid, can exceed 1). */
  progress(st: Stack): number {
    const race = st.race;
    if (!race) return 0;
    return race.cars[race.cfg.localSlot].s / (race.laps * race.track.length);
  }
}

/** What game/coopController does when results arrive: build the outcome the results screen shows. */
export function outcomeOf(st: Stack): RaceOutcome {
  const race = st.lastRace;
  const res = st.results[st.results.length - 1];
  if (!race || !res) throw new Error('no results yet');
  const me = race.cars[race.cfg.localSlot];
  return computeOutcome({
    trackId: race.cfg.trackId,
    mode: st.splits.length > 0 ? 'coop-split' : 'coop',
    rows: res.rows,
    laps: race.laps,
    orbsPerLap: race.orbsPerLap,
    me: { orbs: me.orbs, bestLapMs: me.bestLapMs },
    partner: res.partner,
  });
}
