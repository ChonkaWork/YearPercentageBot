import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { startHub, type HubHandle } from './hub.ts';
import { playReal, sleep, WsClient } from './testkit.ts';

const dirs: string[] = [];
const hubs: HubHandle[] = [];
afterEach(async () => {
  for (const h of hubs.splice(0)) await h.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const tmp = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'kahli-restore-'));
  dirs.push(d);
  return d;
};
const start = async (data: string | null, homeCode: string | null = '1111', seed: number | null = null): Promise<HubHandle> => {
  const h = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: data, homeCode, seed, log: () => {} });
  hubs.push(h);
  return h;
};
const url = (h: HubHandle): string => `ws://127.0.0.1:${h.port}/ws`;

describe('a scripted two-socket game over a real hub', () => {
  for (const free of [false, true]) it(`reaches done, is killed mid-game and restored from disk with the same views (${free ? 'free' : 'painted'} stove)`, async () => {
    const data = tmp();
    const hub1 = await start(data);
    const a = await WsClient.connect(url(hub1));
    a.send({ t: 'create', name: 'Аня', free });
    await a.waitFor((f) => f.t === 'seated');
    expect(a.code).toBe('1111');
    const b = await WsClient.connect(url(hub1));
    b.send({ t: 'join', code: '1111', name: 'Богдан' });
    await a.waitFor((f) => f.t === 'state' && f.room.game !== null);
    await b.waitFor((f) => f.t === 'state' && f.room.game !== null);
    expect([a.seat, b.seat]).toEqual([0, 1]);
    expect(await playReal([a, b], 24)).toBe(24);
    await sleep(100);
    const wantA = a.view()!;
    const wantB = b.view()!;
    expect(wantA.game!.phase).not.toBe('done');
    expect(wantA.game!.free).toBe(free);
    expect(wantA.game!.seq).toBeGreaterThan(20);
    const tokens = { a: a.token, b: b.token };
    // the kill: sockets drop, the hub goes away, only the files remain
    a.close();
    b.close();
    await hub1.close();
    hubs.length = 0;
    expect(existsSync(join(data, '1111.json'))).toBe(true);
    expect(readdirSync(data).filter((n) => n.endsWith('.tmp'))).toEqual([]);

    const hub2 = await start(data);
    expect(hub2.stats().rooms).toBe(1);
    const a2 = await WsClient.connect(url(hub2));
    const b2 = await WsClient.connect(url(hub2));
    a2.send({ t: 'hello', v: 1 });
    a2.send({ t: 'rejoin', code: '1111', token: tokens.a });
    b2.send({ t: 'hello', v: 1 });
    b2.send({ t: 'rejoin', code: '1111', token: tokens.b });
    await a2.waitFor((f) => f.t === 'seated');
    await b2.waitFor((f) => f.t === 'seated');
    expect([a2.seat, b2.seat]).toEqual([0, 1]);
    await sleep(60);
    expect(a2.view()!.game).toEqual(wantA.game);
    expect(b2.view()!.game).toEqual(wantB.game);
    expect(a2.view()!.seats).toEqual([{ name: 'Аня', connected: true }, { name: 'Богдан', connected: true }]);

    await playReal([a2, b2]);
    await sleep(40);
    const done = a2.view()!.game!;
    expect(done.phase).toBe('done');
    expect(done.result).not.toBeNull();
    expect(b2.view()!.game!.result).toEqual(done.result);
    a2.close();
    b2.close();
  }, 60000);

  for (const free of [false, true]) it(`a restored game deals the same tiles as an uninterrupted one (${free ? 'free' : 'painted'} stove)`, async () => {
    const finish = async (stopAt: number | null): Promise<{ log: unknown; result: unknown; trays: unknown }> => {
      const data = tmp();
      let hub = await start(data, '1111', 7);
      let a = await WsClient.connect(url(hub));
      a.send({ t: 'create', name: 'Аня', free });
      await a.waitFor((f) => f.t === 'seated');
      let b = await WsClient.connect(url(hub));
      b.send({ t: 'join', code: '1111', name: 'Богдан' });
      await a.waitFor((f) => f.t === 'state' && f.room.game !== null);
      await b.waitFor((f) => f.t === 'state' && f.room.game !== null);
      if (stopAt !== null) {
        await playReal([a, b], stopAt);
        await sleep(60);
        const tokens = { a: a.token, b: b.token };
        a.close();
        b.close();
        await hub.close();
        hubs.length = 0;
        hub = await start(data, '1111', 999);   // another seed: nothing may depend on it after a restore
        a = await WsClient.connect(url(hub));
        b = await WsClient.connect(url(hub));
        a.send({ t: 'rejoin', code: '1111', token: tokens.a });
        b.send({ t: 'rejoin', code: '1111', token: tokens.b });
        await a.waitFor((f) => f.t === 'seated');
        await b.waitFor((f) => f.t === 'seated');
        await sleep(60);
      }
      await playReal([a, b]);
      await sleep(40);
      const g = a.view()!.game!;
      expect(g.phase).toBe('done');
      const out = { log: g.log, result: g.result, trays: g.trays };
      a.close();
      b.close();
      await hub.close();
      hubs.length = 0;
      return out;
    };
    const straight = await finish(null);
    const restarted = await finish(37);
    expect(restarted).toEqual(straight);
  }, 60000);

  it('the restored room still lets a phone with lost storage take over a seat', async () => {
    const data = tmp();
    const hub1 = await start(data);
    const a = await WsClient.connect(url(hub1));
    a.send({ t: 'create', name: 'Аня', free: false });
    await a.waitFor((f) => f.t === 'seated');
    const b = await WsClient.connect(url(hub1));
    b.send({ t: 'join', code: '1111', name: 'Богдан' });
    await b.waitFor((f) => f.t === 'state' && f.room.game !== null);
    a.close();
    b.close();
    await hub1.close();
    hubs.length = 0;
    const hub2 = await start(data);
    const c = await WsClient.connect(url(hub2));
    expect(await c.waitFor((f) => f.t === 'rooms')).toMatchObject({ open: [{ code: '1111' }] });
    c.send({ t: 'join', code: '1111', name: 'Нова' });
    await c.waitFor((f) => f.t === 'seated');
    expect(c.seat).toBe(0);
    expect(c.view()?.game?.phase).toBe('draft');
    c.close();
  });
});

