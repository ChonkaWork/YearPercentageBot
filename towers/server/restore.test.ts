import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { newGame } from '../src/engine/engine.ts';
import { startHub, type HubHandle } from './hub.ts';
import { playReal, sleep, WsClient } from './testkit.ts';

const dirs: string[] = [];
const hubs: HubHandle[] = [];
afterEach(async () => {
  for (const h of hubs.splice(0)) await h.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const tmp = (): string => {
  const d = mkdtempSync(join(tmpdir(), 'towers-restore-'));
  dirs.push(d);
  return d;
};
const start = async (data: string | null, homeCode: string | null = '1111'): Promise<HubHandle> => {
  const h = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: data, homeCode, log: () => {} });
  hubs.push(h);
  return h;
};
const url = (h: HubHandle): string => `ws://127.0.0.1:${h.port}/ws`;

describe('a scripted two-socket game with charms over a real hub', () => {
  it('reaches done, is killed mid-game and restored from disk with the same views', async () => {
    const data = tmp();
    const hub1 = await start(data);
    const a = await WsClient.connect(url(hub1));
    a.send({ t: 'create', name: 'Аня', powers: true });
    await a.waitFor((f) => f.t === 'seated');
    expect(a.code).toBe('1111');
    const b = await WsClient.connect(url(hub1));
    b.send({ t: 'join', code: '1111', name: 'Богдан' });
    await a.waitFor((f) => f.t === 'state' && f.room.game !== null);
    await b.waitFor((f) => f.t === 'state' && f.room.game !== null);
    expect([a.seat, b.seat]).toEqual([0, 1]);
    expect(a.view()!.game!.phase).toBe('pick');
    // picks (2) and the four placements (4), then eight turns
    expect(await playReal([a, b], 14)).toBe(14);
    await sleep(100);
    const wantA = a.view()!;
    const wantB = b.view()!;
    expect(wantA.game!.phase).toBe('play');
    expect(wantA.game!.powers.every((p) => p !== null)).toBe(true);
    expect(wantA.game!.turnNo).toBe(8);
    expect(wantA.game!.last).not.toBeNull();
    const tokens = { a: a.token, b: b.token };
    // the kill: sockets drop, the hub goes away, only the files remain
    a.close();
    b.close();
    await hub1.close();
    hubs.length = 0;
    expect(existsSync(join(data, '1111.json'))).toBe(true);
    expect(readdirSync(data).filter((n) => n.endsWith('.tmp'))).toEqual([]);
    expect(JSON.parse(readFileSync(join(data, '1111.json'), 'utf8'))).toMatchObject({ v: 1, code: '1111', powers: true });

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
    expect(a2.view()!.powers).toBe(true);
    expect(a2.view()!.seats).toEqual([{ name: 'Аня', connected: true }, { name: 'Богдан', connected: true }]);

    await playReal([a2, b2]);
    await sleep(40);
    const done = a2.view()!.game!;
    expect(done.phase).toBe('done');
    expect(done.result).not.toBeNull();
    expect(b2.view()!.game!.result).toEqual(done.result);
    // the rematch works on the restored room too
    a2.send({ t: 'intent', intent: { t: 'again', on: true } });
    b2.send({ t: 'intent', intent: { t: 'again', on: true } });
    await a2.waitFor((f) => f.t === 'state' && f.room.game?.game === 1);
    a2.close();
    b2.close();
  }, 120000);

  it('skips damaged, implausible and foreign files, and keeps the good ones', async () => {
    const data = tmp();
    const hub1 = await start(data);
    const a = await WsClient.connect(url(hub1));
    a.send({ t: 'create', name: 'Аня', powers: false });
    await a.waitFor((f) => f.t === 'seated');
    const b = await WsClient.connect(url(hub1));
    b.send({ t: 'join', code: a.code, name: 'Б' });
    await b.waitFor((f) => f.t === 'state' && f.room.game !== null);
    a.close();
    b.close();
    await hub1.close();
    hubs.length = 0;
    const good = JSON.parse(readFileSync(join(data, '1111.json'), 'utf8'));
    const put = (code: string, body: unknown): void => writeFileSync(join(data, `${code}.json`), typeof body === 'string' ? body : JSON.stringify(body));
    put('BBBB', '{broken');
    put('CCCC', { ...good, code: 'CCCC', game: { ...good.game, board: [1, 2, 3] } });
    put('DDDD', { ...good, code: 'DDDD', game: { ...good.game, witches: [[3, 3], [-1, -1]] } });
    put('EEEE', { ...good, code: 'EEEE', v: 2 });
    put('FFFF', { ...good, code: 'FFFF', game: { ...newGame(1, {}), phase: 'play', witches: [[0, 1], [2, 3]], powers: ['nonsense', null] } });
    put('GGGG', { ...good, code: 'WRNG' });
    const hub2 = await start(data);
    expect(hub2.stats().rooms).toBe(1);
  }, 30000);
});
