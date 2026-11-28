import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import type { S2C } from '../src/net/lanWire.ts';
import { parseArgs, safeResolve, startHub, type HubHandle } from './hub.ts';

const SECRET = 'TOP-SECRET-OUTSIDE-DIST';
let base: string;
let dist: string;
let hub: HubHandle;
let relayOnly: HubHandle;

beforeAll(async () => {
  base = mkdtempSync(join(tmpdir(), 'agr-hub-'));
  dist = join(base, 'dist');
  mkdirSync(join(dist, 'assets'), { recursive: true });
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>agr</title>');
  writeFileSync(join(dist, 'assets', 'app-abc123.js'), 'console.log(1)');
  writeFileSync(join(dist, 'icon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  writeFileSync(join(dist, 'manifest.webmanifest'), '{}');
  mkdirSync(join(dist, 'music'), { recursive: true });
  writeFileSync(join(dist, 'music', 'a.mp3'), Buffer.from(Array.from({ length: 1000 }, (_, i) => i % 256)));
  writeFileSync(join(dist, 'notes.txt'), 'not a served type');
  writeFileSync(join(base, 'secret.json'), SECRET);
  hub = await startHub({ port: 0, host: '127.0.0.1', staticDir: dist });
  relayOnly = await startHub({ port: 0, host: '127.0.0.1', staticDir: null });
});

afterAll(async () => {
  await hub.close();
  await relayOnly.close();
  rmSync(base, { recursive: true, force: true });
});

/** Raw request so the path is sent exactly as given (fetch would normalise dot segments). */
function raw(port: number, path: string, method = 'GET'): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: string }> {
  return new Promise((ok, fail) => {
    const req = request({ host: '127.0.0.1', port, path, method }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (d: string) => (body += d));
      res.on('end', () => ok({ status: res.statusCode ?? 0, headers: res.headers, body }));
    });
    req.on('error', fail);
    req.end();
  });
}

describe('static and healthz', () => {
  it('answers /healthz', async () => {
    const r = await raw(hub.port, '/healthz');
    expect(r.status).toBe(200);
    expect(r.body).toBe('ok');
    expect((await raw(relayOnly.port, '/healthz')).body).toBe('ok');
    expect((await raw(hub.port, '/healthz', 'HEAD')).status).toBe(200);
  });

  it('serves index.html at / with no-cache and assets immutable', async () => {
    const r = await raw(hub.port, '/');
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toBe('text/html; charset=utf-8');
    expect(r.headers['cache-control']).toBe('no-cache');
    expect(r.body).toContain('<title>agr</title>');
    const a = await raw(hub.port, '/assets/app-abc123.js?v=1');
    expect(a.status).toBe(200);
    expect(a.headers['content-type']).toBe('text/javascript; charset=utf-8');
    expect(a.headers['cache-control']).toBe('max-age=31536000, immutable');
    expect((await raw(hub.port, '/icon.svg')).headers['content-type']).toBe('image/svg+xml');
    expect((await raw(hub.port, '/manifest.webmanifest')).headers['content-type']).toBe('application/manifest+json; charset=utf-8');
  });

  it('404s for missing files, unknown types and non-GET methods get 405', async () => {
    expect((await raw(hub.port, '/nope.js')).status).toBe(404);
    expect((await raw(hub.port, '/notes.txt')).status).toBe(404);
    expect((await raw(hub.port, '/assets')).status).toBe(404); // directory without index.html
    expect((await raw(hub.port, '/', 'POST')).status).toBe(405);
    expect((await raw(relayOnly.port, '/')).status).toBe(404);
  });

  it('rejects path traversal in every spelling', async () => {
    const paths = [
      '/../secret.json',
      '/..%2fsecret.json',
      '/%2e%2e/secret.json',
      '/%2e%2e%2fsecret.json',
      '/..%5csecret.json',
      '/assets/../../secret.json',
      '/assets/%2e%2e/%2e%2e/secret.json',
      '//../secret.json',
      '/%00/../secret.json',
      '/..%252fsecret.json',
      '/....//secret.json',
      '/%c0%ae%c0%ae/secret.json',
      '/..;/secret.json',
      '/%',
    ];
    for (const p of paths) {
      const r = await raw(hub.port, p);
      expect([400, 404], p).toContain(r.status);
      expect(r.body, p).not.toContain(SECRET);
    }
  });

  it('safeResolve stays inside the root', () => {
    expect(safeResolve('/srv/dist', '/a/b.js')).toBe('/srv/dist/a/b.js');
    expect(safeResolve('/srv/dist', '/')).toBe('/srv/dist');
    expect(safeResolve('/srv/dist', '/../x')).toBeNull();
    expect(safeResolve('/srv/dist', '/..%2fx')).toBeNull(); // decodes to ../x
    expect(safeResolve('/srv/dist', '/a\\b')).toBeNull();
    expect(safeResolve('/srv/dist', '/a%00')).toBeNull();
    expect(safeResolve('/srv/dist', '/%E0%A4%A')).toBeNull();
    expect(safeResolve('/srv/dist', '/../dist2/x')).toBeNull();
  });

  it('answers 503 with a hint when dist/index.html is missing', async () => {
    const empty = mkdtempSync(join(tmpdir(), 'agr-empty-'));
    const h = await startHub({ port: 0, host: '127.0.0.1', staticDir: empty });
    try {
      const r = await raw(h.port, '/');
      expect(r.status).toBe(503);
      expect(r.body).toContain('Run npm run build first');
      expect((await raw(h.port, '/healthz')).status).toBe(200);
    } finally {
      await h.close();
      rmSync(empty, { recursive: true, force: true });
    }
  });
});