describe('autosave details', () => {
  it('rejects a rejoin with a bad token after a restart', async () => {
    const data = tmp();
    const hub1 = await start(data);
    const a = await WsClient.connect(url(hub1));
    a.send({ t: 'create', name: 'Аня', free: false });
    await a.waitFor((f) => f.t === 'seated');
    a.close();
    await hub1.close();
    hubs.length = 0;
    const hub2 = await start(data);
    const c = await WsClient.connect(url(hub2));
    c.send({ t: 'rejoin', code: a.code, token: 'nope' });
    expect(await c.waitFor((f) => f.t === 'rejected')).toEqual({ t: 'rejected', error: 'bad_token' });
    c.send({ t: 'rejoin', code: a.code, token: a.token });
    await c.waitFor((f) => f.t === 'seated');
    c.close();
  });

  it('skips a room saved with another version or a damaged game, and a corrupt file', async () => {
    const data = tmp();
    const hub1 = await start(data, null);
    const mk = async (name: string): Promise<{ code: string }> => {
      const a = await WsClient.connect(url(hub1));
      a.send({ t: 'create', name, free: false });
      await a.waitFor((f) => f.t === 'seated');
      const b = await WsClient.connect(url(hub1));
      b.send({ t: 'join', code: a.code, name: 'B' });
      await b.waitFor((f) => f.t === 'state' && f.room.game !== null);
      return { code: a.code };
    };
    const codes = [await mk('one'), await mk('two'), await mk('three'), await mk('four')].map((x) => x.code);
    await hub1.close();
    hubs.length = 0;
    const edit = (code: string, fn: (g: Record<string, unknown>) => void): void => {
      const p = join(data, `${code}.json`);
      const j = JSON.parse(readFileSync(p, 'utf8')) as { game: Record<string, unknown> };
      fn(j.game);
      writeFileSync(p, JSON.stringify(j));
    };
    edit(codes[0], (g) => { (g.bag as string[]).pop(); });
    edit(codes[1], (g) => { g.v = 2; });
    edit(codes[2], (g) => { ((g.players as { score: number }[])[0]).score = -4; });
    writeFileSync(join(data, 'ZZZZ.json'), '{ broken');
    const hub2 = await start(data, null);
    expect(hub2.stats().rooms).toBe(1);
    const c = await WsClient.connect(url(hub2));
    const rooms = await c.waitFor((f) => f.t === 'rooms');
    expect(rooms).toMatchObject({ open: [{ code: codes[3], name: 'four', free: false }] });   // both seats away: a takeover is possible, so it is listed
  });

  it('--no-save writes nothing', async () => {
    const data = tmp();
    const hub = await start(null);
    const a = await WsClient.connect(url(hub));
    a.send({ t: 'create', name: 'x', free: false });
    await a.waitFor((f) => f.t === 'seated');
    await sleep(300);
    expect(readdirSync(data)).toEqual([]);
    a.close();
  });
});
