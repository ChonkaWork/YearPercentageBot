import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { applyIntent, CONTENT, newGame, throwDice } from '../src/engine/engine.ts';
import { viewFor } from '../src/engine/view.ts';
import { startHub, type HubHandle } from './hub.ts';
import { playReal, sendAndWait, sleep, WsClient } from './testkit.ts';

const dirs: string[] = [];
const hubs: HubHandle[] = [];
afterEach(async () => {
  for (const h of hubs.splice(0)) await h.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const tmp = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'kitchen-restore-'));
  dirs.push(d);
  return d;
};
const start = async (data: string | null, homeCode: string | null = '1111'): Promise<HubHandle> => {
  const h = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: data, homeCode, log: () => {}, rate: { msgsPerSec: 1e6, burst: 1e6 } });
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
    expect(await playReal([a, b], 24)).toBe(24);
    await sleep(100);
    const wantA = a.view()!;
    const wantB = b.view()!;
    expect(wantA.game!.phase).toBe('play');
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
    for (const c of [a, b, a2, b2]) for (const f of c.frames) if (f.t === 'state') expect(JSON.stringify(f)).not.toContain('"seed"');
    a2.close();
    b2.close();
  }, 60000);

  it('a game restored mid-turn, in step decide, has identical views and the very next throw it would have had', async () => {
    const data = tmp();
    const seed = 123456;
    let g = newGame(CONTENT, seed, { first: 0, now: 5 });
    g.marks[0] = ['stove', 'terrace', 'recipe'];
    g.coins[0] = 9;
    const r1 = applyIntent(CONTENT, g, 0, { t: 'roll', dice: 1 }, 6);
    if (!r1.ok) throw new Error(r1.error);
    g = r1.state;
    expect(g.step).toBe('decide');
    const saved = { v: 1, code: '1111', seats: [{ name: 'Аня', token: 'aaaa' }, { name: 'Богдан', token: 'bbbb' }], game: g, savedAt: Date.now() };
    writeFileSync(join(data, '1111.json'), JSON.stringify(saved));
    const want = [viewFor(CONTENT, g, 0), viewFor(CONTENT, g, 1)];
    const expectDice = throwDice(seed, g.throws + 1, 2);

    const connect = async (hub: HubHandle): Promise<[WsClient, WsClient]> => {
      const a = await WsClient.connect(url(hub));
      const b = await WsClient.connect(url(hub));
      a.send({ t: 'rejoin', code: '1111', token: 'aaaa' });
      b.send({ t: 'rejoin', code: '1111', token: 'bbbb' });
      await a.waitFor((f) => f.t === 'state');
      await b.waitFor((f) => f.t === 'state');
      await sleep(40);
      return [a, b];
    };
    const hub1 = await start(data);
    const [a, b] = await connect(hub1);
    expect(a.view()!.game).toEqual(want[0]);
    expect(b.view()!.game).toEqual(want[1]);
    a.close();
    b.close();
    await hub1.close();
    hubs.length = 0;

    const hub2 = await start(data);
    const [a2, b2] = await connect(hub2);
    expect(a2.view()!.game).toEqual(want[0]);
    expect(b2.view()!.game).toEqual(want[1]);
    const r = await sendAndWait(a2, { t: 'roll', dice: 2 });
    expect(r.t).toBe('state');
    expect(a2.view()!.game!.dice).toEqual(expectDice);
    await b2.waitFor((f) => f.t === 'state' && f.room.game!.dice.length === 2);
    expect(b2.view()!.game!.dice).toEqual(expectDice);
    expect(JSON.stringify(a2.frames)).not.toContain('"seed"');
    a2.close();
    b2.close();
  }, 30000);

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
    expect(c.view()?.game?.phase).toBe('play');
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

  it('skips a room saved with another version or a damaged game, and a corrupt file', async () => {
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
    edit(codes[0], (g) => { (g.cards as Record<string, number>[])[0].nonsense = 1; });
    edit(codes[1], (g) => { g.v = 2; });
    edit(codes[2], (g) => { (g.supply as Record<string, number>).nonsense = 1; });
    writeFileSync(join(data, 'ZZZZ.json'), '{ broken');
    const hub2 = await start(data, null);
    expect(hub2.stats().rooms).toBe(1);
    const c = await WsClient.connect(url(hub2));
    const rooms = await c.waitFor((f) => f.t === 'rooms');
    expect(rooms).toMatchObject({ open: [{ code: codes[3], name: 'four' }] });   // both seats away: a takeover is possible, so it is listed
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
