import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import type { IncomingMessage } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Writable } from 'node:stream';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseRange, safeResolve, serveStatic, TYPES } from './static.ts';

// A fixed 100-byte payload so ranges are easy to check: byte i holds the character i % 10.
const PAYLOAD = Buffer.from(Array.from({ length: 100 }, (_, i) => String(i % 10)).join(''));

class FakeRes extends Writable {
  status = 0;
  headers: Record<string, string | number> = {};
  chunks: Buffer[] = [];
  writeHead(status: number, headers: Record<string, string | number>) {
    this.status = status;
    this.headers = { ...headers };
    return this;
  }
  _write(chunk: Buffer | string, _enc: BufferEncoding, cb: (e?: Error | null) => void): void {
    this.chunks.push(Buffer.from(chunk));
    cb();
  }
  get body(): Buffer {
    return Buffer.concat(this.chunks);
  }
}

/** Runs serveStatic with a fake request and resolves once the response has finished. */
function get(root: string, url: string, opts: { method?: string; range?: string } = {}): Promise<FakeRes> {
  const req = {
    method: opts.method ?? 'GET',
    url,
    headers: opts.range === undefined ? {} : { range: opts.range },
  } as unknown as IncomingMessage;
  const res = new FakeRes();
  return new Promise((resolve, reject) => {
    res.on('finish', () => resolve(res));
    res.on('error', reject);
    serveStatic(root, req, res as unknown as Parameters<typeof serveStatic>[2]);
    // responses that end without a body (HEAD, errors written with end()) still emit finish
  });
}

let base = '';
let root = '';
let empty = '';
let outside = '';

beforeAll(() => {
  base = mkdtempSync(join(tmpdir(), 'timecase-static-'));
  root = join(base, 'dist');
  empty = join(base, 'empty');
  outside = join(base, 'outside');
  mkdirSync(root);
  mkdirSync(empty);
  mkdirSync(outside);
  writeFileSync(join(root, 'index.html'), '<!doctype html><title>x</title>');
  writeFileSync(join(root, 'app.js'), 'console.log(1);');
  writeFileSync(join(root, 'track.mp3'), PAYLOAD);
  writeFileSync(join(root, 'weird.bin'), 'x');
  mkdirSync(join(root, 'assets'));
  writeFileSync(join(root, 'assets', 'a.js'), 'a');
  mkdirSync(join(root, 'music'));
  writeFileSync(join(root, 'music', 'lobby.mp3'), PAYLOAD);
  writeFileSync(join(empty, 'other.txt'), 'nothing');
  writeFileSync(join(outside, 'secret.mp3'), 'SECRET');
  symlinkSync(join(outside, 'secret.mp3'), join(root, 'leak.mp3'));
  writeFileSync(join(base, 'secret.txt'), 'top secret');
});

afterAll(() => {
  rmSync(base, { recursive: true, force: true });
});

describe('HTTP Range on media (PLAN 6.1, iOS audio)', () => {
  it('206 for a closed range', async () => {
    const r = await get(root, '/track.mp3', { range: 'bytes=0-9' });
    expect(r.status).toBe(206);
    expect(r.headers['Content-Range']).toBe('bytes 0-9/100');
    expect(r.headers['Content-Length']).toBe(10);
    expect(r.body.toString()).toBe('0123456789');
    expect(r.headers['Accept-Ranges']).toBe('bytes');
  });

  it('206 for an open-ended range runs to the last byte', async () => {
    const r = await get(root, '/track.mp3', { range: 'bytes=90-' });
    expect(r.status).toBe(206);
    expect(r.headers['Content-Range']).toBe('bytes 90-99/100');
    expect(r.body.toString()).toBe('0123456789'); // bytes 90..99 hold 0..9
  });

  it('206 for a suffix range returns the last N bytes', async () => {
    const r = await get(root, '/track.mp3', { range: 'bytes=-5' });
    expect(r.status).toBe(206);
    expect(r.headers['Content-Range']).toBe('bytes 95-99/100');
    expect(r.headers['Content-Length']).toBe(5);
    expect(r.body.toString()).toBe('56789');
  });

  it('a suffix longer than the file is the whole file', async () => {
    const r = await get(root, '/track.mp3', { range: 'bytes=-500' });
    expect(r.status).toBe(206);
    expect(r.headers['Content-Range']).toBe('bytes 0-99/100');
    expect(r.body.length).toBe(100);
  });

  it('an end past the file is clipped', async () => {
    const r = await get(root, '/track.mp3', { range: 'bytes=50-999999' });
    expect(r.status).toBe(206);
    expect(r.headers['Content-Range']).toBe('bytes 50-99/100');
  });

  it('416 when the start is beyond the file, with the size in Content-Range', async () => {
    const r = await get(root, '/track.mp3', { range: 'bytes=100-' });
    expect(r.status).toBe(416);
    expect(r.headers['Content-Range']).toBe('bytes */100');
    expect(r.body.toString()).toBe('Range not satisfiable');
  });

  it('416 for a zero-length suffix', async () => {
    const r = await get(root, '/track.mp3', { range: 'bytes=-0' });
    expect(r.status).toBe(416);
  });

  it('multi-range and malformed ranges are ignored and the whole file is served', async () => {
    for (const range of ['bytes=0-1,3-4', 'bytes=5-2', 'bytes=', 'items=0-3', 'bytes=abc']) {
      const r = await get(root, '/track.mp3', { range });
      expect(r.status, range).toBe(200);
      expect(r.body.length, range).toBe(100);
    }
  });

  it('a full 200 carries Content-Length and Accept-Ranges for media', async () => {
    const r = await get(root, '/track.mp3');
    expect(r.status).toBe(200);
    expect(r.headers['Content-Length']).toBe(100);
    expect(r.headers['Accept-Ranges']).toBe('bytes');
    expect(r.headers['Content-Type']).toBe('audio/mpeg');
    expect(r.headers['Cache-Control']).toBe('max-age=86400');
  });

  it('ranges are only honoured for audio; a text file ignores the header', async () => {
    const r = await get(root, '/app.js', { range: 'bytes=0-3' });
    expect(r.status).toBe(200);
    expect(r.body.toString()).toBe('console.log(1);');
    expect(r.headers['Accept-Ranges']).toBeUndefined();
  });

  it('nested music files are served with ranges too', async () => {
    const r = await get(root, '/music/lobby.mp3', { range: 'bytes=-3' });
    expect(r.status).toBe(206);
    expect(r.body.toString()).toBe('789');
  });

  it('HEAD returns the headers and no body', async () => {
    const r = await get(root, '/track.mp3', { method: 'HEAD', range: 'bytes=0-9' });
    expect(r.status).toBe(206);
    expect(r.headers['Content-Length']).toBe(10);
    expect(r.body.length).toBe(0);
  });
});

