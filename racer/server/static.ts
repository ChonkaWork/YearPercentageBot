// Static file serving for the built game (PLAN 3.11).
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
  '.ico': 'image/x-icon',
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
  const cache = rel.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-cache';
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': size,
    'Cache-Control': cache,
    'X-Content-Type-Options': 'nosniff',
  });
  if (req.method === 'HEAD') return void res.end();
  const stream = createReadStream(file);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
}
