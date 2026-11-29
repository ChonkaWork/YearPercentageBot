import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { TILE_SET } from '../src/content/tiles.ts';
import { startHub, type HubHandle } from './hub.ts';
import { playReal, sleep, WsClient } from './testkit.ts';

const dirs: string[] = [];
const hubs: HubHandle[] = [];
afterEach(async () => {
  for (const h of hubs.splice(0)) await h.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const tmp = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'swamp-restore-'));
  dirs.push(d);
  return d;
};
const start = async (data: string | null, homeCode: string | null = '1111'): Promise<HubHandle> => {
  const h = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: data, homeCode, seed: 9, log: () => {} });
  hubs.push(h);
  return h;
};
const url = (h: HubHandle): string => `ws://127.0.0.1:${h.port}/ws`;

describe('a scripted two-socket game over a real hub', () => {
  it('reaches done, is killed mid-game and restored from disk with the same views', async () => {
    const data = tmp();
    const hub1 = await start(data);
    const a = await WsClient.connect(url(hub1));
    a.send({ t: 'create', name: 'Аня' });
    await a.waitFor((f) => f.t === 'seated');
    expect(a.code).toBe('1111');
    const b = await WsClient.connect(url(hub1));
    b.send({ t: 'join', code: '1111', name: 'Богдан' });
    await a.waitFor((f) => f.t === 'state' && f.room.game !== null);
    await b.waitFor((f) => f.t === 'state' && f.room.game !== null);
    expect([a.seat, b.seat]).toEqual([0, 1]);
    for (const c of [a, b]) c.send({ t: 'intent', intent: { t: 'ready', on: true } });
    await a.waitFor((f) => f.t === 'state' && f.room.game?.phase === 'play');
    await b.waitFor((f) => f.t === 'state' && f.room.game?.phase === 'play');
    expect(await playReal([a, b], 'toad', 13)).toBe(13);
    await sleep(100);
    const wantA = a.view()!;
    const wantB = b.view()!;
    expect(wantA.game!.phase).toBe('play');
    expect(wantA.game!.last!.seq).toBe(15)   // two ready intents and 13 picks;
    expect(wantA.game!.lands[0].length + wantA.game!.lands[1].length).toBeGreaterThan(8);
    expect(wantA.game!.round).toBeGreaterThan(1);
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

    expect(await playReal([a2, b2], 'toad', Infinity, 13)).toBe(19);
    await sleep(40);
    const done = a2.view()!.game!;
    expect(done.phase).toBe('done');
    expect(done.result).not.toBeNull();
    expect(b2.view()!.game!.result).toEqual(done.result);
    a2.close();
    b2.close();
  }, 60000);

  it('the restored room still lets a phone with lost storage take over a seat', async () => {
    const data = tmp();
    const hub1 = await start(data);
    const a = await WsClient.connect(url(hub1));
    a.send({ t: 'create', name: 'Аня' });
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
    expect(c.view()?.game?.phase ?? 'setup').toBe('setup');
    c.close();
  });
});

describe('autosave details', () => {
  it('rejects a rejoin with a bad token after a restart', async () => {
    const data = tmp();
    const hub1 = await start(data);
    const a = await WsClient.connect(url(hub1));
    a.send({ t: 'create', name: 'Аня' });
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

  it('skips a room saved for another tile set, another version, or a damaged game, and a corrupt file', async () => {
    const data = tmp();
    const hub1 = await start(data, null);
    const mk = async (name: string): Promise<{ code: string }> => {
      const a = await WsClient.connect(url(hub1));
      a.send({ t: 'create', name });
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
    edit(codes[0], (g) => { g.setId = 'other-set'; });
    edit(codes[1], (g) => { g.v = 2; });
    edit(codes[2], (g) => { g.lands = 'x'; });
    writeFileSync(join(data, 'ZZZZ.json'), '{ broken');
    const hub2 = await start(data, null);
    expect(hub2.stats().rooms).toBe(1);
    const c = await WsClient.connect(url(hub2));
    const rooms = await c.waitFor((f) => f.t === 'rooms');
    expect(rooms).toMatchObject({ open: [{ code: codes[3], name: 'four' }] });   // both seats away: a takeover is possible, so it is listed
  });

  it('a stale setId is skipped, a current one is kept (the id of the shipped set)', async () => {
    const data = tmp();
    const hub1 = await start(data, null);
    const a = await WsClient.connect(url(hub1));
    a.send({ t: 'create', name: 'one' });
    await a.waitFor((f) => f.t === 'seated');
    const b = await WsClient.connect(url(hub1));
    b.send({ t: 'join', code: a.code, name: 'two' });
    await b.waitFor((f) => f.t === 'state' && f.room.game !== null);
    await hub1.close();
    hubs.length = 0;
    const p = join(data, `${a.code}.json`);
    const j = JSON.parse(readFileSync(p, 'utf8')) as { game: { setId: string } };
    expect(j.game.setId).toBe(TILE_SET.id);
    const hub2 = await start(data, null);
    expect(hub2.stats().rooms).toBe(1);
    await hub2.close();
    hubs.length = 0;
    j.game.setId = `${TILE_SET.id}-old`;
    writeFileSync(p, JSON.stringify(j));
    const hub3 = await start(data, null);
    expect(hub3.stats().rooms).toBe(0);
  });

  it('--no-save writes nothing', async () => {
    const data = tmp();
    const hub = await start(null);
    const a = await WsClient.connect(url(hub));
    a.send({ t: 'create', name: 'x' });
    await a.waitFor((f) => f.t === 'seated');
    await sleep(300);
    expect(readdirSync(data)).toEqual([]);
    a.close();
  });
});
