// WS0 minimal hub: serves dist/ statically, answers GET /healthz and accepts (but ignores)
// WebSocket upgrades on /ws. WS12 replaces this file with the full relay (PLAN 3.11).
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';

export interface HubOptions {
  port?: number; // 0 = random
  host?: string;
  staticDir?: string | null; // null = relay only (--no-static)
  qr?: boolean;
  log?: (line: string) => void;
}

export interface HubHandle {
  port: number;
  urls: string[];
  close(): Promise<void>;
}

const here = fileURLToPath(new URL('.', import.meta.url));
const DEFAULT_DIST = resolve(here, '..', 'dist');

const TYPES: Record<string, string> = {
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

function text(res: ServerResponse, status: number, body: string): void {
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

function serveStatic(root: string, req: IncomingMessage, res: ServerResponse): void {
  if (req.method !== 'GET' && req.method !== 'HEAD') return text(res, 405, 'Method not allowed');
  const index = resolve(root, 'index.html');
  if (!existsSync(index)) return text(res, 503, 'Run npm run build first');
  const pathname = (req.url ?? '/').split('?')[0].split('#')[0];
  let file = safeResolve(root, pathname === '/' ? '/index.html' : pathname);
  if (!file) return text(res, 400, 'Bad request');
  try {
    if (statSync(file).isDirectory()) file = resolve(file, 'index.html');
    if (!statSync(file).isFile()) return text(res, 404, 'Not found');
  } catch {
    return text(res, 404, 'Not found');
  }
  const ext = extname(file).toLowerCase();
  const type = TYPES[ext];
  if (!type) return text(res, 404, 'Not found');
  const rel = file.slice(root.length).split(sep).join('/');
  const cache = rel.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-cache';
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' });
  if (req.method === 'HEAD') return void res.end();
  createReadStream(file).pipe(res);
}

function isPrivate(ip: string): boolean {
  return /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
}

function lanUrls(port: number): string[] {
  const ips: string[] = [];
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) ips.push(a.address);
  }
  ips.sort((a, b) => Number(isPrivate(b)) - Number(isPrivate(a)));
  return ips.map((ip) => `http://${ip}:${port}/`);
}

export async function startHub(opts: HubOptions = {}): Promise<HubHandle> {
  const host = opts.host ?? '0.0.0.0';
  const root = opts.staticDir === null ? null : resolve(opts.staticDir ?? DEFAULT_DIST);
  const server = createServer((req, res) => {
    const pathname = (req.url ?? '/').split('?')[0];
    if (pathname === '/healthz' && (req.method === 'GET' || req.method === 'HEAD')) return text(res, 200, 'ok');
    if (root === null) return text(res, 404, 'Not found');
    serveStatic(root, req, res);
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 8192 });
  server.on('upgrade', (req, socket, head) => {
    const pathname = (req.url ?? '').split('?')[0];
    if (pathname !== '/ws') {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, () => {
      // WS0: accepted and ignored. WS12 attaches the relay here.
    });
  });

  await new Promise<void>((ok, fail) => {
    server.once('error', fail);
    server.listen(opts.port ?? 5180, host, () => ok());
  });
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : (opts.port ?? 0);
  const urls = host === '0.0.0.0' || host === '::' ? lanUrls(port) : [`http://${host}:${port}/`];

  return {
    port,
    urls,
    close: () =>
      new Promise<void>((ok) => {
        for (const c of wss.clients) c.terminate();
        wss.close();
        server.closeAllConnections?.();
        server.close(() => ok());
      }),
  };
}

export interface CliArgs {
  port: number;
  host: string;
  noStatic: boolean;
  noQr: boolean;
  dist: string | null;
}

export function parseArgs(argv: string[], env: NodeJS.ProcessEnv = process.env): CliArgs {
  const out: CliArgs = {
    port: env.PORT !== undefined && env.PORT !== '' && Number.isInteger(Number(env.PORT)) ? Number(env.PORT) : 5180,
    host: '0.0.0.0',
    noStatic: false,
    noQr: false,
    dist: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--port') out.port = Number(argv[++i]);
    else if (a === '--host') out.host = String(argv[++i]);
    else if (a === '--dist') out.dist = String(argv[++i]);
    else if (a === '--no-static') out.noStatic = true;
    else if (a === '--no-qr') out.noQr = true;
  }
  if (!Number.isInteger(out.port) || out.port < 0 || out.port > 65535) throw new Error('Invalid --port');
  return out;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const hub = await startHub({
    port: args.port,
    host: args.host,
    staticDir: args.noStatic ? null : (args.dist ?? undefined),
  });
  const lines = ['', '  AFTERGLOW RALLY', ''];
  for (const u of hub.urls) lines.push(`  ${u}`);
  lines.push('', '  Both phones must be on this Wi-Fi.');
  lines.push('  If the page does not load: allow Node through the firewall, and check that the router does not');
  lines.push('  isolate Wi-Fi clients (AP / client isolation).');
  lines.push('  Keep this window open while you play.', '');
  console.log(lines.join('\n'));
  if (!args.noQr && hub.urls[0]) {
    const qr = (await import('qrcode-terminal')).default;
    qr.generate(hub.urls[0], { small: true });
  }
  const stop = (): void => {
    void hub.close().then(() => process.exit(0));
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
