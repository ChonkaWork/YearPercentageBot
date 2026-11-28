import { afterEach, describe, expect, it, vi } from 'vitest';
import { CAR_IDS } from '../shared/constants';
import { Rig, makeFakeEngine, makeFakeRace, stepFake, type Side } from './netTestkit';
import { presenceBytes, encodeRoomPresence, parseRoomPresence } from './protocol';
import { buildGuestRows, createSession, duelPoints } from './session';
import type { NetRoom, NetTransport } from './transport';
import type { FinalRow } from '../shared/types';

afterEach(() => {
  vi.restoreAllMocks();
});

async function startRace(rig: Rig, host: Side, guest: Side, to: 'count' | 'race' | 'results' = 'race'): Promise<void> {
  expect(host.s.view().room?.canStart).toBe(true);
  host.s.start();
  const phases = { count: 'count', race: 'race', results: 'results' };
  const ok = await rig.until(() => rig.phaseOf(host) === phases[to] && (to === 'results' ? rig.phaseOf(guest) === 'results' : rig.phaseOf(guest) === phases[to]), 40000);
  expect(ok).toBe(true);
}

function roomName(side: Side): string {
  return 'agr-' + side.s.view().room!.code;
}

interface Raw {
  t: NetTransport;
  room: NetRoom;
}
async function rawPeer(rig: Rig, id: string, room?: string): Promise<Raw> {
  const t = rig.hub.createTransport(id);
  const r = room ? await t.join(room) : t.lobby;
  return { t, room: r };
}

describe('unavailable', () => {
  it('is a permanent no-op session without a transport', async () => {
    const s = createSession(null, { nick: 'A', paint: 0, carId: 'ember', progMask: 0 });
    const v = s.view();
    expect(v.status).toBe('unavailable');
    await s.create();
    await s.join('abcd');
    s.start();
    s.update(0);
    s.dispose();
    expect(s.view()).toBe(v);
    expect(v.room).toBeNull();
  });
});

describe('react bindings', () => {
  it('view and subscribe work as bare functions (useSyncExternalStore)', () => {
    const rig = new Rig();
    const side = rig.addSide('a');
    const { view, subscribe } = side.s;
    expect(view().status).toBe('idle');
    const un = subscribe(() => undefined);
    expect(typeof un).toBe('function');
    un();
  });
});

describe('pairing', () => {
  it('creates, lists the lobby ad, joins by code and admits exactly one guest', async () => {
    const rig = new Rig();
    const host = rig.addSide('host');
    const guest = rig.addSide('guest');
    const spy = rig.addSide('spy');
    const p = host.s.create();
    expect(host.s.view().status).toBe('joining');
    await rig.run(1700);
    await p;
    const hv = host.s.view();
    expect(hv.status).toBe('in-room');
    expect(hv.room?.role).toBe('host');
    const code = hv.room!.code;
    expect(code).toMatch(/^[abcdefghjkmnpqrstuvwxyz23456789]{4}$/);
    expect(spy.s.view().openGames).toEqual([{ code, nick: 'HOST', paint: 1, trackIndex: 0 }]);
    const j = guest.s.join(' ' + code.toUpperCase() + ' ');
    await rig.run(800);
    await j;
    expect(guest.s.view().status).toBe('in-room');
    expect(guest.s.view().room?.role).toBe('guest');
    expect(host.s.view().room?.partner?.nick).toBe('GUEST');
    expect(guest.s.view().room?.partner?.nick).toBe('HOST');
    await rig.run(500);
    expect(spy.s.view().openGames).toEqual([]); // st: full
    // a third player is refused
    const j2 = spy.s.join(code);
    await rig.run(3200);
    await j2;
    expect(spy.s.view().status).toBe('idle');
    expect(spy.s.view().error).toBe('That game is full');
    expect(host.s.view().room?.partner?.nick).toBe('GUEST');
  });

  it('reports no game for an unknown code and rejects malformed codes', async () => {
    const rig = new Rig();
    const a = rig.addSide('a');
    const j = a.s.join('zzzz');
    await rig.run(4500);
    await j;
    expect(a.s.view().status).toBe('idle');
    expect(a.s.view().error).toBe('No game with that code');
    await a.s.join('x!');
    expect(a.s.view().error).toBe('Enter the 4-character code');
    // the error clears on the next action
    const j2 = a.s.join('zzzy');
    expect(a.s.view().error).toBeNull();
    await rig.run(4500);
    await j2;
  });

  it('keeps ready, suggestion and track selection in sync and gates canStart', async () => {
    const rig = new Rig();
    const host = rig.addSide('host', { progMask: 1 });
    const guest = rig.addSide('guest', { progMask: 0b110, carId: 'bruin', paint: 4 });
    const p = host.s.create();
    await rig.run(1700);
    await p;
    const j = guest.s.join(host.s.view().room!.code);
    await rig.run(800);
    await j;
    await rig.run(300);
    expect(host.s.view().room?.canStart).toBe(false); // guest present, not ready
    expect(host.s.view().room?.partner).toMatchObject({ ready: false, progMask: 0b110, carIndex: CAR_IDS.indexOf('bruin'), paint: 4, link: 'ok' });
    guest.s.setReady(true);
    guest.s.suggestTrack(5);
    host.s.selectTrack(3);
    guest.s.selectTrack(9); // ignored for guests
    await rig.run(300);
    expect(host.s.view().room?.canStart).toBe(true);
    expect(host.s.view().room?.partner?.suggest).toBe(5);
    expect(guest.s.view().room?.trackIndex).toBe(3);
    expect(guest.s.view().room?.meReady).toBe(true);
    guest.s.setReady(false);
    await rig.run(300);
    expect(host.s.view().room?.canStart).toBe(false);
  });

  it('view() is stable until something changes and subscribers are told', async () => {
    const rig = new Rig();
    const a = rig.addSide('a');
    const v0 = a.s.view();
    let n = 0;
    const un = a.s.subscribe(() => n++);
    a.s.update(1);
    a.s.update(2);
    expect(a.s.view()).toBe(v0);
    expect(n).toBe(0);
    void a.s.create();
    expect(a.s.view()).not.toBe(v0);
    expect(n).toBeGreaterThan(0);
    un();
  });

  it('resolves a double host inside the creation window: exactly one keeps the code', async () => {
    const rig = new Rig();
    const a = rig.addSide('aaa');
    const b = rig.addSide('bbb');
    let calls = 0;
    const codeBytes = [0, 1, 2, 3]; // 'abcd'
    const real = globalThis.crypto.getRandomValues.bind(globalThis.crypto);
    vi.spyOn(globalThis.crypto, 'getRandomValues').mockImplementation(((arr: Uint8Array) => {
      if (arr instanceof Uint8Array && arr.length === 16 && calls++ < 2) {
        arr.set([...codeBytes, ...new Array(12).fill(255)]);
        return arr;
      }
      return real(arr as Uint8Array);
    }) as typeof globalThis.crypto.getRandomValues);
    const pa = a.s.create();
    const pb = b.s.create();
    await rig.run(4500);
    await Promise.all([pa, pb]);
    const ra = a.s.view().room!;
    const rb = b.s.view().room!;
    expect(ra.role).toBe('host');
    expect(rb.role).toBe('host');
    expect(ra.code).toBe('abcd'); // smaller peer label wins the epoch tie
    expect(rb.code).not.toBe('abcd');
    expect(a.s.view().error).toBeNull();
  });

  it('shows the version-mismatch message and ignores the peer', async () => {
    const rig = new Rig();
    const host = rig.addSide('host');
    const p = host.s.create();
    await rig.run(1700);
    await p;
    const name = roomName(host);
    const old = await rawPeer(rig, 'old', name);
    old.room.setPresence({ v: 1, role: 'G', n: 'OLD' }); // protocol v1: the car index meant something else
    await rig.run(300);
    expect(host.s.view().room?.notice).toContain('different game version');
    expect(host.s.view().room?.partner).toBeNull();
    expect(host.s.view().room?.canStart).toBe(true); // ignored: solo start still possible
    // a joiner facing a mismatched host
    const guest = rig.addSide('guest');
    const hostOld = await rawPeer(rig, 'oldhost', 'agr-zzz2');
    hostOld.room.setPresence({ v: 3, role: 'H', e: 1, g: { ph: 'lobby', id: 0, trk: 0, seed: 0, gp: '', d: [0, 0] } });
    const j = guest.s.join('zzz2');
    await rig.run(4500);
    await j;
    expect(guest.s.view().error).toContain('different game version');
  });
});

