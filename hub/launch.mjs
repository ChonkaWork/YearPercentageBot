// One window, all games: installs and builds what changed, starts every game's hub on its own
// port, and serves a small game picker on PICKER_PORT. Plain Node, no dependencies.
// Run from the repo root: `npm run lan`. Options: --skip-build, --only racer,express, --port 5190.
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { connect } from 'node:net';
import { networkInterfaces } from 'node:os';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const IS_WIN = process.platform === 'win32';

/** The games. `port` is each game's own default hub port; keep it, phones keep their saves per port. */
const GAMES = [
  { id: 'express', dir: 'express', name: 'Чух-Чух Експрес', port: 5191, kind: 'hub' },
  { id: 'express1', dir: 'express-v1', name: 'Чух-Чух (перша версія)', port: 5231, kind: 'hub' },
  { id: 'detective', dir: 'detective', name: 'Опівнічний гарбуз', port: 5195, kind: 'hub' },
  { id: 'swamp', dir: 'swamp', name: 'Відьмині мочарі', port: 5201, kind: 'hub' },
  { id: 'quilt', dir: 'quilt', name: 'Шито-крито', port: 5211, kind: 'hub' },
  { id: 'office', dir: 'office', name: 'Велика планірка', port: 5221, kind: 'hub' },
  { id: 'kitchen', dir: 'kitchen', name: 'Кубик масла', port: 5251, kind: 'hub' },
  { id: 'towers', dir: 'towers', name: 'Лиса гора', port: 5241, kind: 'hub' },
  { id: 'pysanky', dir: 'pysanky', name: 'Яйце-райце', port: 5261, kind: 'hub' },
  { id: 'seance', dir: 'seance', name: 'Мовчун з горища', port: 5281, kind: 'hub' },
  { id: 'kahli', dir: 'kahli', name: 'Кахлі', port: 5291, kind: 'hub' },
  { id: 'tribe', dir: 'tribe', name: 'Два вогнища', port: 5311, kind: 'hub' },
  { id: 'museum', dir: 'museum', name: 'Руками не чіпати', port: 5301, kind: 'hub' },
  { id: 'timecase', dir: 'timecase', name: 'Тринадцятий удар', port: 5271, kind: 'hub' },
  { id: 'racer', dir: 'racer', name: 'Afterglow Rally', port: 5180, kind: 'hub' },
  { id: 'ashen', dir: 'ashen-veil', name: 'Ashen Veil', port: null, kind: 'static', path: '/ashen-veil/' },
];

function parseArgs(argv) {
  const out = { port: 5190, skipBuild: false, only: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--port') out.port = Number(argv[++i]);
    else if (a === '--skip-build') out.skipBuild = true;
    else if (a === '--only') out.only = String(argv[++i]).split(',').map((s) => s.trim());
  }
  if (!Number.isInteger(out.port) || out.port <= 0 || out.port > 65535) throw new Error('Невірний --port');
  return out;
}

const args = parseArgs(process.argv.slice(2));
const games = GAMES.filter((g) => !args.only || args.only.includes(g.id)).filter((g) => existsSync(join(ROOT, g.dir, 'package.json')));
const state = new Map(games.map((g) => [g.id, { status: 'waiting', note: '', child: null, restarts: [] }]));
const say = (s = '') => process.stdout.write(s + '\n');

// ---------- install and build only what changed ----------

