// LAN hub (PLAN 3.11): serves the built game over http and relays presence over WebSocket at /ws.
// The relay logic lives in relay.ts (socket-free); this file only adapts sockets to it.
import { createServer } from 'node:http';
import type { Socket } from 'node:net';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import { LAN_LIMITS } from '../src/net/lanWire.ts';
import { bannerLines, lanUrls } from './lanInfo.ts';
import { Relay } from './relay.ts';
import { safeResolve, serveStatic, text } from './static.ts';

export { safeResolve };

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
  /** Relay counters (peers incl. those in grace, open sockets, named rooms). */
  stats(): { peers: number; connected: number; rooms: number };
  close(): Promise<void>;
}

const here = fileURLToPath(new URL('.', import.meta.url));
const DEFAULT_DIST = resolve(here, '..', 'dist');
const MAX_BUFFERED = 1 << 20; // a phone that cannot keep up is cut loose and resumes

export async function startHub(opts: HubOptions = {}): Promise<HubHandle> {
  const host = opts.host ?? '0.0.0.0';
  const root = opts.staticDir === null ? null : resolve(opts.staticDir ?? DEFAULT_DIST);
  const relay = new Relay();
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

  const wss = new WebSocketServer({ noServer: true, maxPayload: LAN_LIMITS.frameBytes });
  wss.on('connection', (ws: WebSocket) => {
    ws.on('error', () => {}); // oversize or protocol errors: ws closes the socket itself
    const kill = (code: number): void => {
      try {
        ws.close(code === 1005 || code === 1006 ? 1000 : code);
      } catch {
        /* already closed */
      }
      setTimeout(() => ws.terminate(), 1000).unref();
    };
    const conn = relay.connect((frame) => {
      if (ws.readyState !== ws.OPEN) return;
      if (ws.bufferedAmount > MAX_BUFFERED) return void ws.terminate();
      ws.send(frame);
    }, kill);
    ws.on('message', (data, isBinary) => {
      conn.receive(isBinary ? data : data.toString());
    });
    ws.on('close', (code) => conn.close(code));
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
    server.listen(opts.port ?? 5180, host, () => ok());
  });
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : (opts.port ?? 0);
  let urls = host === '0.0.0.0' || host === '::' ? lanUrls(port) : [`http://${host}:${port}/`];
  if (urls.length === 0) urls = [`http://127.0.0.1:${port}/`];

  return {
    port,
    urls,
    stats: () => relay.stats(),
    close: () =>
      new Promise<void>((ok) => {
        relay.dispose();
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
  });
  const qr = !args.noQr && hub.urls[0] ? await renderQr(hub.urls[0]) : null;
  console.log(bannerLines(hub.urls, hub.port, qr).join('\n'));
  const stop = (): void => {
    void hub.close().then(() => process.exit(0));
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  // a relay must outlive any single bad frame
  process.on('uncaughtException', (err) => console.error('hub error:', err.message));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