describe('race lifecycle (memory hub, scripted cars)', () => {
  it('runs the whole lifecycle with agreed results and a duel tally', async () => {
    const rig = new Rig();
    const host = rig.addSide('host');
    const guest = rig.addSide('guest');
    guest.speed = 58; // host wins
    await rig.pair(host, guest);
    host.s.selectTrack(2);
    await rig.run(200);
    await startRace(rig, host, guest, 'count');
    expect(host.starts).toHaveLength(1);
    expect(guest.starts).toHaveLength(1);
    expect(host.starts[0]).toMatchObject({ raceId: 1, isHost: true, localSlot: 6, partnerSlot: 7 });
    expect(guest.starts[0]).toMatchObject({ raceId: 1, isHost: false, localSlot: 7, partnerSlot: 6, seed: host.starts[0].seed, trackId: host.starts[0].trackId });
    expect(guest.starts[0].trackId).toBe('saltglass-3');
    await rig.until(() => rig.phaseOf(host) === 'results' && rig.phaseOf(guest) === 'results', 40000);
    expect(host.results).toHaveLength(1);
    expect(guest.results).toHaveLength(1);
    const hr = host.results[0];
    const gr = guest.results[0];
    expect(hr.rows.filter((r) => r.human).map((r) => [r.slot, r.timeMs])).toEqual(gr.rows.filter((r) => r.human).map((r) => [r.slot, r.timeMs]));
    expect(hr.rows[0].slot).toBe(6);
    expect(gr.rows.map((r) => r.slot)).toEqual(hr.rows.map((r) => r.slot));
    expect(gr.rows.find((r) => r.isLocal)?.slot).toBe(7);
    expect(hr.partner).not.toBeNull();
    expect(host.splits).toEqual([]);
    expect(guest.splits).toEqual([]);
    // both finish times were forced onto the other side
    expect(host.engine.calls.forceFinish.some(([slot]) => slot === 7)).toBe(true);
    expect(guest.engine.calls.forceFinish.some(([slot]) => slot === 6)).toBe(true);
    await rig.run(500);
    expect(host.s.view().room?.duel).toEqual([3, 0]);
    expect(guest.s.view().room?.duel).toEqual([0, 3]);
    // back to the lobby
    host.s.continueToLobby();
    await rig.run(500);
    expect(rig.phaseOf(host)).toBe('lobby');
    expect(rig.phaseOf(guest)).toBe('lobby');
    expect(guest.s.view().room?.meReady).toBe(false);
    // second race: ids move on and the tally accumulates
    guest.s.setReady(true);
    await rig.run(300);
    await startRace(rig, host, guest, 'count');
    expect(host.starts[1].raceId).toBe(2);
    expect(guest.starts[1].raceId).toBe(2);
  });

  it('survives lag 120 / jitter 40 / drop 5%, and the guest countdown error stays within lag + 40 ms', async () => {
    const rig = new Rig(7);
    rig.hub.setLink({ lag: 120, jitter: 40, drop: 0.05 });
    const host = rig.addSide('host');
    const guest = rig.addSide('guest');
    const p = host.s.create();
    await rig.run(2200);
    await p;
    const j = guest.s.join(host.s.view().room!.code);
    await rig.run(1500);
    await j;
    guest.s.setReady(true);
    await rig.run(800);
    host.s.start();
    const ok = await rig.until(() => host.results.length === 1 && guest.results.length === 1, 60000);
    expect(ok).toBe(true);
    expect(host.goAt).not.toBeNull();
    expect(guest.goAt).not.toBeNull();
    const err = Math.abs(guest.goAt! - host.goAt!);
    expect(err).toBeLessThanOrEqual(120 + 40);
    expect(host.splits).toEqual([]);
    expect(guest.splits).toEqual([]);
    expect(host.results[0].rows.map((r) => r.slot)).toEqual(guest.results[0].rows.map((r) => r.slot));
  });

  it('feeds remote cars: the guest sees the partner and the AI near their true positions', async () => {
    const rig = new Rig();
    rig.hub.setLink({ lag: 60, jitter: 20 });
    const host = rig.addSide('host');
    const guest = rig.addSide('guest');
    await rig.pair(host, guest);
    await startRace(rig, host, guest, 'race');
    await rig.run(4000);
    const hr = host.race!;
    const gr = guest.race!;
    expect(guest.engine.calls.setRemote).toBeGreaterThan(100);
    expect(Math.abs(gr.cars[6].s - hr.cars[6].s)).toBeLessThan(15); // partner
    for (let slot = 0; slot < 6; slot++) expect(Math.abs(gr.cars[slot].s - hr.cars[slot].s)).toBeLessThan(15); // AI
    expect(Math.abs(hr.cars[7].s - gr.cars[7].s)).toBeLessThan(15);
    expect(gr.cars[6].meter).toBe(hr.cars[6].meter);
    expect(host.s.view().room?.partner?.link).toBe('ok');
  });

  it('keeps presence writes under 20/s and every presence under 1 KiB', async () => {
    const rig = new Rig();
    const host = rig.addSide('host');
    const guest = rig.addSide('guest');
    await rig.pair(host, guest);
    const room = roomName(host);
    const sent0 = rig.hub.sent('host');
    const g0 = rig.hub.sent('guest');
    const t0 = rig.hub.now();
    host.s.start();
    let maxHost = 0;
    let maxGuest = 0;
    for (let i = 0; i < 2400; i++) {
      await rig.run(1000 / 60);
      maxHost = Math.max(maxHost, presenceBytes(rig.hub.presence('host', room)));
      maxGuest = Math.max(maxGuest, presenceBytes(rig.hub.presence('guest', room)));
      if (host.results.length && guest.results.length) break;
    }
    const secs = (rig.hub.now() - t0) / 1000;
    expect(host.results.length).toBe(1);
    expect((rig.hub.sent('host') - sent0) / secs).toBeLessThanOrEqual(20);
    expect((rig.hub.sent('guest') - g0) / secs).toBeLessThanOrEqual(20);
    expect(maxHost).toBeLessThan(1024);
    expect(maxGuest).toBeLessThan(1024);
    expect(maxHost).toBeGreaterThan(300); // the race really published ai + k + g
    expect(rig.hub.errors).toEqual([]);
  });

  it('host: partner did not load -> back to the lobby after 6 s with a notice', async () => {
    const rig = new Rig();
    const host = rig.addSide('host');
    const guest = rig.addSide('guest');
    guest.loadDelayMs = 999999;
    await rig.pair(host, guest);
    host.s.start();
    await rig.run(2000);
    expect(rig.phaseOf(host)).toBe('load');
    await rig.run(4500);
    expect(rig.phaseOf(host)).toBe('lobby');
    expect(host.s.view().room?.notice).toBe('Partner did not load');
    await rig.run(500);
    expect(rig.phaseOf(guest)).toBe('lobby');
  });

  it('host alone in the room can start a solo race', async () => {
    const rig = new Rig();
    const host = rig.addSide('host');
    const p = host.s.create();
    await rig.run(1700);
    await p;
    host.s.start();
    await rig.until(() => host.results.length === 1, 40000);
    expect(host.starts[0].partnerSlot).toBe(-1);
    expect(host.results[0].partner).toBeNull();
    expect(host.splits).toEqual([]);
  });

  it('a guest admitted during a race spectates until the next lobby', async () => {
    const rig = new Rig();
    const host = rig.addSide('host');
    const late = rig.addSide('late');
    const p = host.s.create();
    await rig.run(1700);
    await p;
    host.s.start();
    await rig.run(7000);
    expect(rig.phaseOf(host)).toBe('race');
    const code = host.s.view().room!.code;
    const j = late.s.join(code);
    await rig.run(1500);
    await j;
    expect(rig.phaseOf(late)).toBe('spectate');
    expect(late.starts).toHaveLength(0);
    await rig.until(() => rig.phaseOf(host) === 'results', 40000);
    await rig.run(300);
    expect(rig.phaseOf(late)).toBe('spectate');
    host.s.continueToLobby();
    await rig.run(500);
    expect(rig.phaseOf(late)).toBe('lobby');
  });
});

