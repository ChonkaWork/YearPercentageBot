import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { lampOf, newCampaign, withResult } from '../src/content/nights.ts';
import type { GameState, Intent } from '../src/shared/types.ts';
import { CAMPAIGN_BAD_FILE, CAMPAIGN_FILE, CampaignStore } from './campaign.ts';
import { Rooms } from './rooms.ts';
import { RoomStore } from './store.ts';
import { driveFake, FakeClient } from './testkit.ts';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'museum-campaign-')); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const quiet = (): void => {};
const onDisk = () => JSON.parse(readFileSync(join(dir, CAMPAIGN_FILE), 'utf8')) as { v: number; campaign: ReturnType<typeof newCampaign> };
const intent = (c: FakeClient, i: Intent): void => c.send({ t: 'intent', intent: i });

function hub(clock = { t: 1_000_000 }) {
  const store = new RoomStore(dir, { now: () => clock.t });
  const campaign = new CampaignStore(dir, quiet);
  const rooms = new Rooms({ store, campaign, now: () => clock.t, seed: 7 });
  return { rooms, store, campaign, tick: () => { clock.t += 100; } };
}
function pair(rooms: Rooms): [FakeClient, FakeClient] {
  const a = new FakeClient(rooms);
  a.send({ t: 'create', name: 'Аня' });
  a.view();
  const b = new FakeClient(rooms);
  b.send({ t: 'join', code: a.code, name: 'Богдан' });
  b.view();
  return [a, b];
}

describe('the campaign of the hub', () => {
  it('a night won in one room is in the file, in the next room, and in a room waiting in its setup', () => {
    const h = hub();
    const waiting = pair(h.rooms);
    const winners = pair(h.rooms);
    intent(winners[0], { t: 'level', level: 'easy' });
    expect(existsSync(join(dir, CAMPAIGN_FILE))).toBe(false);
    intent(waiting[0], { t: 'night', night: 2 });
    expect(waiting[0].lastRejected()).toBe('locked');
    driveFake(winners, Infinity, h.tick);
    expect(winners[0].view()!.game!.phase).toBe('won');
    expect(onDisk().v).toBe(1);
    expect(lampOf(onDisk().campaign, 1)).toBeGreaterThan(0);           // at once, no debounce
    for (const c of waiting) expect(c.view()!.game!.campaign).toEqual(onDisk().campaign);
    intent(waiting[0], { t: 'night', night: 2 });
    expect(waiting[0].view()!.game!.setup.night).toBe(2);
    const next = pair(h.rooms);
    expect(next[0].view()!.game!.campaign).toEqual(onDisk().campaign);
    expect(next[0].view()!.game!.setup.night).toBe(2);
  });

  it('a room that was playing while another won gets the campaign when it is back in its setup', () => {
    const h = hub();
    const [a, b] = pair(h.rooms);
    for (const i of [{ t: 'ready', on: true }, { t: 'start' }] as Intent[]) for (const c of [a, b]) intent(c, i);
    h.campaign.merge(withResult(newCampaign(), 1, 'normal', 3));
    intent(a, { t: 'stop' });
    expect(a.view()!.game!.campaign).toEqual(h.campaign.value);
  });

  it('survives a restart, and a restored room hands in what the file has missed', () => {
    const h = hub();
    const [a, b] = pair(h.rooms);
    intent(a, { t: 'level', level: 'easy' });
    driveFake([a, b], Infinity, h.tick);
    const want = onDisk().campaign;
    h.store.close();
    expect(new CampaignStore(dir, quiet).value).toEqual(want);
    rmSync(join(dir, CAMPAIGN_FILE));
    const again = hub();
    expect((again.rooms.snapshot()[0].game as GameState).campaign).toEqual(want);
    expect(onDisk().campaign).toEqual(want);
  });

  it('sets a damaged file aside and starts a new campaign', () => {
    for (const text of ['{ broken', '{"v":2,"campaign":{}}', '{"v":1,"campaign":{"v":1,"stars":[]}}', 'null']) {
      writeFileSync(join(dir, CAMPAIGN_FILE), text);
      const lines: string[] = [];
      const c = new CampaignStore(dir, (l) => lines.push(l));
      expect(c.value, text).toEqual(newCampaign());
      expect(lines.join(), text).toContain(CAMPAIGN_BAD_FILE);
      expect(readFileSync(join(dir, CAMPAIGN_BAD_FILE), 'utf8')).toBe(text);
      expect(existsSync(join(dir, CAMPAIGN_FILE))).toBe(false);
    }
  });

  it('is never read as a room', () => {
    const c = new CampaignStore(dir, quiet);
    c.merge(withResult(newCampaign(), 1, 'easy', 2));
    writeFileSync(join(dir, CAMPAIGN_BAD_FILE), '{ broken');
    const h = hub();
    expect(h.rooms.stats().rooms).toBe(0);
    expect(lampOf(h.campaign.value, 1)).toBe(2);
    expect(existsSync(join(dir, CAMPAIGN_FILE))).toBe(true);
  });

  it('merge keeps the best stars of both', () => {
    const c = new CampaignStore(null);
    c.merge(withResult(newCampaign(), 1, 'easy', 3));
    c.merge(withResult(newCampaign(), 1, 'easy', 1));
    expect(c.value.stars[0].easy).toBe(3);
  });
});
