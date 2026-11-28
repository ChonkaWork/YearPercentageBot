// Test helpers for the net layer: a hand-driven RaceState, fake engine functions (SessionDeps) and a rig that runs
// two sessions over a MemoryHub in virtual time. Used by tests only; never imported by game code.
import { DT, FIELD_SIZE } from '../shared/constants';
import { mulberry32 } from '../shared/rng';
import { makeEntries, makeTestTrackDef } from '../shared/testkit';
import { buildTrack } from '../shared/track';
import { CarFlag, CarKind, type CarState, type FinalRow, type RaceEntry, type RaceState } from '../shared/types';
import { MemoryHub } from './memoryAdapter';
import { createSession, type CoopSession, type RaceStartInfo, type SessionDeps, type SessionIdentity } from './session';
import type { NetTransport } from './transport';

export const GO = 240;

/** Host takes slot 6, guest slot 7. Solo: the only human takes slot 7. */
export function fakeBuildEntries(opts: Parameters<SessionDeps['buildEntries']>[0]): ReturnType<SessionDeps['buildEntries']> {
  const entries: RaceEntry[] = makeEntries('solo').map((e, slot) => (slot === FIELD_SIZE - 1 ? { ...e } : e));
  const hostSlot = opts.humans.length === 2 ? 6 : 7;
  const guestSlot = 7;
  const humans = opts.humans;
  const place = (slot: number, h: (typeof humans)[number], isLocal: boolean, isPartner: boolean): void => {
    entries[slot] = {
      kind: isLocal ? CarKind.Human : CarKind.Remote,
      owned: isLocal,
      carId: h.carId,
      paint: h.paint,
      name: h.name,
      isPartner,
      paceIndex: -1,
    };
  };
  if (humans.length === 1) {
    place(7, humans[0], true, false);
    return { entries, localSlot: 7, partnerSlot: -1 };
  }
  const hostIdx = 0;
  const guestIdx = 1;
  const localIsHost = opts.localIsHost;
  place(hostSlot, humans[hostIdx], localIsHost, !localIsHost);
  place(guestSlot, humans[guestIdx], !localIsHost, localIsHost);
  for (let i = 0; i < 6; i++) entries[i] = { ...entries[i], kind: localIsHost ? CarKind.Ai : CarKind.Remote, owned: localIsHost };
  return { entries, localSlot: localIsHost ? hostSlot : guestSlot, partnerSlot: localIsHost ? guestSlot : hostSlot };
}

function makeCar(slot: number, e: RaceEntry): CarState {
  const s = -8 * (slot + 1);
  return {
    slot,
    kind: e.kind,
    owned: e.owned,
    carId: e.carId,
    paint: e.paint,
    name: e.name,
    isPartner: e.isPartner,
    s,
    x: slot % 2 ? -0.4 : 0.4,
    v: 0,
    ps: s,
    px: 0,
    steer: 0,
    flags: 0,
    meter: 25,
    boostT: 0,
    orbs: 0,
    bumps: 0,
    lap: 1,
    lapStartMs: 0,
    bestLapMs: -1,
    finishMs: -1,
    place: slot + 1,
    paceIndex: e.paceIndex,
    lane: 1,
    targetX: 0,
    targetV: 0,
  };
}

/** A 600 m single-lap track so scripted races last about 11 s of virtual time. */
export function makeFakeRace(info: RaceStartInfo, laps = 1): RaceState {
  const def = { ...makeTestTrackDef([{ len: 150, curve: 0, dy: 0 }]), laps };
  const track = buildTrack(def);
  const cars = info.entries.map((e, i) => makeCar(i, e));
  return {
    cfg: { trackId: info.trackId, seed: info.seed, mode: info.partnerSlot >= 0 ? 'coop' : 'solo', localSlot: info.localSlot, entries: info.entries },
    track,
    trackDef: def,
    laps,
    orbs: [],
    orbsPerLap: 0,
    orbTaken: new Uint8Array(0),
    tick: 0,
    timeMs: -4000,
    phase: 'countdown',
    cars,
    order: new Uint8Array(FIELD_SIZE),
    rng: mulberry32(info.seed),
    events: { push: () => {}, drain: () => {} },
    firstHumanFinishMs: -1,
  };
}