describe('finish validation (raw guest)', () => {
  async function setup(): Promise<{ rig: Rig; host: Side; raw: Raw; room: NetRoom; id: () => number }> {
    const rig = new Rig();
    const host = rig.addSide('host');
    const p = host.s.create();
    await rig.run(1700);
    await p;
    const raw = await rawPeer(rig, 'rawg', roomName(host));
    raw.room.setPresence(encodeRoomPresence({ role: 'G', e: 1, n: 'RAW', p: 2, c: 0, prog: 1, rdy: 1, sug: -1, ack: 0 }));
    await rig.run(400);
    expect(host.s.view().room?.canStart).toBe(true);
    host.s.start();
    await rig.run(100);
    raw.room.setPresence(encodeRoomPresence({ ack: 1 }));
    return { rig, host, raw, room: raw.room, id: () => 1 };
  }
  // The raw guest "drives" slot 7 along the host's clock.
  async function drive(rig: Rig, host: Side, raw: Raw, fn: (tMs: number) => { s: number } | null, until: (tMs: number) => boolean): Promise<void> {
    for (let i = 0; i < 3000; i++) {
      await rig.run(1000 / 60);
      const race = host.race;
      if (!race || race.phase === 'countdown' && rig.phaseOf(host) !== 'count') continue;
      const t = Math.round(race.timeMs);
      const st = fn(t);
      if (st && i % 4 === 0) {
        raw.room.setPresence(encodeRoomPresence({ k: { raceId: 1, tMs: t, s: st.s, x: 0, v: 50, flags: 0, meter: 20, orbs: 3, lap: 1, bestLapMs: -1 } }));
      }
      if (until(t)) return;
    }
  }

  it('clamps an impossibly fast finish up to the physical minimum', async () => {
    const { rig, host, raw } = await setup();
    const dist = 600;
    let fin = false;
    await drive(rig, host, raw, (t) => {
      const s = Math.max(0, t) * 0.06; // 60 m/s
      if (s >= dist && !fin) {
        fin = true;
        raw.room.setPresence(encodeRoomPresence({ fin: { raceId: 1, finishMs: 1500 } }));
      }
      return { s: Math.min(s, dist + 20) };
    }, (t) => host.engine.calls.forceFinish.length > 0 || t > 20000);
    expect(host.engine.calls.forceFinish).toHaveLength(1);
    const [slot, ms] = host.engine.calls.forceFinish[0];
    expect(slot).toBe(7);
    expect(ms).toBe(Math.round((dist / 110) * 1000)); // 5455
  });

  it('clamps a finish claimed in the future down to host time + 3000', async () => {
    const { rig, host, raw } = await setup();
    let fin = false;
    await drive(rig, host, raw, (t) => {
      const s = Math.max(0, t) * 0.058;
      if (s >= 590 && !fin) {
        fin = true;
        raw.room.setPresence(encodeRoomPresence({ fin: { raceId: 1, finishMs: 900000 } }));
      }
      return { s: Math.min(s, 640) };
    }, () => host.engine.calls.forceFinish.length > 0);
    const [, ms] = host.engine.calls.forceFinish[0];
    const hostNow = host.race!.timeMs;
    expect(ms).toBeLessThanOrEqual(hostNow + 3000);
    expect(ms).toBeGreaterThan(hostNow - 2000);
  });

  it('ignores a finish while the last accepted position is far from the line', async () => {
    const { rig, host, raw } = await setup();
    raw.room.setPresence(encodeRoomPresence({ fin: { raceId: 1, finishMs: 12000 } }));
    await drive(rig, host, raw, (t) => ({ s: Math.max(0, t) * 0.02 }), (t) => t > 8000);
    expect(host.engine.calls.forceFinish).toHaveLength(0);
  });

  it('ignores packets of another raceId, packets that are not newer, and clamps teleports', async () => {
    const { rig, host, raw } = await setup();
    await rig.until(() => rig.phaseOf(host) === 'race', 20000);
    await rig.run(500);
    const race = host.race!;
    raw.room.setPresence(encodeRoomPresence({ k: { raceId: 1, tMs: 1000, s: 50, x: 0, v: 40, flags: 0, meter: 10, orbs: 0, lap: 1, bestLapMs: -1 } }));
    await rig.run(200);
    const before = host.engine.calls.setRemote;
    raw.room.setPresence(encodeRoomPresence({ k: { raceId: 9, tMs: 2000, s: 90, x: 0, v: 40, flags: 0, meter: 10, orbs: 0, lap: 1, bestLapMs: -1 } }));
    await rig.run(100);
    raw.room.setPresence(encodeRoomPresence({ k: { raceId: 1, tMs: 900, s: 5000, x: 0, v: 40, flags: 0, meter: 10, orbs: 0, lap: 1, bestLapMs: -1 } }));
    await rig.run(100);
    expect(race.cars[7].s).toBeLessThan(150);
    expect(host.engine.calls.setRemote).toBeGreaterThanOrEqual(before);
    // teleport forward: clamped by MAX_PLAUSIBLE_SPEED * dt * 1.5 + 10
    raw.room.setPresence(encodeRoomPresence({ k: { raceId: 1, tMs: 1500, s: 5000, x: 9, v: 999, flags: 0, meter: 900, orbs: 0, lap: 1, bestLapMs: -1 } }));
    await rig.run(700);
    expect(race.cars[7].s).toBeLessThan(400);
    expect(race.cars[7].x).toBeLessThanOrEqual(2.5);
    expect(race.cars[7].v).toBeLessThanOrEqual(110);
    expect(race.cars[7].meter).toBeLessThanOrEqual(100);
  });
});