function newestMtime(path) {
  if (!existsSync(path)) return 0;
  const st = statSync(path);
  if (!st.isDirectory()) return st.mtimeMs;
  let max = 0;
  for (const e of readdirSync(path, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    max = Math.max(max, newestMtime(join(path, e.name)));
  }
  return max;
}

function mtime(path) {
  return existsSync(path) ? statSync(path).mtimeMs : 0;
}

function needsInstall(dir) {
  const marker = join(dir, 'node_modules', '.package-lock.json');
  return !existsSync(marker) || mtime(join(dir, 'package-lock.json')) > mtime(marker);
}

function needsBuild(dir) {
  const built = mtime(join(dir, 'dist', 'index.html'));
  if (!built) return true;
  const inputs = ['src', 'public', 'index.html', 'vite.config.ts', 'package-lock.json', 'tsconfig.json', 'tsconfig.app.json'];
  return inputs.some((p) => newestMtime(join(dir, p)) > built);
}

/** Runs an npm command, collecting its output; resolves with the exit code and the output. */
function npm(dir, cmd) {
  return new Promise((done) => {
    const child = spawn('npm', cmd, { cwd: dir, shell: IS_WIN, env: process.env });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('error', (e) => done({ code: 1, out: out + String(e) }));
    child.on('close', (code) => done({ code: code ?? 1, out }));
  });
}

async function prepare(g) {
  const dir = join(ROOT, g.dir);
  const st = state.get(g.id);
  if (needsInstall(dir)) {
    st.status = 'installing';
    say(`  ${g.name}: встановлюю залежності (перший раз або після оновлення, це хвилина-дві)…`);
    const r = await npm(dir, ['ci']);
    if (r.code !== 0) {
      say(`  ${g.name}: npm ci не вдався.\n${tail(r.out)}`);
      st.status = 'broken'; st.note = 'npm ci не вдався';
      return false;
    }
  }
  if (!args.skipBuild && needsBuild(dir)) {
    st.status = 'building';
    say(`  ${g.name}: збираю…`);
    const r = await npm(dir, ['run', 'build']);
    if (r.code !== 0) {
      const hasOld = existsSync(join(dir, 'dist', 'index.html'));
      say(`  ${g.name}: збірка не вдалася${hasOld ? ', запускаю попередню версію' : ''}.\n${tail(r.out)}`);
      if (!hasOld) { st.status = 'broken'; st.note = 'не збирається'; return false; }
    }
  }
  return true;
}

const tail = (s) => s.trim().split('\n').slice(-15).map((l) => '      ' + l).join('\n');

// ---------- game hubs ----------

function startHub(g) {
  const dir = join(ROOT, g.dir);
  const st = state.get(g.id);
  const tsx = join(dir, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const child = spawn(process.execPath, [tsx, 'server/hub.ts', '--port', String(g.port), '--no-qr'], { cwd: dir, env: { ...process.env, PORT: String(g.port) } });
  st.child = child; st.status = 'starting'; st.note = '';
  let err = '';
  child.stdout.on('data', () => {});            // the game's own banner: the picker replaces it
  child.stderr.on('data', (d) => { err += d; if (err.length > 4000) err = err.slice(-4000); });
  child.on('exit', (code) => {
    st.child = null;
    if (shuttingDown) return;
    const busy = /EADDRINUSE/.test(err);
    say(`  ${g.name}: зупинився (код ${code}).${busy ? ` Порт ${g.port} зайнятий: закрий інше вікно з цією грою.` : ''}`);
    if (err.trim()) say(tail(err));
    const now = Date.now();
    st.restarts = st.restarts.filter((t) => now - t < 60_000);
    if (busy || st.restarts.length >= 4) { st.status = 'broken'; st.note = busy ? `порт ${g.port} зайнятий` : 'постійно падає'; return; }
    st.restarts.push(now);
    st.status = 'starting';
    setTimeout(() => { if (!shuttingDown) startHub(g); }, 2000);
  });
}

function portOpen(port) {
  return new Promise((done) => {
    const s = connect({ port, host: '127.0.0.1' });
    const finish = (ok) => { s.destroy(); done(ok); };
    s.setTimeout(800, () => finish(false));
    s.once('connect', () => finish(true));
    s.once('error', () => finish(false));
  });
}

async function refreshStatus() {
  for (const g of games) {
    const st = state.get(g.id);
    if (g.kind === 'static') continue;
    if (st.child && (st.status === 'starting' || st.status === 'up')) st.status = (await portOpen(g.port)) ? 'up' : 'starting';
  }
}

// ---------- picker server ----------

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8' };
const PAGE = join(ROOT, 'hub', 'index.html');

function serveFile(res, file) {
  res.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': file.includes(`${sep}assets${sep}`) ? 'max-age=31536000, immutable' : 'no-cache' });
  createReadStream(file).pipe(res);
}

function serveStatic(res, distDir, rel) {
  const safe = normalize(decodeURIComponent(rel)).replace(/^([/\\]|\.\.[/\\])+/, '');
  let file = join(distDir, safe);
  if (!file.startsWith(distDir)) { res.writeHead(403).end(); return; }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(distDir, 'index.html');
  if (!existsSync(file)) { res.writeHead(404).end('not built'); return; }
  serveFile(res, file);
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://x');
    if (url.pathname === '/status') {
      await refreshStatus();
      const list = games.map((g) => ({ id: g.id, name: g.name, port: g.port, path: g.path ?? null, status: state.get(g.id).status, note: state.get(g.id).note }));
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(list));
      return;
    }
    const st = games.find((g) => g.kind === 'static' && url.pathname.startsWith(g.path));
    if (st) { serveStatic(res, join(ROOT, st.dir, 'dist'), url.pathname.slice(st.path.length)); return; }
    if (url.pathname === '/ashen-veil') { res.writeHead(302, { location: '/ashen-veil/' }).end(); return; }
    if (url.pathname === '/' || url.pathname === '/index.html') { serveFile(res, PAGE); return; }
    res.writeHead(404).end();
  } catch {
    if (!res.headersSent) res.writeHead(500).end();
  }
});