export interface FakeEngine extends SessionDeps {
  calls: { setRemote: number; forceFinish: [number, number][]; drop: number[]; adopt: number[][] };
}

function isHuman(race: RaceState, slot: number): boolean {
  const e = race.cfg.entries[slot];
  return slot === race.cfg.localSlot || e.isPartner;
}

export function makeFakeEngine(): FakeEngine {
  const calls: FakeEngine['calls'] = { setRemote: 0, forceFinish: [], drop: [], adopt: [] };
  return {
    calls,
    buildEntries: fakeBuildEntries,
    setRemoteCar(race, slot, s, x, v, flags, meter) {
      calls.setRemote++;
      const c = race.cars[slot];
      c.ps = c.s;
      c.px = c.x;
      c.s = s;
      c.x = x;
      c.v = v;
      c.flags = flags;
      c.meter = meter;
    },
    forceFinish(race, slot, timeMs) {
      calls.forceFinish.push([slot, timeMs]);
      const c = race.cars[slot];
      c.finishMs = timeMs;
      c.flags |= CarFlag.Finished;
      if (race.firstHumanFinishMs < 0) race.firstHumanFinishMs = timeMs;
    },
    dropCar(race, slot) {
      calls.drop.push(slot);
      const c = race.cars[slot];
      c.flags |= CarFlag.Lost;
      c.v = 0;
    },
    adoptCars(race, slots) {
      calls.adopt.push(slots.slice());
      for (const s of slots) {
        race.cars[s].kind = CarKind.Ai;
        race.cars[s].owned = true;
      }
    },
    finalRows(race) {
      const idx = race.cars.map((_, i) => i);
      const rank = (i: number): number => {
        const c = race.cars[i];
        if (c.finishMs >= 0) return 0;
        if (c.flags & CarFlag.Lost) return 2;
        return 1;
      };
      idx.sort((a, b) => {
        const ra = rank(a);
        const rb = rank(b);
        if (ra !== rb) return ra - rb;
        if (ra === 0) return race.cars[a].finishMs - race.cars[b].finishMs;
        return race.cars[b].s - race.cars[a].s;
      });
      return idx.map((slot, i): FinalRow => {
        const c = race.cars[slot];
        return {
          slot,
          name: c.name,
          carId: c.carId,
          paint: c.paint,
          human: isHuman(race, slot),
          isLocal: slot === race.cfg.localSlot,
          isPartner: c.isPartner,
          place: i + 1,
          timeMs: c.finishMs,
        };
      });
    },
  };
}

/** Minimal stand-in for stepRace: one tick of clock, scripted speeds, finish and done detection. */
export function stepFake(race: RaceState, speed: number): void {
  for (const c of race.cars) {
    c.ps = c.s;
    c.px = c.x;
  }
  race.timeMs = ((race.tick - GO) * 1000) / 60;
  if (race.phase === 'countdown' && race.timeMs >= 0) race.phase = 'racing';
  if (race.phase === 'racing') {
    const dist = race.laps * race.track.length;
    for (const c of race.cars) {
      if (!c.owned || c.flags & CarFlag.Lost) continue;
      const human = isHuman(race, c.slot);
      const v = human ? speed : 50 + c.slot;
      if (c.finishMs < 0) {
        c.v = v;
        c.s += v * DT;
        if (c.s >= dist) {
          c.finishMs = race.timeMs;
          c.flags |= CarFlag.Finished;
          if (race.firstHumanFinishMs < 0 && human) race.firstHumanFinishMs = race.timeMs;
        }
      }
    }
    let allHumans = true;
    for (const c of race.cars) if (isHuman(race, c.slot) && c.finishMs < 0 && !(c.flags & CarFlag.Lost)) allHumans = false;
    const dashOver = race.firstHumanFinishMs >= 0 && race.timeMs - race.firstHumanFinishMs > 20000;
    if (allHumans || dashOver) race.phase = 'done';
  }
  race.tick++;
}

