// Static file serving for the built game (PLAN 8). Ported unchanged from express, including HTTP Range.
import { createReadStream, existsSync, realpathSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, resolve, sep } from 'node:path';

export const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
};

export function text(res: ServerResponse, status: number, body: string): void {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

/** Resolve a request path to a file inside root, or null for anything that escapes it. */
export function safeResolve(root: string, urlPath: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (decoded.includes('\0') || decoded.includes('\\')) return null;
  const target = resolve(root, '.' + (decoded.startsWith('/') ? decoded : '/' + decoded));
  if (target !== root && !target.startsWith(root + sep)) return null;
  return target;
}

export function serveStatic(root: string, req: IncomingMessage, res: ServerResponse): void {
  if (req.method !== 'GET' && req.method !== 'HEAD') return text(res, 405, 'Method not allowed');
  const index = resolve(root, 'index.html');
  if (!existsSync(index)) return text(res, 503, 'Run npm run build first');
  const pathname = (req.url ?? '/').split('?')[0].split('#')[0];
  let file = safeResolve(root, pathname === '/' ? '/index.html' : pathname);
  if (!file) return text(res, 400, 'Bad request');
  let size = 0;
  try {
    if (statSync(file).isDirectory()) file = resolve(file, 'index.html');
    const st = statSync(file);
    if (!st.isFile()) return text(res, 404, 'Not found');
    size = st.size;
    // a symlink inside dist must not lead outside it
    const real = realpathSync(file);
    const realRoot = realpathSync(root);
    if (real !== realRoot && !real.startsWith(realRoot + sep)) return text(res, 404, 'Not found');
  } catch {
    return text(res, 404, 'Not found');
  }
  const type = TYPES[extname(file).toLowerCase()];
  if (!type) return text(res, 404, 'Not found');
  const rel = file.slice(root.length).split(sep).join('/');
  const media = type.startsWith('audio/');
  // the engravings (public/deck) keep their names for good: the browser may keep them for a week
  const cache = rel.startsWith('/assets/') ? 'max-age=31536000, immutable' : rel.startsWith('/deck/') ? 'public, max-age=604800' : media ? 'max-age=86400' : 'no-cache';
  const headers: Record<string, string | number> = {
    'Content-Type': type,
    'Cache-Control': cache,
    'X-Content-Type-Options': 'nosniff',
  };
  let status = 200;
  let range: { start: number; end: number } | null = null;
  if (media) {
    headers['Accept-Ranges'] = 'bytes';
    const hdr = req.headers.range;
    if (typeof hdr === 'string') {
      const r = parseRange(hdr, size);
      if (r === 'unsatisfiable') {
        res.writeHead(416, { 'Content-Range': `bytes */${size}`, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
        return void res.end('Range not satisfiable');
      }
      range = r;
    }
  }
  if (range) {
    status = 206;
    headers['Content-Range'] = `bytes ${range.start}-${range.end}/${size}`;
    headers['Content-Length'] = range.end - range.start + 1;
  } else headers['Content-Length'] = size;
  res.writeHead(status, headers);
  if (req.method === 'HEAD') return void res.end();
  const stream = range ? createReadStream(file, { start: range.start, end: range.end }) : createReadStream(file);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
}

/**
 * Parse a single `bytes=` range. Returns null when the header should be ignored (serve the whole file),
 * or 'unsatisfiable' for a 416. Multi-range requests are ignored (full 200), which the spec allows.
 */
export function parseRange(header: string, size: number): { start: number; end: number } | 'unsatisfiable' | null {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m) return null;
  const [, a, b] = m;
  if (a === '' && b === '') return null;
  let start: number;
  let end: number;
  if (a === '') {
    const n = Number(b);
    if (n === 0) return 'unsatisfiable';
    start = Math.max(0, size - n);
    end = size - 1;
  } else {
    start = Number(a);
    end = b === '' ? size - 1 : Math.min(Number(b), size - 1);
    if (b !== '' && Number(b) < start) return null; // malformed: ignore
  }
  if (size === 0 || start >= size) return 'unsatisfiable';
  return { start, end };
}