describe('link loss, takeover and promotion', () => {
  it('promotes the guest after 3 s when the host vanishes in the lobby', async () => {
    const rig = new Rig();
    const host = rig.addSide('host');
    const guest = rig.addSide('guest');
    const code = await rig.pair(host, guest);
    rig.hub.kill('host');
    host.dead = true;
    await rig.run(2000);
    expect(guest.s.view().room?.role).toBe('guest');
    await rig.run(1500);
    const v = guest.s.view().room!;
    expect(v.role).toBe('host');
    expect(v.code).toBe(code);
    expect(v.phase).toBe('lobby');
    expect(v.notice).toContain('now hosting');
    expect(guest.s.view().room?.canStart).toBe(true);
    const spy = rig.addSide('spy');
    await rig.run(300);
    expect(spy.s.view().openGames.map((g) => g.code)).toEqual([code]);
    const g = rig.hub.presence('guest', 'agr-' + code) as { e?: number; role?: string };
    expect(g.role).toBe('H');
    expect(g.e).toBe(2);
  });

  it('the old host comes back with a lower epoch and becomes the guest', async () => {
    const rig = new Rig();
    const host = rig.addSide('host');
    const guest = rig.addSide('guest');
    await rig.pair(host, guest);
    rig.hub.evict('host');
    await rig.run(4000);
    expect(guest.s.view().room?.role).toBe('host');
    rig.hub.reconnect('host');
    await rig.run(1500);
    expect(host.s.view().room?.role).toBe('guest');
    expect(guest.s.view().room?.role).toBe('host');
    expect(guest.s.view().room?.partner?.nick).toBe('HOST'); // re-admitted
    expect(host.s.view().room?.partner?.nick).toBe('GUEST');
    expect(host.s.view().room?.phase).toBe('lobby');
  });

  it('promotes during load when the host dies, back in the lobby', async () => {
    const rig = new Rig();
    const host = rig.addSide('host');
    const guest = rig.addSide('guest');
    host.loadDelayMs = 999999;
    await rig.pair(host, guest);
    host.s.start();
    await rig.run(800);
    expect(rig.phaseOf(guest)).toBe('load');
    rig.hub.kill('host');
    host.dead = true;
    await rig.run(3800);
    expect(guest.s.view().room?.role).toBe('host');
    expect(rig.phaseOf(guest)).toBe('lobby');
  });

  it('host loss mid-race: the guest splits, adopts the AI, finishes alone and is promoted afterwards', async () => {
    const rig = new Rig();
    const host = rig.addSide('host');
    const guest = rig.addSide('guest');
    await rig.pair(host, guest);
    await startRace(rig, host, guest, 'race');
    await rig.run(2000);
    rig.hub.kill('host');
    host.dead = true;
    await rig.run(500);
    expect(guest.splits).toEqual(['host-lost']);
    expect(guest.engine.calls.drop).toEqual([6]);
    expect(guest.engine.calls.adopt).toEqual([[0, 1, 2, 3, 4, 5]]);
    expect(guest.s.view().room?.partner?.link).toBe('lost');
    expect(guest.s.view().room?.notice).toBe('Partner disconnected - finishing solo');
    await rig.until(() => guest.results.length === 1, 40000);
    expect(guest.results[0].partner).toBeNull();
    expect(guest.results[0].rows.find((r) => r.isLocal)?.timeMs).toBeGreaterThan(0);
    expect(rig.phaseOf(guest)).toBe('results');
    await rig.run(3500);
    expect(guest.s.view().room?.role).toBe('host'); // promoted from results
    expect(rig.phaseOf(guest)).toBe('results');
    guest.s.continueToLobby();
    await rig.run(300);
    expect(rig.phaseOf(guest)).toBe('lobby');
  });

  it('guest loss mid-race: the host splits, drops the car, finishes and frees the seat', async () => {
    const rig = new Rig();
    const host = rig.addSide('host');
    const guest = rig.addSide('guest');
    const spy = rig.addSide('spy');
    await rig.pair(host, guest);
    await startRace(rig, host, guest, 'race');
    await rig.run(2000);
    rig.hub.kill('guest');
    guest.dead = true;
    await rig.run(500);
    expect(host.splits).toEqual(['partner-lost']);
    expect(host.engine.calls.drop).toEqual([7]);
    expect(host.engine.calls.adopt).toEqual([]);
    expect(host.s.view().room?.notice).toBe('Partner disconnected - finishing solo');
    await rig.until(() => host.results.length === 1, 40000);
    expect(host.results[0].partner).toBeNull();
    expect(host.s.view().room?.duel).toEqual([0, 0]);
    host.s.continueToLobby();
    await rig.run(500);
    expect(rig.phaseOf(host)).toBe('lobby');
    expect(host.s.view().room?.partner).toBeNull();
    expect(spy.s.view().openGames).toHaveLength(1); // open again
  });

  it('a silent partner goes weak after 1.5 s and lost after 5 s', async () => {
    const rig = new Rig();
    const host = rig.addSide('host');
    const guest = rig.addSide('guest');
    await rig.pair(host, guest);
    await startRace(rig, host, guest, 'race');
    await rig.run(1000);
    rig.hub.disconnect('guest');
    guest.frozen = true;
    await rig.run(2000);
    expect(host.s.view().room?.partner?.link).toBe('weak');
    expect(host.splits).toEqual([]);
    await rig.run(3500);
    expect(host.s.view().room?.partner?.link).toBe('lost');
    expect(host.splits).toEqual(['partner-lost']);
  });

  it('a short silence recovers to ok without a split', async () => {
    const rig = new Rig();
    const host = rig.addSide('host');
    const guest = rig.addSide('guest');
    await rig.pair(host, guest);
    await startRace(rig, host, guest, 'race');
    await rig.run(500);
    rig.hub.disconnect('guest');
    await rig.run(2500);
    expect(host.s.view().room?.partner?.link).toBe('weak');
    rig.hub.reconnect('guest');
    await rig.run(600);
    expect(host.s.view().room?.partner?.link).toBe('ok');
    expect(host.splits).toEqual([]);
    expect(guest.splits).toEqual([]);
  });

  it('a partner that declares solo for this race causes a split on our side', async () => {
    const rig = new Rig();
    const host = rig.addSide('host');
    const guest = rig.addSide('guest');
    await rig.pair(host, guest);
    await startRace(rig, host, guest, 'race');
    rig.hub.presence('guest', roomName(host));
    // the guest's own session never declares; emulate a declaration through the room
    const room = await guest.t.join(roomName(host));
    room.setPresence({ solo: 1 });
    await rig.run(400);
    expect(host.splits).toEqual(['partner-lost']);
  });
});