describe('static serving', () => {
  it('serves index.html at / and with a query string', async () => {
    const a = await get(root, '/');
    expect(a.status).toBe(200);
    expect(a.headers['Content-Type']).toBe('text/html; charset=utf-8');
    expect(a.headers['Cache-Control']).toBe('no-cache');
    const b = await get(root, '/?debug&seed=4#top');
    expect(b.status).toBe(200);
  });

  it('a directory serves its index.html', async () => {
    const r = await get(root, '/assets/..');
    expect(r.status).toBe(200);
  });

  it('immutable cache for /assets/, javascript content type', async () => {
    const r = await get(root, '/assets/a.js');
    expect(r.status).toBe(200);
    expect(r.headers['Cache-Control']).toBe('max-age=31536000, immutable');
    expect(r.headers['Content-Type']).toBe('text/javascript; charset=utf-8');
    expect(r.headers['X-Content-Type-Options']).toBe('nosniff');
  });

  it('405 for methods other than GET and HEAD', async () => {
    const r = await get(root, '/index.html', { method: 'POST' });
    expect(r.status).toBe(405);
  });

  it('400 for traversal, encoded traversal and backslashes', async () => {
    for (const url of ['/../secret.txt', '/%2e%2e/secret.txt', '/%2e%2e%2fsecret.txt', '/a\\b.js', '/%E0%A4%A']) {
      const r = await get(root, url);
      expect(r.status, url).toBe(400);
    }
  });

  it('404 for a missing file and for an unknown extension', async () => {
    expect((await get(root, '/nope.mp3')).status).toBe(404);
    expect((await get(root, '/weird.bin')).status).toBe(404);
  });

  it('404 for a symlink inside dist that leads outside it', async () => {
    const r = await get(root, '/leak.mp3', { range: 'bytes=0-2' });
    expect(r.status).toBe(404);
    expect(r.body.toString()).not.toContain('SECRET');
  });

  it('503 with a hint when dist has no index.html', async () => {
    const r = await get(empty, '/');
    expect(r.status).toBe(503);
    expect(r.body.toString()).toBe('Run npm run build first');
  });

  it('the content type table covers the audio the game ships', () => {
    expect(TYPES['.mp3']).toBe('audio/mpeg');
    expect(TYPES['.webmanifest']).toBe('application/manifest+json; charset=utf-8');
  });
});

describe('parseRange and safeResolve', () => {
  it('parses the forms of a single bytes range', () => {
    expect(parseRange('bytes=0-9', 100)).toEqual({ start: 0, end: 9 });
    expect(parseRange('bytes=10-', 100)).toEqual({ start: 10, end: 99 });
    expect(parseRange('bytes=-1', 100)).toEqual({ start: 99, end: 99 });
    expect(parseRange('bytes=0-0', 1)).toEqual({ start: 0, end: 0 });
    expect(parseRange('bytes=0-9', 0)).toBe('unsatisfiable');
    expect(parseRange('bytes=', 100)).toBeNull();
    expect(parseRange('nonsense', 100)).toBeNull();
  });

  it('keeps paths inside the root', () => {
    expect(safeResolve('/srv/dist', '/index.html')).toBe('/srv/dist/index.html');
    expect(safeResolve('/srv/dist', '/../etc/passwd')).toBeNull();
    expect(safeResolve('/srv/dist', '/a%00b')).toBeNull();
  });
});
