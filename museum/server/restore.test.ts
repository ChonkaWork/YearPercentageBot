// Real sockets and a real hub: a night, stopped in the middle, restored from disk and finished.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { lampOf } from '../src/content/nights.ts';
import { startHub, type HubHandle } from './hub.ts';
import { playReal, sendAndWait, sleep, WsClient } from './testkit.ts';

const dirs: string[] = [];
const hubs: HubHandle[] = [];
afterEach(async () => {
  for (const h of hubs.splice(0)) await h.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const tmp = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'museum-restore-'));
  dirs.push(d);
  return d;
};
const start = async (data: string | null, seed: number | null = null, log: (l: string) => void = () => {}): Promise<HubHandle> => {
  const h = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: data, homeCode: '1111', seed, log });
  hubs.push(h);
  return h;
};
const stop = async (): Promise<void> => { for (const h of hubs.splice(0)) await h.close(); };
const url = (h: HubHandle): string => `ws://127.0.0.1:${h.port}/ws`;

async function seatTwo(h: HubHandle): Promise<[WsClient, WsClient]> {
  const a = await WsClient.connect(url(h));
  a.send({ t: 'create', name: 'Аня' });
  await a.waitFor((f) => f.t === 'seated');
  const b = await WsClient.connect(url(h));
  b.send({ t: 'join', code: a.code, name: 'Богдан' });
  await a.waitFor((f) => f.t === 'state' && f.room.game !== null);
  await b.waitFor((f) => f.t === 'state' && f.room.game !== null);
  return [a, b];
}
async function rejoin(h: HubHandle, old: [WsClient, WsClient]): Promise<[WsClient, WsClient]> {
  const out: WsClient[] = [];
  for (const c of old) {
    const n = await WsClient.connect(url(h));
    n.send({ t: 'rejoin', code: c.code, token: c.token });
    await n.waitFor((f) => f.t === 'seated');
    out.push(n);
  }
  await sleep(60);
  return out as [WsClient, WsClient];
}

describe('a whole night over a real hub', () => {
  it('is stopped in the middle, restored with the same views, finished, and the campaign stays', async () => {
    const data = tmp();
    const hub1 = await start(data, 7);
    const [a, b] = await seatTwo(hub1);
    await sendAndWait(a, { t: 'level', level: 'easy' });
    expect(await playReal([a, b], 40)).toBe(40);
    await sleep(100);
    const want = [a.view()!.game, b.view()!.game];
    expect(want[0]!.phase).toBe('play');
    a.close();
    b.close();
    await stop();
    expect(existsSync(join(data, '1111.json'))).toBe(true);
    expect(readdirSync(data).filter((n) => n.endsWith('.tmp'))).toEqual([]);

    const lines: string[] = [];
    const hub2 = await start(data, 999, (l) => lines.push(l));   // another seed: nothing may depend on it after a restore
    expect(hub2.stats().rooms).toBe(1);
    expect(lines.join()).toContain('1111');
    const [a2, b2] = await rejoin(hub2, [a, b]);
    expect([a2.seat, b2.seat]).toEqual([0, 1]);
    expect([a2.view()!.game, b2.view()!.game]).toEqual(want);
    for (const c of [a2, b2]) expect(c.view()!.seats).toEqual([{ name: 'Аня', connected: true }, { name: 'Богдан', connected: true }]);

    await playReal([a2, b2]);
    expect(a2.view()!.game!.phase).toBe('won');
    expect(b2.view()!.game!.last).toEqual(a2.view()!.game!.last);
    const file = JSON.parse(readFileSync(join(data, 'campaign.json'), 'utf8'));
    expect(lampOf(file.campaign, 1)).toBeGreaterThan(0);
    a2.close();
    b2.close();
    await stop();

    const again: string[] = [];
    const hub3 = await start(data, null, (l) => again.push(l));
    expect(again.join()).toContain('виграно ночей 1 із 6');
    const [c] = await rejoin(hub3, [a2, b2]);
    expect(lampOf(c.view()!.game!.campaign, 1)).toBeGreaterThan(0);
  }, 90000);

  it('skips a damaged room and a corrupt file, and keeps the good one', async () => {
    const data = tmp();
    const hub1 = await start(data);
    await seatTwo(hub1);
    await stop();
    const good = readFileSync(join(data, '1111.json'), 'utf8');
    const j = JSON.parse(good) as { code: string; game: { v: number } };
    j.code = 'AAAA';
    j.game.v = 2;
    writeFileSync(join(data, 'AAAA.json'), JSON.stringify(j));
    writeFileSync(join(data, 'ZZZZ.json'), '{ broken');
    const hub2 = await start(data);
    expect(hub2.stats().rooms).toBe(1);
  });

  it('--no-save writes nothing', async () => {
    const data = tmp();
    const hub = await start(null);
    const [a] = await seatTwo(hub);
    await sleep(300);
    expect(readdirSync(data)).toEqual([]);
    a.close();
  });
});
