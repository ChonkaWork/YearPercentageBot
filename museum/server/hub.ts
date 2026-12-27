// LAN hub (docs/PLAN.md 7): serves the built game over http and hosts the game rooms over WebSocket at /ws.
// The room logic lives in rooms.ts (socket-free); this file only adapts sockets to it.
import { createServer } from 'node:http';
import type { Socket } from 'node:net';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { lampOf } from '../src/content/nights.ts';
import { BANNER_CAMPAIGN, BANNER_CODE, BANNER_RESTORED, fmt } from '../src/content/uk.ts';
import { NIGHTS } from '../src/shared/types.ts';
import { HUB_PORT } from '../src/shared/constants.ts';
import { WIRE_LIMITS } from '../src/shared/wire.ts';
import { CampaignStore } from './campaign.ts';
import { bannerLines, lanUrls } from './lanInfo.ts';
import { Rooms } from './rooms.ts';
import { safeResolve, serveStatic, text } from './static.ts';
import { RoomStore } from './store.ts';

export { safeResolve };

export interface HubOptions {
  port?: number;                  // 0 = random
  host?: string;
  staticDir?: string | null;      // null = rooms only (--no-static)
  dataDir?: string | null;        // null = no autosave (--no-save)
  log?: (line: string) => void;
  tickMs?: number;
  seed?: number | null;           // --seed: the first game of every room is dealt from it (e2e)
  homeCode?: string | null;       // fixed code for the first free room (CLI default '1111', --code to change, --code off to disable)
}

export interface HubHandle {
  port: number;
  urls: string[];
  stats(): { rooms: number; sockets: number };
  close(): Promise<void>;
}

const here = fileURLToPath(new URL('.', import.meta.url));
const DEFAULT_DIST = resolve(here, '..', 'dist');
export const DEFAULT_DATA = resolve(here, '..', '.rooms');
const MAX_BUFFERED = 1 << 20; // a phone that cannot keep up is cut loose and rejoins

export async function startHub(opts: HubOptions = {}): Promise<HubHandle> {
  const host = opts.host ?? '0.0.0.0';
  const root = opts.staticDir === null ? null : resolve(opts.staticDir ?? DEFAULT_DIST);
  const log = opts.log ?? ((l: string) => console.log(l));
  const dataDir = opts.dataDir === null ? null : resolve(opts.dataDir ?? DEFAULT_DATA);
  const store = dataDir === null ? null : new RoomStore(dataDir, { log: (l) => console.error(l) });
  const campaign = new CampaignStore(dataDir);
  const rooms = new Rooms({ store, campaign, homeCode: opts.homeCode ?? null, seed: opts.seed ?? null });
  const restored = rooms.snapshot().map((r) => r.code);
  if (restored.length > 0) log(`  ${fmt(BANNER_RESTORED, { codes: restored.join(', ') })}`);
  const nights = NIGHTS.filter((n) => lampOf(campaign.value, n) > 0).length;
  if (nights > 0) log(`  ${fmt(BANNER_CAMPAIGN, { n: nights })}`);

  const server = createServer((req, res) => {
    const pathname = (req.url ?? '/').split('?')[0];
    if (pathname === '/healthz' && (req.method === 'GET' || req.method === 'HEAD')) return text(res, 200, 'ok');
    if (root === null) return text(res, 404, 'Not found');
    try {
      serveStatic(root, req, res);
    } catch {
      if (!res.headersSent) text(res, 500, 'Server error');
      else res.destroy();
    }
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: WIRE_LIMITS.frameBytes });
  wss.on('connection', (ws: WebSocket) => {
    ws.on('error', () => {}); // oversize or protocol errors: ws closes the socket itself
    const kill = (): void => {
      try {
        ws.close(1000);
      } catch {
        /* already closed */
      }
      setTimeout(() => ws.terminate(), 1000).unref();
    };
    const conn = rooms.connect((frame) => {
      if (ws.readyState !== ws.OPEN) return;
      if (ws.bufferedAmount > MAX_BUFFERED) return void ws.terminate();
      ws.send(frame);
    }, kill);
    ws.on('message', (data, isBinary) => {
      conn.receive(isBinary ? data : data.toString());
    });
    ws.on('close', () => conn.close());
  });

  server.on('upgrade', (req, socket, head) => {
    const pathname = (req.url ?? '').split('?')[0];
    socket.on('error', () => {});
    if (pathname !== '/ws') {
      socket.destroy();
      return;
    }
    (socket as Socket).setNoDelay?.(true);
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });
  server.on('clientError', (_err, socket) => {
    if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
    else socket.destroy();
  });

  await new Promise<void>((ok, fail) => {
    server.once('error', fail);
    server.listen(opts.port ?? HUB_PORT, host, () => ok());
  });
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : (opts.port ?? 0);
  let urls = host === '0.0.0.0' || host === '::' ? lanUrls(port) : [`http://${host}:${port}/`];
  if (urls.length === 0) urls = [`http://127.0.0.1:${port}/`];

  const ticker = setInterval(() => rooms.tick(), opts.tickMs ?? 1000);
  ticker.unref();

  let closing: Promise<void> | null = null;
  return {
    port,
    urls,
    stats: () => rooms.stats(),
    close: () => {
      closing ??= new Promise<void>((ok) => {
        clearInterval(ticker);
        rooms.dispose();
        store?.close();
        for (const c of wss.clients) c.terminate();
        wss.close();
        server.closeAllConnections?.();
        server.close(() => ok());
      });
      return closing;
    },
  };
}