describe('garbage', () => {
  it('survives random presence from a hostile peer in the lobby and the room', async () => {
    const rig = new Rig();
    const host = rig.addSide('host');
    const guest = rig.addSide('guest');
    await rig.pair(host, guest);
    const room = roomName(host);
    vi.spyOn(console, 'error').mockImplementation(() => {}); // oversize junk is rejected by the hub, as it would be by the platform
    const evil = await rawPeer(rig, 'evil', room);
    let seed = 12345;
    const rnd = (): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const junk = (d = 0): unknown => {
      const r = rnd();
      if (r < 0.15) return Math.floor(rnd() * 1e6) - 5e5;
      if (r < 0.25) return rnd() * 1e308;
      if (r < 0.32) return 'x'.repeat(Math.floor(rnd() * 40)) + '\u0000​';
      if (r < 0.38) return null;
      if (r < 0.43) return true;
      if (r < 0.48) return -0;
      if (r < 0.7 && d < 3) return Array.from({ length: Math.floor(rnd() * 26) }, () => junk(d + 1));
      if (d < 3) {
        const o: Record<string, unknown> = {};
        for (const k of ['v', 'role', 'e', 'n', 'p', 'c', 'prog', 'rdy', 'sug', 'ack', 'k', 'fin', 'solo', 'g', 'ai', 'res', 'ag', 'ph', 'id', 'trk', 'gp', 'd', 'seed']) if (rnd() < 0.4) o[k] = junk(d + 1);
        return o;
      }
      return 'z';
    };
    host.s.selectTrack(1);
    for (let i = 0; i < 300; i++) {
      const base = encodeRoomPresence({ role: rnd() < 0.5 ? 'G' : 'H', e: 1 + Math.floor(rnd() * 3), n: 'EVIL', k: { raceId: 1, tMs: i * 10, s: rnd() * 100, x: rnd(), v: 40, flags: 0, meter: 1, orbs: 1, lap: 1, bestLapMs: -1 } });
      const patch: Record<string, unknown> = {};
      for (const k of Object.keys(base)) patch[k] = rnd() < 0.6 ? base[k] : junk();
      patch['g'] = rnd() < 0.5 ? junk() : { ph: ['lobby', 'load', 'count', 'race', 'results', 'x'][Math.floor(rnd() * 6)], id: junk(), trk: junk(), seed: junk(), gp: junk(), d: junk() };
      evil.room.setPresence(patch);
      evil.t.lobby.setPresence({ ag: junk() });
      await rig.run(40);
      if (rnd() < 0.1) host.s.setReady(rnd() < 0.5);
    }
    for (const side of [host, guest]) {
      const json = JSON.stringify(side.s.view());
      expect(json).not.toContain('NaN');
      const v = side.s.view();
      expect(['lobby', 'load', 'count', 'race', 'results', 'spectate']).toContain(v.room?.phase ?? 'lobby');
      for (const g of v.openGames) expect(g.code).toMatch(/^[a-z0-9]{4}$/);
    }
  });

  it('parseRoomPresence over random JSON never throws or yields non-finite numbers', () => {
    let seed = 99;
    const rnd = (): number => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      return seed / 4294967296;
    };
    const walk = (v: unknown, bad: string[]): void => {
      if (typeof v === 'number' && !Number.isFinite(v)) bad.push('nan');
      else if (Array.isArray(v)) v.forEach((x) => walk(x, bad));
      else if (v && typeof v === 'object') Object.values(v).forEach((x) => walk(x, bad));
    };
    const gen = (d: number): unknown => {
      const r = rnd();
      if (r < 0.2) return (rnd() - 0.5) * 1e12;
      if (r < 0.3) return [1e308, -1e308, 0, -0, 5e-324][Math.floor(rnd() * 5)];
      if (r < 0.4) return 'abc\u0001‮' + Math.floor(rnd() * 99);
      if (r < 0.45) return null;
      if (d < 4 && r < 0.7) return Array.from({ length: [0, 2, 10, 24, 8][Math.floor(rnd() * 5)] }, () => gen(d + 1));
      if (d < 4) {
        const o: Record<string, unknown> = { v: 2, role: rnd() < 0.8 ? 'H' : 'x' };
        for (const k of ['e', 'n', 'p', 'c', 'prog', 'rdy', 'sug', 'ack', 'k', 'fin', 'solo', 'g', 'ai', 'res']) if (rnd() < 0.7) o[k] = gen(d + 1);
        return o;
      }
      return rnd() < 0.5;
    };
    for (let i = 0; i < 4000; i++) {
      const raw = JSON.parse(JSON.stringify(gen(0)) ?? 'null') as unknown;
      const m = parseRoomPresence(raw);
      const bad: string[] = [];
      walk(m, bad);
      expect(bad).toEqual([]);
      if (m) {
        expect(m.n.length).toBeLessThanOrEqual(48);
        expect(m.k === null || (m.k.x >= -2.5 && m.k.x <= 2.5 && m.k.v >= 0 && m.k.v <= 110)).toBe(true);
      }
    }
    expect(parseRoomPresence(JSON.parse('{"v":2,"role":"H","__proto__":{"x":1},"g":{"ph":"race","id":1,"trk":2,"seed":3,"gp":"","d":[0,0]}}'))).not.toBeNull();
  });
});

