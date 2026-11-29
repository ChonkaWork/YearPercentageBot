import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { WIRE_LIMITS } from '../src/shared/wire.ts';
import { DEFAULT_DATA, parseArgs, startHub, type HubHandle } from './hub.ts';
import { sleep, WsClient } from './testkit.ts';

let tmp: string;
let dist: string;
let empty: string;
let hub: HubHandle;
let bare: HubHandle;
let nostatic: HubHandle;

function get(port: number, path: string, method = 'GET'): Promise<{ status: number; body: string }> {
  return new Promise((ok, fail) => {
    const req = request({ host: '127.0.0.1', port, path, method }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => ok({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString() }));
    });
    req.on('error', fail);
    req.end();
  });
}

beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'office-hub-'));
  dist = join(tmp, 'dist');
  empty = join(tmp, 'empty');
  mkdirSync(dist);
  mkdirSync(empty);
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>Планірка</title>');
  hub = await startHub({ port: 0, host: '127.0.0.1', staticDir: dist, dataDir: null, log: () => {} });
  bare = await startHub({ port: 0, host: '127.0.0.1', staticDir: empty, dataDir: null, log: () => {} });
  nostatic = await startHub({ port: 0, host: '127.0.0.1', staticDir: null, dataDir: null, log: () => {} });
});
afterAll(async () => {
  await Promise.all([hub.close(), bare.close(), nostatic.close()]);
  rmSync(tmp, { recursive: true, force: true });
});

describe('http', () => {
  it('answers /healthz with ok', async () => {
    expect(await get(hub.port, '/healthz')).toEqual({ status: 200, body: 'ok' });
    expect((await get(hub.port, '/healthz?x=1', 'HEAD')).status).toBe(200);
    expect((await get(nostatic.port, '/healthz')).body).toBe('ok');
  });

  it('serves the built page, 503 without a build, 404 with --no-static', async () => {
    const page = await get(hub.port, '/');
    expect(page.status).toBe(200);
    expect(page.body).toContain('<title>Планірка</title>');
    expect((await get(hub.port, '/missing.js')).status).toBe(404);
    expect((await get(hub.port, '/../package.json')).status).toBeGreaterThanOrEqual(400);
    expect((await get(bare.port, '/')).status).toBe(503);
    expect((await get(nostatic.port, '/')).status).toBe(404);
  });

  it('reports urls and stats', () => {
    expect(hub.urls[0]).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/);
    expect(hub.stats()).toEqual({ rooms: 0, sockets: 0 });
  });
});

describe('websocket', () => {
  it('upgrades only on /ws', async () => {
    for (const path of ['/', '/socket', '/ws2', '/healthz']) {
      const ws = new WebSocket(`ws://127.0.0.1:${hub.port}${path}`);
      const outcome = await new Promise<string>((ok) => {
        ws.on('open', () => ok('open'));
        ws.on('error', () => ok('error'));
        ws.on('unexpected-response', () => ok('error'));
      });
      expect(outcome, path).toBe('error');
    }
    const good = await WsClient.connect(`ws://127.0.0.1:${hub.port}/ws?x=1`);
    expect((await good.waitFor((f) => f.t === 'welcome')).t).toBe('welcome');
    good.close();
  });

  it('plays create and join end to end', async () => {
    const a = await WsClient.connect(`ws://127.0.0.1:${hub.port}/ws`);
    a.send({ t: 'hello', v: 1 });
    a.send({ t: 'create', name: 'Аня' });
    await a.waitFor((f) => f.t === 'state');
    const b = await WsClient.connect(`ws://127.0.0.1:${hub.port}/ws`);
    const rooms = await b.waitFor((f) => f.t === 'rooms' && f.open.length === 1);
    expect(rooms).toMatchObject({ open: [{ code: a.code, name: 'Аня' }] });
    b.send({ t: 'join', code: a.code, name: 'Богдан' });
    await a.waitFor((f) => f.t === 'state' && f.room.game !== null);
    expect(hub.stats()).toEqual({ rooms: 1, sockets: 2 });
    a.close();
    await b.waitFor((f) => f.t === 'state' && f.room.seats[0]?.connected === false);
    b.close();
    await sleep(50);
    expect(hub.stats().sockets).toBe(0);
  });

  it('closes the socket on an oversize frame', async () => {
    const c = await WsClient.connect(`ws://127.0.0.1:${hub.port}/ws`);
    c.send(JSON.stringify({ t: 'create', name: 'x'.repeat(WIRE_LIMITS.frameBytes + 10) }));
    for (let i = 0; i < 100 && !c.closed; i++) await sleep(10);
    expect(c.closed?.code).toBe(1009);
  });

  it('survives garbage and a wrong version', async () => {
    const c = await WsClient.connect(`ws://127.0.0.1:${hub.port}/ws`);
    c.send('{{{');
    expect(await c.waitFor((f) => f.t === 'rejected')).toEqual({ t: 'rejected', error: 'bad_frame' });
    c.ws.send(Buffer.from([0, 1, 2, 3]));
    c.send({ t: 'hello', v: 9 });
    await c.waitFor((f) => f.t === 'rejected' && f.error === 'bad_version');
    for (let i = 0; i < 100 && !c.closed; i++) await sleep(10);
    expect(c.closed).not.toBeNull();
    const d = await WsClient.connect(`ws://127.0.0.1:${hub.port}/ws`);
    expect((await d.waitFor((f) => f.t === 'welcome')).t).toBe('welcome');
    d.close();
  });
});

describe('parseArgs', () => {
  it('defaults to port 5221 and the .rooms data dir', () => {
    const a = parseArgs([], {});
    expect(a).toMatchObject({ port: 5221, host: '0.0.0.0', noStatic: false, noQr: false, noSave: false, dist: null });
    expect(a.data).toBe(DEFAULT_DATA);
    expect(DEFAULT_DATA.endsWith('.rooms')).toBe(true);
    expect(a.seed).toBeNull();
  });

  it('reads flags and PORT', () => {
    expect(parseArgs([], { PORT: '4000' }).port).toBe(4000);
    expect(parseArgs(['--port', '0'], { PORT: '4000' }).port).toBe(0);
    const a = parseArgs(['--port', '4513', '--host', '127.0.0.1', '--no-static', '--no-qr', '--no-save', '--dist', 'x', '--data', 'rooms-x'], {});
    expect(a).toMatchObject({ port: 4513, host: '127.0.0.1', noStatic: true, noQr: true, noSave: true, dist: 'x' });
    expect(a.data.endsWith('rooms-x')).toBe(true);
    expect(parseArgs([], { PORT: 'abc' }).port).toBe(5221);
  });

  it('rejects an invalid port', () => {
    expect(() => parseArgs(['--port', '70000'], {})).toThrow();
    expect(() => parseArgs(['--port', 'x'], {})).toThrow();
    expect(parseArgs([], {}).code).toBe('1111');
    expect(parseArgs(['--seed', '7'], {}).seed).toBe(7);
    expect(() => parseArgs(['--seed', 'x'], {})).toThrow();
    expect(() => parseArgs(['--seed', '-1'], {})).toThrow();
    expect(() => parseArgs(['--seed', '1.5'], {})).toThrow();
    expect(parseArgs(['--code', 'abcd'], {}).code).toBe('ABCD');
    expect(parseArgs(['--code', 'off'], {}).code).toBeNull();
    expect(() => parseArgs(['--code', '12'], {})).toThrow();
  });
});