export interface CliArgs {
  port: number;
  host: string;
  noStatic: boolean;
  noQr: boolean;
  noSave: boolean;
  dist: string | null;
  data: string;
  code: string | null;
  seed: number | null;
}

export function parseArgs(argv: string[], env: NodeJS.ProcessEnv = process.env): CliArgs {
  const out: CliArgs = {
    port: env.PORT !== undefined && env.PORT !== '' && Number.isInteger(Number(env.PORT)) ? Number(env.PORT) : HUB_PORT,
    host: '0.0.0.0',
    noStatic: false,
    noQr: false,
    noSave: false,
    dist: null,
    data: DEFAULT_DATA,
    code: '1111',
    seed: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--port') out.port = Number(argv[++i]);
    else if (a === '--host') out.host = String(argv[++i]);
    else if (a === '--dist') out.dist = String(argv[++i]);
    else if (a === '--data') out.data = resolve(String(argv[++i]));
    else if (a === '--no-static') out.noStatic = true;
    else if (a === '--no-qr') out.noQr = true;
    else if (a === '--no-save') out.noSave = true;
    else if (a === '--seed') out.seed = Number(argv[++i]);
    else if (a === '--code') { const c = String(argv[++i]).toUpperCase(); out.code = c === 'OFF' ? null : c; }
  }
  if (!Number.isInteger(out.port) || out.port < 0 || out.port > 65535) throw new Error('Invalid --port');
  if (out.seed !== null && !(Number.isInteger(out.seed) && out.seed >= 0 && out.seed < 2 ** 32)) throw new Error('Invalid --seed (an integer 0..4294967295)');
  if (out.code !== null && !/^[A-Z0-9]{4}$/.test(out.code)) throw new Error('Invalid --code (4 letters or digits, or off)');
  return out;
}

async function renderQr(url: string): Promise<string | null> {
  try {
    const qr = (await import('qrcode-terminal')).default;
    return await new Promise<string>((ok) => qr.generate(url, { small: true }, ok));
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const hub = await startHub({
    port: args.port,
    host: args.host,
    staticDir: args.noStatic ? null : (args.dist ?? undefined),
    dataDir: args.noSave ? null : args.data,
    homeCode: args.code,
    seed: args.seed,
  });
  const qr = !args.noQr && hub.urls[0] ? await renderQr(hub.urls[0]) : null;
  console.log(bannerLines(hub.urls, hub.port, qr).join('\n'));
  if (args.code) console.log(`  ${fmt(BANNER_CODE, { code: args.code })}\n`);
  const stop = (): void => {
    void hub.close().then(() => process.exit(0));
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  // a hub must outlive any single bad frame
  process.on('uncaughtException', (err) => console.error('hub error:', err.message));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