describe('pure helpers', () => {
  it('duelPoints: ahead +3, orbs +1, best lap +1, only when both finished', () => {
    expect(duelPoints({ timeMs: 100, orbs: 5, bestLapMs: 50 }, { timeMs: 200, orbs: 4, bestLapMs: 60 })).toEqual([5, 0]);
    expect(duelPoints({ timeMs: 300, orbs: 5, bestLapMs: 70 }, { timeMs: 200, orbs: 5, bestLapMs: 60 })).toEqual([0, 4]);
    expect(duelPoints({ timeMs: 200, orbs: 5, bestLapMs: 60 }, { timeMs: 200, orbs: 5, bestLapMs: 60 })).toEqual([0, 0]);
    expect(duelPoints({ timeMs: -1, orbs: 9, bestLapMs: 1 }, { timeMs: 200, orbs: 1, bestLapMs: 60 })).toEqual([0, 0]);
  });
  it('buildGuestRows adopts the host order and substitutes our own time on a >100 ms mismatch', () => {
    const rows: FinalRow[] = [0, 1, 2].map((slot) => ({ slot, name: 'N' + slot, carId: 'ember', paint: 0, human: slot > 0, isLocal: slot === 2, isPartner: slot === 1, place: slot + 1, timeMs: -1 }));
    const res = { id: 1, o: [[1, 50000], [2, 52000], [0, -1]] as [number, number][], orb: [0, 0] as [number, number], bl: [-1, -1] as [number, number] };
    const out = buildGuestRows({ ...res, o: res.o.slice() }, rows, 2, 52050);
    expect(out.map((r) => [r.slot, r.timeMs, r.place])).toEqual([[1, 50000, 1], [2, 52000, 2], [0, -1, 3]]); // within 100 ms: host value kept
    const out2 = buildGuestRows({ ...res, o: res.o.slice() }, rows, 2, 49000);
    expect(out2.map((r) => [r.slot, r.timeMs, r.place])).toEqual([[2, 49000, 1], [1, 50000, 2], [0, -1, 3]]);
    const unknown = buildGuestRows({ ...res, o: [[7, 1], ...res.o.slice(1)] }, rows, 2, 52000);
    expect(unknown).toHaveLength(3);
  });
  it('fake race helpers are consistent', () => {
    const e = makeFakeEngine();
    const info = { raceId: 1, trackId: 'saltglass-1' as const, seed: 1, ...e.buildEntries({ trackId: 'saltglass-1', seed: 1, mode: 'coop', humans: [{ carId: 'ember', paint: 0, name: 'A', isLocal: true }, { carId: 'ember', paint: 0, name: 'B', isLocal: false }], raceId: 1, localIsHost: true }), isHost: true };
    const race = makeFakeRace(info);
    for (let i = 0; i < 300; i++) stepFake(race, 60);
    expect(race.phase).toBe('racing');
  });
});

