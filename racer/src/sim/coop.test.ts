// WS10 task 5 (PLAN 5.11): co-op end to end at the logic level. Two full stacks (real engine, ai and session) over one
// MemoryHub with lag 80 / jitter 30 / drop 3 %. Both human cars run on botInput. Laps are overridden to keep it fast.
import { describe, expect, it } from 'vitest';
import { CoopRig, outcomeOf } from './coopRig';

const LAG = 80;
const LAPS = 2;

async function setup(seed: number) {
  const rig = new CoopRig({ seed, lag: LAG, jitter: 30, drop: 0.03, laps: LAPS });
  const host = rig.addStack('host', 'HOSTY', 'ember');
  const guest = rig.addStack('guest', 'GUESTY', 'ember');
  await rig.pair(host, guest, 'saltglass-1');
  expect(host.s.view().room?.canStart).toBe(true);
  expect(await rig.start(host, guest)).toBe(true);
  return { rig, host, guest };
}

describe('co-op over a lossy link', () => {
  it.each([11, 21, 31, 41, 51])('both finish with identical stars, teamPlace and badge, mirrored duel, GO within lag + 40 ms (hub seed %i)', async (seed) => {
    const { rig, host, guest } = await setup(seed);
    const done = await rig.until(() => host.results.length === 1 && guest.results.length === 1, 120000);
    expect(done).toBe(true);
    expect(host.splits).toEqual([]);
    expect(guest.splits).toEqual([]);

    const ho = outcomeOf(host);
    const go = outcomeOf(guest);
    expect(ho.mode).toBe('coop');
    expect(go.mode).toBe('coop');
    for (const [st, o] of [[host, ho], [guest, go]] as const) {
      const me = o.rows.find((r) => r.isLocal)!;
      const pal = o.rows.find((r) => r.isPartner)!;
      expect(me.timeMs, `${st.id} own finish`).toBeGreaterThan(0);
      expect(pal.timeMs, `${st.id} partner finish`).toBeGreaterThan(0);
      expect(me.slot).toBe(st.info!.localSlot);
      expect(pal.slot).toBe(st.info!.partnerSlot);
    }
    expect(ho.stars).toBe(go.stars);
    expect(ho.teamPlace).toBe(go.teamPlace);
    expect(ho.badge).toBe(go.badge);
    expect(ho.tandem).toBe(go.tandem);
    expect(ho.orbsTotal).toBe(go.orbsTotal);
    expect(ho.duel).not.toBeNull();
    expect(go.duel).not.toBeNull();
    expect(ho.duel!.me).toBe(go.duel!.partner);
    expect(ho.duel!.partner).toBe(go.duel!.me);
    // the session view shows the same running duel totals, mirrored
    const hd = host.s.view().room!.duel;
    const gd = guest.s.view().room!.duel;
    expect(hd[0]).toBe(gd[1]);
    expect(hd[1]).toBe(gd[0]);
    // both boards agree on every human finish time (forced onto the other side)
    const humanTimes = (o: typeof ho) => o.rows.filter((r) => r.human).map((r) => [r.slot, Math.round(r.timeMs)]).sort();
    expect(humanTimes(go)).toEqual(humanTimes(ho));

    // GO: the guest's countdown is slaved to the host clock
    expect(host.goAt).not.toBeNull();
    expect(guest.goAt).not.toBeNull();
    const delta = Math.abs(guest.goAt! - host.goAt!);
    console.log(`COOP GO skew ${delta.toFixed(1)} ms; stars ${ho.stars}, teamPlace ${ho.teamPlace}, duel ${ho.duel!.me}-${ho.duel!.partner}, host ${ho.place}, guest ${go.place}`);
    expect(delta).toBeLessThanOrEqual(LAG + 40);
    // after results the host can return to the lobby together
    host.s.continueToLobby();
    await rig.run(1500);
    expect(rig.phaseOf(host)).toBe('lobby');
    expect(rig.phaseOf(guest)).toBe('lobby');
  }, 60000);

  it.each([12, 22, 32])('host killed at 40 %% of the distance: the guest adopts the field and finishes coop-split (hub seed %i)', async (seed) => {
    const { rig, host, guest } = await setup(seed);
    expect(await rig.until(() => rig.progress(host) >= 0.4 && rig.progress(guest) >= 0.3, 60000)).toBe(true);
    rig.kill(host);
    expect(await rig.until(() => guest.results.length === 1, 120000)).toBe(true);
    expect(guest.splits).toEqual(['host-lost']);
    const o = outcomeOf(guest);
    expect(o.mode).toBe('coop-split');
    expect(o.timeMs).toBeGreaterThan(0);
    expect(o.duel).toBeNull();
    expect(o.stars).toBeGreaterThanOrEqual(0);
    const me = o.rows.find((r) => r.isLocal)!;
    expect(me.timeMs).toBeGreaterThan(0);
    // the guest now owns the AI field: every AI car moved on after the kill
    const race = guest.race!;
    expect(race.cars.filter((c) => c.kind === 1 /* Ai */ && c.owned).length).toBe(6);
    expect(rig.phaseOf(guest)).toBe('results');
  }, 60000);

  it.each([13, 23, 33])('guest killed at 40 %% of the distance: the host drops the car and finishes coop-split (hub seed %i)', async (seed) => {
    const { rig, host, guest } = await setup(seed);
    expect(await rig.until(() => rig.progress(guest) >= 0.4 && rig.progress(host) >= 0.3, 60000)).toBe(true);
    rig.kill(guest);
    expect(await rig.until(() => host.results.length === 1, 120000)).toBe(true);
    expect(host.splits).toEqual(['partner-lost']);
    const o = outcomeOf(host);
    expect(o.mode).toBe('coop-split');
    expect(o.timeMs).toBeGreaterThan(0);
    expect(o.duel).toBeNull();
    const partnerRow = o.rows.find((r) => r.isPartner)!;
    expect(partnerRow.timeMs).toBe(-1); // never finished, scored as DNF
    expect(rig.phaseOf(host)).toBe('results');
  }, 60000);
});
