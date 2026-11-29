import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ROUNDS } from '../src/shared/constants.ts';
import { mulberry32 } from '../src/shared/rng.ts';
import { startHub, type HubHandle } from './hub.ts';
import { drive, sleep, WsClient } from './testkit.ts';

const dirs: string[] = [];
const hubs: HubHandle[] = [];
afterEach(async () => {
  for (const h of hubs.splice(0)) await h.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('autosave and restore across a hub restart', () => {
  it('rejoins both seats and finishes the game', async () => {
    const data = mkdtempSync(join(tmpdir(), 'chuh-restore-'));
    dirs.push(data);
    const hub1 = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: data, log: () => {} });
    hubs.push(hub1);
    const url1 = `ws://127.0.0.1:${hub1.port}/ws`;
    const a = await WsClient.connect(url1);
    a.send({ t: 'create', name: 'Аня' });
    await a.waitFor((f) => f.t === 'seated');
    const b = await WsClient.connect(url1);
    b.send({ t: 'join', code: a.code, name: 'Богдан' });
    await b.waitFor((f) => f.t === 'state' && f.room.game !== null);
    const rng = mulberry32(77);
    await drive(a, b, (g) => g.round >= 4 && g.phase !== 'over', rng);
    // settle: make sure both sides hold the last state before we stop the hub
    await sleep(100);
    const wantA = a.view()!;
    const wantB = b.view()!;
    expect(wantA.game!.round).toBe(4);
    expect(wantA.game!.players[0].rounds.length).toBe(3);
    const tokens = { a: a.token, b: b.token };
    const code = a.code;
    a.close();
    b.close();
    await hub1.close();
    hubs.length = 0;
    expect(existsSync(join(data, `${code}.json`))).toBe(true);
    expect(readdirSync(data).filter((n) => n.endsWith('.tmp'))).toEqual([]);

    const hub2 = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: data, log: () => {} });
    hubs.push(hub2);
    expect(hub2.stats().rooms).toBe(1);
    const url2 = `ws://127.0.0.1:${hub2.port}/ws`;
    const a2 = await WsClient.connect(url2);
    const b2 = await WsClient.connect(url2);
    a2.send({ t: 'hello', v: 1 });
    a2.send({ t: 'rejoin', code, token: tokens.a });
    b2.send({ t: 'hello', v: 1 });
    b2.send({ t: 'rejoin', code, token: tokens.b });
    await a2.waitFor((f) => f.t === 'seated');
    await b2.waitFor((f) => f.t === 'seated');
    expect(a2.seat).toBe(0);
    expect(b2.seat).toBe(1);
    await sleep(50);
    const gotA = a2.view()!;
    const gotB = b2.view()!;
    expect(gotA.game).toEqual(wantA.game);
    expect(gotB.game).toEqual(wantB.game);
    expect(gotA.seats).toEqual([{ name: 'Аня', connected: true }, { name: 'Богдан', connected: true }]);
    expect(gotA.game!.players[0].board.pieces.length).toBeGreaterThan(0);

    await drive(a2, b2, (g) => g.phase === 'over', rng);
    const final = a2.view()!.game!;
    expect(final.final).not.toBeNull();
    expect(final.players[0].rounds.length).toBe(ROUNDS);
    await sleep(30);
    expect(b2.view()!.game).toEqual(final);
  }, 60000);

  it('rejects a rejoin with a bad token after a restart', async () => {
    const data = mkdtempSync(join(tmpdir(), 'chuh-restore-'));
    dirs.push(data);
    const hub1 = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: data, log: () => {} });
    hubs.push(hub1);
    const a = await WsClient.connect(`ws://127.0.0.1:${hub1.port}/ws`);
    a.send({ t: 'create', name: 'Аня' });
    await a.waitFor((f) => f.t === 'seated');
    const code = a.code;
    a.close();
    await hub1.close();
    hubs.length = 0;
    const hub2 = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: data, log: () => {} });
    hubs.push(hub2);
    const c = await WsClient.connect(`ws://127.0.0.1:${hub2.port}/ws`);
    c.send({ t: 'rejoin', code, token: 'nope' });
    expect(await c.waitFor((f) => f.t === 'rejected')).toEqual({ t: 'rejected', error: 'bad_token' });
    c.send({ t: 'rejoin', code, token: a.token });
    await c.waitFor((f) => f.t === 'seated');
    c.close();
  });

  it('--no-save writes nothing', async () => {
    const data = mkdtempSync(join(tmpdir(), 'chuh-nosave-'));
    dirs.push(data);
    const hub = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: null, log: () => {} });
    hubs.push(hub);
    const a = await WsClient.connect(`ws://127.0.0.1:${hub.port}/ws`);
    a.send({ t: 'create', name: 'x' });
    await a.waitFor((f) => f.t === 'seated');
    await sleep(300);
    expect(readdirSync(data)).toEqual([]);
    a.close();
  });
});