describe('cli args', () => {
  it('parses flags and env', () => {
    expect(parseArgs([], {})).toEqual({ port: 5180, host: '0.0.0.0', noStatic: false, noQr: false, dist: null });
    expect(parseArgs(['--port', '4412', '--host', '127.0.0.1', '--no-static', '--no-qr', '--dist', 'x'], {})).toEqual({
      port: 4412,
      host: '127.0.0.1',
      noStatic: true,
      noQr: true,
      dist: 'x',
    });
    expect(parseArgs([], { PORT: '9000' }).port).toBe(9000);
    expect(parseArgs(['--port', '0'], {}).port).toBe(0);
    expect(() => parseArgs(['--port', 'abc'], {})).toThrow();
    expect(() => parseArgs(['--port', '70000'], {})).toThrow();
  });

  it('reports urls for a fixed host', () => {
    expect(hub.urls).toEqual([`http://127.0.0.1:${hub.port}/`]);
  });
});

// ---- websocket ----

class Client {
  ws: WebSocket;
  frames: S2C[] = [];
  closed: Promise<number>;
  peer = '';
  key = '';
  private waiters: (() => void)[] = [];
  constructor(port: number, path = '/ws') {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}${path}`);
    this.ws.on('message', (d, bin) => {
      if (bin) return;
      this.frames.push(JSON.parse(d.toString()) as S2C);
      for (const w of this.waiters.splice(0)) w();
    });
    this.ws.on('error', () => {});
    this.closed = new Promise((ok) => this.ws.on('close', (code) => ok(code)));
  }
  open(): Promise<void> {
    return new Promise((ok, fail) => {
      if (this.ws.readyState === WebSocket.OPEN) return ok();
      this.ws.once('open', () => ok());
      this.ws.once('error', fail);
      this.ws.once('unexpected-response', () => fail(new Error('rejected')));
    });
  }
  send(m: unknown): void {
    this.ws.send(typeof m === 'string' ? m : JSON.stringify(m));
  }
  async until(pred: (f: S2C) => boolean, ms = 3000): Promise<S2C> {
    const deadline = Date.now() + ms;
    let from = 0;
    for (;;) {
      for (; from < this.frames.length; from++) if (pred(this.frames[from])) return this.frames[from];
      const left = deadline - Date.now();
      if (left <= 0) throw new Error(`timeout waiting; saw ${JSON.stringify(this.frames)}`);
      await new Promise<void>((ok) => {
        const t = setTimeout(ok, left);
        this.waiters.push(() => (clearTimeout(t), ok()));
      });
    }
  }
  async hello(extra: Record<string, unknown> = {}): Promise<Extract<S2C, { t: 'welcome' }>> {
    await this.open();
    this.send({ t: 'hello', v: 1, ...extra });
    const w = (await this.until((f) => f.t === 'welcome')) as Extract<S2C, { t: 'welcome' }>;
    this.peer = w.peer;
    this.key = w.key;
    return w;
  }
}

const clients: Client[] = [];
const mk = (port = hub.port, path?: string): Client => {
  const c = new Client(port, path);
  clients.push(c);
  return c;
};
afterAll(() => {
  for (const c of clients) c.ws.terminate();
});

describe('websocket relay', () => {
  it('two clients see each other in the lobby and in a named room and get updates', async () => {
    const a = mk();
    const b = mk();
    const wa = await a.hello();
    const wb = await b.hello();
    expect(wa.resumed).toBe(false);
    await a.until((f) => f.t === 'joined' && f.room === '' && f.peer === wb.peer);
    a.send({ t: 'join', room: 'agr-test' });
    b.send({ t: 'join', room: 'agr-test' });
    await a.until((f) => f.t === 'joined' && f.room === 'agr-test' && f.peer === wb.peer);
    const snap = await b.until((f) => f.t === 'room' && f.room === 'agr-test');
    expect(snap.t === 'room' && snap.peers.map((p) => p.peer).sort()).toEqual([wa.peer, wb.peer].sort());
    a.send({ t: 'p', room: 'agr-test', patch: { n: 1, name: 'ann' } });
    const up = await b.until((f) => f.t === 'updated' && f.room === 'agr-test');
    expect(up).toEqual({ t: 'updated', room: 'agr-test', peer: wa.peer, presence: { n: 1, name: 'ann' } });
    a.send({ t: 'p', room: '', patch: { lobby: true } });
    await b.until((f) => f.t === 'updated' && f.room === '' && f.peer === wa.peer);
    b.send({ t: 'leave', room: 'agr-test' });
    await a.until((f) => f.t === 'left' && f.room === 'agr-test' && f.peer === wb.peer);
  });

  it('only upgrades on /ws', async () => {
    const c = mk(hub.port, '/other');
    await expect(c.open()).rejects.toBeTruthy();
  });

  it('an oversized frame closes the socket (1009) and the hub keeps serving', async () => {
    const a = mk();
    await a.hello();
    a.ws.send('x'.repeat(9000));
    expect(await a.closed).toBe(1009);
    expect((await raw(hub.port, '/healthz')).status).toBe(200);
    const b = mk();
    await b.hello();
  });

  it('binary frames are rejected without closing', async () => {
    const a = mk();
    await a.hello();
    a.ws.send(Buffer.from([0, 1, 2, 3]));
    const e = await a.until((f) => f.t === 'error');
    expect(e).toEqual({ t: 'error', code: 'invalid_argument' });
    expect(a.ws.readyState).toBe(WebSocket.OPEN);
  });

  it('answers a wrong protocol version with bad_version and closes', async () => {
    const a = mk();
    await a.open();
    a.send({ t: 'hello', v: 99 });
    await a.until((f) => f.t === 'error' && f.code === 'bad_version');
    await a.closed;
  });

  it('resumes a dropped socket inside the grace window without the others noticing', async () => {
    const a = mk();
    const b = mk();
    const wa = await a.hello();
    await b.hello();
    a.send({ t: 'join', room: 'resume-room' });
    b.send({ t: 'join', room: 'resume-room' });
    await b.until((f) => f.t === 'room' && f.room === 'resume-room');
    await a.until((f) => f.t === 'joined' && f.room === 'resume-room');
    a.send({ t: 'p', room: 'resume-room', patch: { s: 5 } });
    await b.until((f) => f.t === 'updated' && f.room === 'resume-room');
    a.ws.terminate();
    await a.closed;
    const a2 = mk();
    const w2 = await a2.hello({ peer: wa.peer, key: wa.key });
    expect(w2).toMatchObject({ resumed: true, peer: wa.peer });
    const snap = await a2.until((f) => f.t === 'room' && f.room === 'resume-room');
    expect(snap.t === 'room' && snap.peers.find((p) => p.peer === wa.peer)?.presence).toEqual({ s: 5 });
    await new Promise((r) => setTimeout(r, 150));
    expect(b.frames.some((f) => f.t === 'left' && f.peer === wa.peer)).toBe(false);
  });

  it('a clean close (1000) removes the peer at once', async () => {
    const a = mk();
    const b = mk();
    const wa = await a.hello();
    await b.hello();
    a.ws.close(1000);
    await b.until((f) => f.t === 'left' && f.room === '' && f.peer === wa.peer);
  });

  it('survives fuzzed frames over real sockets', async () => {
    let seed = 99;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    const probe = mk();
    await probe.hello();
    const fuzzers = [mk(), mk(), mk()];
    for (const f of fuzzers) await f.open();
    for (let i = 0; i < 3000; i++) {
      const f = fuzzers[i % 3];
      if (f.ws.readyState !== WebSocket.OPEN) continue;
      const r = rnd();
      if (r < 0.3) f.ws.send(Buffer.from(Array.from({ length: Math.floor(rnd() * 64) }, () => Math.floor(rnd() * 256))));
      else if (r < 0.5) f.ws.send(Array.from({ length: Math.floor(rnd() * 50) }, () => String.fromCharCode(Math.floor(rnd() * 256))).join(''));
      else f.ws.send(JSON.stringify({ t: ['hello', 'join', 'p', 'leave', 'x'][Math.floor(rnd() * 5)], v: 1, room: ['', 'a', '__proto__', 5][Math.floor(rnd() * 4)], patch: { [['a', '__proto__', 'b'][Math.floor(rnd() * 3)]]: rnd() } }));
      if (i % 500 === 0) await new Promise((ok) => setTimeout(ok, 5));
    }
    await new Promise((ok) => setTimeout(ok, 200));
    expect((await raw(hub.port, '/healthz')).status).toBe(200);
    expect(probe.ws.readyState).toBe(WebSocket.OPEN);
    const fresh = mk();
    await fresh.hello();
    expect(hub.stats().peers).toBeGreaterThan(0);
  });
});

describe('static media ranges', () => {
  function rawBin(port: number, path: string, method = 'GET', headers: Record<string, string> = {}): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; body: Buffer }> {
    return new Promise((ok, fail) => {
      const req = request({ host: '127.0.0.1', port, path, method, headers }, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (d: Buffer) => chunks.push(d));
        res.on('end', () => ok({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) }));
      });
      req.on('error', fail);
      req.end();
    });
  }
  const bytes = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => (from + i) % 256);

  it('serves the full file as audio/mpeg with Accept-Ranges and a day of cache', async () => {
    const r = await rawBin(hub.port, '/music/a.mp3');
    expect(r.status).toBe(200);
    expect(r.headers['content-type']).toBe('audio/mpeg');
    expect(r.headers['accept-ranges']).toBe('bytes');
    expect(r.headers['content-length']).toBe('1000');
    expect(r.headers['cache-control']).toBe('max-age=86400');
    expect(r.body.length).toBe(1000);
  });

  it('answers bytes=a-b with 206', async () => {
    const r = await rawBin(hub.port, '/music/a.mp3', 'GET', { Range: 'bytes=10-19' });
    expect(r.status).toBe(206);
    expect(r.headers['content-range']).toBe('bytes 10-19/1000');
    expect(r.headers['content-length']).toBe('10');
    expect([...r.body]).toEqual(bytes(10, 19));
  });

  it('answers open-ended, suffix and clamped ranges', async () => {
    const open = await rawBin(hub.port, '/music/a.mp3', 'GET', { Range: 'bytes=990-' });
    expect(open.status).toBe(206);
    expect(open.headers['content-range']).toBe('bytes 990-999/1000');
    expect([...open.body]).toEqual(bytes(990, 999));
    const suffix = await rawBin(hub.port, '/music/a.mp3', 'GET', { Range: 'bytes=-5' });
    expect(suffix.status).toBe(206);
    expect(suffix.headers['content-range']).toBe('bytes 995-999/1000');
    expect(suffix.body.length).toBe(5);
    const big = await rawBin(hub.port, '/music/a.mp3', 'GET', { Range: 'bytes=-5000' });
    expect(big.headers['content-range']).toBe('bytes 0-999/1000');
    const clamp = await rawBin(hub.port, '/music/a.mp3', 'GET', { Range: 'bytes=900-5000' });
    expect(clamp.headers['content-range']).toBe('bytes 900-999/1000');
    const zero = await rawBin(hub.port, '/music/a.mp3', 'GET', { Range: 'bytes=0-0' });
    expect(zero.status).toBe(206);
    expect(zero.body.length).toBe(1);
  });

  it('answers unsatisfiable ranges with 416', async () => {
    for (const range of ['bytes=1000-', 'bytes=5000-6000', 'bytes=-0']) {
      const r = await rawBin(hub.port, '/music/a.mp3', 'GET', { Range: range });
      expect(r.status, range).toBe(416);
      expect(r.headers['content-range'], range).toBe('bytes */1000');
    }
  });

  it('ignores malformed ranges and non-media ranges', async () => {
    expect((await rawBin(hub.port, '/music/a.mp3', 'GET', { Range: 'bytes=abc' })).status).toBe(200);
    expect((await rawBin(hub.port, '/music/a.mp3', 'GET', { Range: 'bytes=0-1,5-6' })).status).toBe(200);
    expect((await rawBin(hub.port, '/assets/app-abc123.js', 'GET', { Range: 'bytes=0-3' })).status).toBe(200);
  });

  it('supports HEAD with and without a range', async () => {
    const h = await rawBin(hub.port, '/music/a.mp3', 'HEAD');
    expect(h.status).toBe(200);
    expect(h.headers['content-length']).toBe('1000');
    expect(h.body.length).toBe(0);
    const hr = await rawBin(hub.port, '/music/a.mp3', 'HEAD', { Range: 'bytes=0-9' });
    expect(hr.status).toBe(206);
    expect(hr.headers['content-length']).toBe('10');
    expect(hr.body.length).toBe(0);
  });

  it('keeps the traversal guard for media paths', async () => {
    for (const p of ['/music/../../secret.json', '/music/..%2f..%2fsecret.json', '/../music/a.mp3']) {
      const r = await rawBin(hub.port, p, 'GET', { Range: 'bytes=0-5' });
      expect([400, 404], p).toContain(r.status);
      expect(r.body.toString()).not.toContain(SECRET);
    }
  });
});
