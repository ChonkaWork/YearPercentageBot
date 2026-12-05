// WS3 helpers on top of helpers.ts: picking and composing by real taps, waiting for the board, sized phones, a hub of the test's own.
import { expect, type Browser, type Page, type TestInfo } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { dbg, ID, prime, tapCell } from './helpers';

/** A tap on the card opens it; «Беру» takes it. */
export async function takeCharm(page: Page, id: string): Promise<void> {
  const btn = page.getByTestId(ID.pick1(id));
  if (!(await btn.isVisible())) await page.getByTestId(`card-${id}`).locator('button').first().click();
  await expect(btn).toBeVisible();
  await btn.click();
}

/** Both phones pick the first charm on the table, the one that has the turn first. Resolves when the game screen shows. */
export async function bothPick(a: Page, b: Page): Promise<void> {
  const aFirst = await dbg(a, (api) => api.view()!.yourTurn);
  for (const p of aFirst ? [a, b] : [b, a]) {
    await expect.poll(async () => dbg(p, (api) => api.view()!.yourTurn)).toBe(true);
    const id = await dbg(p, (api) => api.view()!.offer[0]);
    await takeCharm(p, id);
  }
  await expect(a.getByTestId(ID.game)).toBeVisible();
  await expect(b.getByTestId(ID.game)).toBeVisible();
}

/** The board is mounted (the 3D scene loads lazily) and no cue is playing. */
export const waitIdle = (page: Page): Promise<void> =>
  expect.poll(async () => dbg(page, (api) => api.scene.kind() !== null && !api.scene.busy() && api.scene.cellPoint(12) !== null), { timeout: 20_000 }).toBe(true);

export async function whoHasTheTurn(a: Page, b: Page): Promise<Page> {
  await expect.poll(async () => (await dbg(a, (api) => api.view()!.yourTurn)) || (await dbg(b, (api) => api.view()!.yourTurn))).toBe(true);
  return (await dbg(a, (api) => api.view()!.yourTurn)) ? a : b;
}

/** Four setup placements by real taps and the confirm button, on whichever page has the turn. */
export async function setupByTaps(a: Page, b: Page, cells = [6, 8, 16, 18]): Promise<void> {
  for (const c of cells) {
    const m = await whoHasTheTurn(a, b);
    await waitIdle(m);
    await tapCell(m, c);
    await expect(m.getByTestId(ID.confirm)).toBeEnabled();
    await m.getByTestId(ID.confirm).click();
    await expect.poll(async () => dbg(m, (api) => api.view()!.yourTurn)).toBe(false);
  }
  expect(await dbg(a, (api) => api.view()!.phase)).toBe('play');
}

/** One whole turn by taps: witch, a step, a build, «Готово». Returns when the page's view has moved on. */
export async function turnByTaps(page: Page): Promise<void> {
  await waitIdle(page);
  const v = await dbg(page, (api) => { const x = api.view()!; return { you: x.you, witches: x.witches, seq: x.seq }; });
  const o0 = await dbg(page, (api) => api.turn.options());
  const first = o0.next.find((s) => s.k === 'move' && !s.charm) ?? o0.next.find((s) => !s.charm)!;
  const sel = await dbg(page, (api) => api.turn.state()!.witch);
  if (sel !== first.w) await tapCell(page, v.witches[v.you][first.w]);
  await tapCell(page, first.c);
  const o1 = await dbg(page, (api) => api.turn.options());
  const build = o1.next.find((s) => s.k === 'build' && !s.charm);
  if (build) await tapCell(page, build.c);
  await expect(page.getByTestId(ID.confirm)).toBeEnabled();
  await page.getByTestId(ID.confirm).click();
  await expect.poll(async () => dbg(page, (api) => api.view()!.seq)).toBeGreaterThan(v.seq);
}

export interface Size { width: number; height: number }

/** A phone like the project's own device (so `small` and `portrait` each get their size), optionally resized. */
export async function openSized(browser: Browser, info: TestInfo, name: string, query = 'debug', base = '', size?: Size): Promise<{ page: Page; close(): Promise<void> }> {
  const u = info.project.use;
  const context = await browser.newContext({
    viewport: size ?? u.viewport ?? { width: 360, height: 640 }, userAgent: u.userAgent, deviceScaleFactor: u.deviceScaleFactor ?? 1, isMobile: u.isMobile ?? true, hasTouch: u.hasTouch ?? true,
  });
  const page = await context.newPage();
  await prime(page, name);
  await page.goto(`${base}/?${query}`);
  await expect(page.getByTestId(ID.title).or(page.getByTestId(ID.game))).toBeVisible();
  await page.waitForFunction(() => '__towers' in window);
  return { page, close: () => context.close() };
}

/** A hub of the test's own on `port` with its data dir, so that it can be stopped and started again. */
export interface OwnHub { base: string; stop(): Promise<void>; start(): Promise<void> }
export function ownHub(port: number, dataDir: string): OwnHub {
  let child: ChildProcess | null = null;
  const base = `http://127.0.0.1:${port}`;
  const up = async (): Promise<void> => {
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(`${base}/healthz`)).ok) return; } catch { /* not yet */ }
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error('the hub did not start');
  };
  return {
    base,
    async start() {
      child = spawn('npx', ['tsx', 'server/hub.ts', '--port', String(port), '--host', '127.0.0.1', '--no-qr', '--data', dataDir], { stdio: 'ignore', detached: true });
      await up();
    },
    async stop() {
      const c = child;
      child = null;
      if (!c) return;
      const done = new Promise<void>((r) => c.once('exit', () => r()));
      try { if (c.pid) process.kill(-c.pid, 'SIGTERM'); } catch { c.kill('SIGTERM'); }
      await Promise.race([done, new Promise((r) => setTimeout(r, 3000))]);
      for (let i = 0; i < 40; i++) {
        try { await fetch(`${base}/healthz`); } catch { return; }
        await new Promise((r) => setTimeout(r, 150));
      }
    },
  };
}