describe('guest against a scripted host (raw)', () => {
  const gOf = (ph: string): never => ({ ph, id: 1, trk: 0, seed: 77, gp: 'guest', d: [0, 0] }) as never;

  /** A raw "host" that drives the protocol by hand, so the guest's own rules can be observed in isolation. */
  async function setup(sendK = true): Promise<{ rig: Rig; guest: Side; raw: Raw; begin: (t0: number) => void; step: (ms: number) => Promise<void> }> {
    const rig = new Rig();
    const guest = rig.addSide('guest');
    const raw = await rawPeer(rig, 'rawhost', 'agr-hhhh');
    raw.room.setPresence(encodeRoomPresence({ role: 'H', e: 1, n: 'RAWHOST', p: 3, c: 1, prog: 1, rdy: 0, sug: -1, ack: 0, g: { ph: 'lobby', id: 0, trk: 0, seed: 77, gp: 'guest', d: [0, 0] } }));
    const j = guest.s.join('hhhh');
    await rig.run(1500);
    await j;
    expect(guest.s.view().room?.role).toBe('guest');
    raw.room.setPresence(encodeRoomPresence({ g: gOf('load') }));
    await rig.run(300);
    expect(rig.phaseOf(guest)).toBe('load');
    expect(rig.hub.presence('guest', 'agr-hhhh')['ack']).toBe(1);
    let hostT = -4000;
    let started = false;
    let n = 0;
    return {
      rig,
      guest,
      raw,
      begin: (t0: number): void => {
        hostT = t0;
        started = true;
      },
      step: async (ms: number): Promise<void> => {
        for (let i = 0; i < Math.round((ms * 60) / 1000); i++) {
          await rig.run(1000 / 60);
          if (!started) continue;
          hostT += 1000 / 60;
          if (n++ % 4 === 0 && sendK) {
            const s = Math.min(Math.max(0, hostT) * 0.06, 620);
            raw.room.setPresence(encodeRoomPresence({ k: { raceId: 1, tMs: Math.round(hostT), s, x: 0, v: 60, flags: 0, meter: 40, orbs: 4, lap: 1, bestLapMs: 9000 }, ...(s >= 600 ? { fin: { raceId: 1, finishMs: Math.round(hostT) } } : {}) }));
          }
        }
      },
    };
  }

  it('countdown clock: free-runs from first sight of count when no host packet ever arrives', async () => {
    const { rig, guest, raw } = await setup(false);
    raw.room.setPresence(encodeRoomPresence({ g: gOf('count') }));
    const t0 = rig.hub.now();
    await rig.until(() => guest.goAt !== null, 8000);
    expect(guest.goAt! - t0).toBeGreaterThan(3800);
    expect(guest.goAt! - t0).toBeLessThan(4300);
  });

  it('countdown clock: adopts the host clock when the host is already 1500 ms into its countdown', async () => {
    const { rig, guest, raw, begin, step } = await setup();
    raw.room.setPresence(encodeRoomPresence({ g: gOf('count') }));
    begin(-2500); // the host's own clock reads -2500 when the first packet leaves
    const t0 = rig.hub.now();
    await step(4000);
    expect(guest.goAt).not.toBeNull();
    expect(guest.goAt! - t0).toBeGreaterThan(2400); // GO after the remaining 2500 ms, not 4000
    expect(guest.goAt! - t0).toBeLessThan(2700);
  });

  it('is not thrown out as "game full" while its own race runs and the host briefly lists another peer', async () => {
    const { rig, guest, raw, begin, step } = await setup();
    raw.room.setPresence(encodeRoomPresence({ g: gOf('count') }));
    begin(-4000);
    await step(2500);
    raw.room.setPresence(encodeRoomPresence({ g: { ph: 'race', id: 1, trk: 0, seed: 77, gp: 'agr-stale', d: [0, 0] } }));
    await rig.run(800);
    expect(guest.s.view().status).toBe('in-room');
    expect(guest.s.view().error).toBeNull();
    raw.room.setPresence(encodeRoomPresence({ g: gOf('race') })); // re-admitted under the new label
    await rig.run(300);
    expect(guest.s.view().status).toBe('in-room');
    expect(rig.phaseOf(guest)).toBe('race');
  });

  it('falls back to its own results 10 s after finishing when the host never publishes res', async () => {
    const { rig, guest, raw, begin, step } = await setup();
    raw.room.setPresence(encodeRoomPresence({ g: gOf('count') }));
    begin(-4000);
    await step(2500);
    raw.room.setPresence(encodeRoomPresence({ g: gOf('race') }));
    await rig.until(() => guest.race?.phase === 'done', 1);
    for (let i = 0; i < 60 && guest.race!.phase !== 'done'; i++) await step(1000);
    expect(guest.race!.phase).toBe('done');
    expect(guest.results).toHaveLength(0);
    const doneAt = rig.hub.now();
    await step(9000);
    expect(guest.results).toHaveLength(0);
    expect(rig.phaseOf(guest)).toBe('race');
    await step(1500);
    expect(guest.results).toHaveLength(1);
    expect(rig.hub.now() - doneAt).toBeGreaterThanOrEqual(10000);
    expect(guest.results[0].partner).toEqual({ orbs: 4, bestLapMs: 9000 });
    expect(rig.phaseOf(guest)).toBe('results');
    expect(guest.splits).toEqual([]);
  });

  it('adopts the host res when it arrives, and keeps its own time on a >100 ms disagreement', async () => {
    const { guest, raw, begin, step } = await setup();
    raw.room.setPresence(encodeRoomPresence({ g: gOf('count') }));
    begin(-4000);
    await step(2500);
    raw.room.setPresence(encodeRoomPresence({ g: gOf('race') }));
    for (let i = 0; i < 60 && guest.race!.phase !== 'done'; i++) await step(1000);
    expect(guest.race!.phase).toBe('done');
    const own = Math.round(guest.race!.cars[7].finishMs);
    // the host claims a very different time for the guest and puts it behind the partner
    raw.room.setPresence(
      encodeRoomPresence({
        g: { ph: 'results', id: 1, trk: 0, seed: 77, gp: 'guest', d: [3, 0] },
        res: { id: 1, o: [[6, 11000], [7, own + 900], [0, -1], [1, -1], [2, -1], [3, -1], [4, -1], [5, -1]], orb: [4, 2], bl: [9000, 8000] },
      }),
    );
    await step(500);
    expect(guest.results).toHaveLength(1);
    const rows = guest.results[0].rows;
    const mine = rows.find((r) => r.isLocal)!;
    expect(mine.timeMs).toBe(own);
    expect(guest.results[0].partner).toEqual({ orbs: 4, bestLapMs: 9000 });
    expect(rows.map((r) => r.place)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(rows.filter((r) => r.timeMs >= 0).map((r) => r.timeMs)).toEqual([...rows.filter((r) => r.timeMs >= 0).map((r) => r.timeMs)].sort((a, b) => a - b));
    expect(guest.s.view().room?.duel).toEqual([0, 3]);
  });
});

describe('reactions (rx presence field)', () => {
  async function pairUp(): Promise<{ rig: Rig; host: Side; guest: Side; got: { h: [string, number][]; g: [string, number][] } }> {
    const rig = new Rig(7);
    const host = rig.addSide('host');
    const guest = rig.addSide('guest');
    await rig.pair(host, guest);
    const got = { h: [] as [string, number][], g: [] as [string, number][] };
    host.s.onReaction((f, k) => got.h.push([f, k]));
    guest.s.onReaction((f, k) => got.g.push([f, k]));
    return { rig, host, guest, got };
  }

  it('delivers a send to the partner once and echoes it to me', async () => {
    const { rig, host, guest, got } = await pairUp();
    expect(host.s.sendReaction(2)).toBe(true);
    await rig.run(600);
    expect(got.h).toEqual([['me', 2]]);
    expect(got.g).toEqual([['partner', 2]]);
    await rig.run(3000); // re-assertions and refreshes never replay it
    expect(got.g).toHaveLength(1);
    expect(guest.s.sendReaction(0)).toBe(true);
    await rig.run(600);
    expect(got.h).toEqual([['me', 2], ['partner', 0]]);
    expect(got.g).toEqual([['partner', 2], ['me', 0]]);
  });

  it('rate limits local sends to one per 1.2 s and ignores bad kinds', async () => {
    const { rig, host, got } = await pairUp();
    expect(host.s.sendReaction(1)).toBe(true);
    expect(host.s.sendReaction(2)).toBe(false);
    await rig.run(1000);
    expect(host.s.sendReaction(2)).toBe(false);
    await rig.run(300);
    expect(host.s.sendReaction(5)).toBe(false);
    expect(host.s.sendReaction(-1)).toBe(false);
    expect(host.s.sendReaction(1.5)).toBe(false);
    expect(host.s.sendReaction(Number.NaN)).toBe(false);
    expect(host.s.sendReaction(2)).toBe(true);
    await rig.run(600);
    expect(got.h.map((e) => e[1])).toEqual([1, 2]);
  });

  it('does not send outside a room', () => {
    const rig = new Rig();
    const a = rig.addSide('a');
    expect(a.s.sendReaction(1)).toBe(false);
  });

  it('coalesced sends fire once for the latest seq and never twice', async () => {
    const rig = new Rig(3);
    const host = rig.addSide('host');
    const code0 = host.s.create();
    await rig.run(1700);
    await code0;
    const raw = await rawPeer(rig, 'raw', roomName(host));
    const base = { ...encodeRoomPresence({ role: 'G', n: 'RAW', p: 1, c: 0, prog: 7, rdy: 1, sug: -1, ack: 0, solo: 0 }) };
    raw.room.setPresence(base);
    await rig.run(1000);
    const got: [string, number][] = [];
    host.s.onReaction((f, k) => got.push([f, k]));
    // seq jumps 0 -> 5 (intermediate values coalesced away)
    raw.room.setPresence({ rx: [5, 3] });
    await rig.run(1000);
    expect(host.s.view().room?.partner?.nick).toBe('RAW');
    expect(got).toEqual([['partner', 3]]);
    raw.room.setPresence({ rx: [5, 3] });
    raw.room.setPresence({ ...base });
    await rig.run(1000);
    expect(got).toHaveLength(1);
    raw.room.setPresence({ rx: [6, 1] });
    raw.room.setPresence({ rx: [9, 4] });
    await rig.run(1000);
    expect(got).toEqual([['partner', 3], ['partner', 4]]);
  });

  it('a reset (smaller seq) is new, and a re-join starts fresh', async () => {
    const rig = new Rig(4);
    const host = rig.addSide('host');
    const p = host.s.create();
    await rig.run(1700);
    await p;
    const raw = await rawPeer(rig, 'raw', roomName(host));
    const base = encodeRoomPresence({ role: 'G', n: 'RAW', p: 1, c: 0, prog: 7, rdy: 1, sug: -1, ack: 0, solo: 0 });
    raw.room.setPresence(base);
    await rig.run(1000);
    const got: number[] = [];
    host.s.onReaction((f, k) => f === 'partner' && got.push(k));
    raw.room.setPresence({ rx: [40, 1] });
    await rig.run(500);
    raw.room.setPresence({ rx: [2, 2] });
    await rig.run(500);
    expect(got).toEqual([1, 2]);
    raw.room.leave();
    await rig.run(500);
    const raw2 = await rawPeer(rig, 'raw2', roomName(host));
    raw2.room.setPresence({ ...base });
    await rig.run(1000);
    raw2.room.setPresence({ rx: [1, 4] }); // seq 1 is below the old peer's 2: still new after a re-join
    await rig.run(500);
    expect(got).toEqual([1, 2, 4]);
  });

  it('a peer that first appears with an old rx does not replay it', async () => {
    const rig = new Rig(5);
    const host = rig.addSide('host');
    const p = host.s.create();
    await rig.run(1700);
    await p;
    const got: number[] = [];
    host.s.onReaction((f, k) => f === 'partner' && got.push(k));
    const raw = await rawPeer(rig, 'raw', roomName(host));
    raw.room.setPresence({ ...encodeRoomPresence({ role: 'G', n: 'RAW', p: 1, c: 0, prog: 7, rdy: 1, sug: -1, ack: 0, solo: 0 }), rx: [9, 1] });
    await rig.run(1500);
    expect(host.s.view().room?.partner?.nick).toBe('RAW');
    expect(got).toEqual([]);
  });

  it('garbage rx is ignored without throwing', async () => {
    const { rig, host, guest, got } = await pairUp();
    void host;
    void guest;
    const raw = await rawPeer(rig, 'raw', roomName(host));
    raw.room.setPresence({ rx: 'x' });
    raw.room.setPresence({ rx: [1, 2, 3] });
    await rig.run(500);
    expect(got.h).toEqual([]);
    expect(got.g).toEqual([]);
  });
});