// ---------- banner ----------

function lanIps() {
  const ips = [];
  for (const list of Object.values(networkInterfaces())) for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) ips.push(a.address);
  const rank = (ip) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 3);
  return ips.sort((a, b) => rank(a) - rank(b));
}

function qr(text) {
  for (const g of GAMES) {
    try {
      const req = createRequire(join(ROOT, g.dir, 'package.json'));
      const q = req('qrcode-terminal');
      let out = null;
      q.generate(text, { small: true }, (s) => { out = s; });
      if (out) return out;
    } catch { /* try the next game's node_modules */ }
  }
  return null;
}

const LABEL = { up: 'працює', starting: 'запускається', building: 'збирається', installing: 'встановлюється', waiting: 'чекає', broken: 'не працює' };

async function banner() {
  await refreshStatus();
  const ips = lanIps();
  const main = ips[0] ? `http://${ips[0]}:${args.port}/` : `http://localhost:${args.port}/`;
  say('');
  say('  Ігри на ноуті. Не закривай це вікно, поки граєте.');
  say('');
  for (const g of games) {
    const st = state.get(g.id);
    const where = g.kind === 'static' ? 'соло, без хаба' : `порт ${g.port}`;
    say(`    ${g.name.padEnd(24)} ${(LABEL[st.status] ?? st.status).padEnd(14)} ${where}${st.note ? ` (${st.note})` : ''}`);
  }
  say('');
  say(`  На телефоні відкрий:  ${main}`);
  for (const ip of ips.slice(1)) say(`  або:                 http://${ip}:${args.port}/`);
  const code = qr(main);
  if (code) say('\n' + code.split('\n').map((l) => '  ' + l).join('\n'));
  say('  Телефони мають бути в тій самій Wi-Fi. Зупинити все: Ctrl+C.');
  say('');
}

// ---------- main ----------

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  say('\n  Зупиняю ігри…');
  for (const st of state.values()) st.child?.kill();
  server.close();
  setTimeout(() => process.exit(0), 500);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await new Promise((ok, fail) => {
  server.once('error', (e) => fail(e.code === 'EADDRINUSE' ? new Error(`Порт ${args.port} зайнятий: хаб уже запущений в іншому вікні?`) : e));
  server.listen(args.port, '0.0.0.0', ok);
}).catch((e) => { say('  ' + e.message); process.exit(1); });

say(`\n  Готую ігри (${games.length})…`);
for (const g of games) {
  const ok = await prepare(g);
  if (!ok) continue;
  if (g.kind === 'hub') startHub(g);
  else state.get(g.id).status = existsSync(join(ROOT, g.dir, 'dist', 'index.html')) ? 'up' : 'broken';
}
await new Promise((r) => setTimeout(r, 2500));
await banner();