export interface Side {
  id: string;
  nick: string;
  t: NetTransport;
  s: CoopSession;
  engine: FakeEngine;
  race: RaceState | null;
  info: RaceStartInfo | null;
  starts: RaceStartInfo[];
  splits: string[];
  results: { rows: FinalRow[]; partner: { orbs: number; bestLapMs: number } | null }[];
  speed: number;
  loadDelayMs: number;
  frozen: boolean;
  dead: boolean;
  goAt: number | null;
  loadAt: number | null;
  loadedId: number;
}

export function ident(nick: string, over: Partial<SessionIdentity> = {}): SessionIdentity {
  return { nick, paint: 1, carId: 'ember', progMask: 7, ...over };
}

export class Rig {
  hub: MemoryHub;
  sides: Side[] = [];
  stepNo = 0;
  constructor(seed = 1) {
    this.hub = new MemoryHub(seed);
  }
  addSide(id: string, over: Partial<SessionIdentity> = {}): Side {
    const t = this.hub.createTransport(id);
    const engine = makeFakeEngine();
    const s = createSession(t, ident(id.toUpperCase(), over), engine);
    const side: Side = {
      id,
      nick: id.toUpperCase(),
      t,
      s,
      engine,
      race: null,
      info: null,
      starts: [],
      splits: [],
      results: [],
      speed: 60,
      loadDelayMs: 0,
      frozen: false,
      dead: false,
      goAt: null,
      loadAt: null,
      loadedId: 0,
    };
    s.onRaceStart((info) => {
      side.info = info;
      side.starts.push(info);
      side.race = makeFakeRace(info);
      side.goAt = null;
      side.loadAt = this.hub.now() + side.loadDelayMs;
    });
    s.onSplit((r) => side.splits.push(r));
    s.onResults((r) => side.results.push(r));
    this.sides.push(side);
    return side;
  }

  /** Runs the controller loop at 60 Hz of virtual time for every live side. */
  async run(ms: number): Promise<void> {
    const steps = Math.round((ms * 60) / 1000);
    for (let i = 0; i < steps; i++) {
      this.hub.advance(1000 / 60);
      await Promise.resolve();
      await Promise.resolve();
      this.stepNo++;
      const now = this.hub.now();
      for (const side of this.sides) {
        if (side.dead) continue;
        if (side.loadAt !== null && now >= side.loadAt && side.info) {
          side.loadAt = null;
          side.loadedId = side.info.raceId;
          side.s.raceLoaded(side.info.raceId);
        }
        const phase = side.s.view().room?.phase;
        const race = side.race;
        if (race && !side.frozen && (phase === 'count' || phase === 'race') && race.phase !== 'done') {
          side.s.preTick(race, now);
          const was = race.phase;
          stepFake(race, side.speed);
          if (was === 'countdown' && race.phase === 'racing') side.goAt = now;
          side.s.postTick(race, now);
        } else if (this.stepNo % 4 === 0) side.s.update(now);
      }
    }
  }
  /** Run until `pred` is true (checked every step), at most `maxMs`. */
  async until(pred: () => boolean, maxMs = 20000): Promise<boolean> {
    for (let t = 0; t < maxMs; t += 1000 / 60) {
      if (pred()) return true;
      await this.run(1000 / 60);
    }
    return pred();
  }
  phaseOf(side: Side): string | undefined {
    return side.s.view().room?.phase;
  }
  /** host creates, guest joins and readies up. Returns the room code. */
  async pair(host: Side, guest: Side): Promise<string> {
    const p = host.s.create();
    await this.run(1700);
    await p;
    const code = host.s.view().room?.code ?? '';
    const j = guest.s.join(code);
    await this.run(800);
    await j;
    guest.s.setReady(true);
    await this.run(500);
    return code;
  }
}
