// Step 0 definition of done (docs/PLAN.md 14): two windows finish the case through __timecase.step() called in turns, with one hub restart and
// one page reload in the middle; ?solo&debug finishes through __timecase.solve(); ?glyphs shows all sixteen glyphs.
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { dbg, ID, openPhone, phase, playBoth, seatTwo } from './helpers';

async function readyBoth(a: import('@playwright/test').Page, b: import('@playwright/test').Page): Promise<void> {
  await a.getByTestId(ID.swap).click();                              // either may swap; then swap back, the sides are shared
  await expect(a.getByTestId('my-side')).toContainText('Архів');
  await expect(b.getByTestId('my-side')).toContainText('Ніч');
  await b.getByTestId(ID.swap).click();
  await expect(a.getByTestId('my-side')).toContainText('Ніч');
  await a.getByTestId(ID.ready).click();
  await b.getByTestId(ID.ready).click();
  await expect(a.getByTestId(ID.game)).toBeVisible();
  await expect(b.getByTestId(ID.game)).toBeVisible();
}

test('two phones play the case to three stars, over a hub restart and a page reload', async ({ browser }) => {
  const port = Number(process.env.E2E_PORT_RESTART ?? 4376);
  const data = mkdtempSync(join(tmpdir(), 'timecase-e2e-'));
  let hub: ChildProcess | null = null;
  const start = async (): Promise<void> => {
    hub = spawn(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'server/hub.ts', '--port', String(port), '--host', '127.0.0.1', '--no-qr', '--data', data], { stdio: 'ignore' });
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(`http://127.0.0.1:${port}/healthz`)).ok) return; } catch { /* not yet */ }
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('the hub did not start');
  };
  const stop = async (): Promise<void> => {
    const h = hub;
    if (!h) return;
    hub = null;
    await new Promise<void>((ok) => { h.once('exit', () => ok()); h.kill('SIGTERM'); });
  };
  await start();
  try {
    const base = `http://127.0.0.1:${port}`;
    const s = await seatTwo(browser, ['Оля', 'Андрій'], base);
    expect(s.code).toBe('1111');
    await readyBoth(s.a, s.b);
    expect(await phase(s.a)).toBe('play');
    let restarted = false;
    let reloaded = false;
    const steps = await playBoth(s.a, s.b, {
      every: 4,
      between: async (n) => {
        if (n >= 12 && !reloaded) {                                  // a page reload in the middle: the seat comes back by itself
          reloaded = true;
          const before = await dbg(s.a, (api) => JSON.stringify(api.view()));
          await s.a.reload();
          await s.a.waitForFunction(() => '__timecase' in window);
          await expect.poll(() => dbg(s.a, (api) => api.state().status), { timeout: 15_000 }).toBe('game');
          expect(await dbg(s.a, (api) => JSON.stringify(api.view()))).toBe(before);
        } else if (n >= 28 && !restarted) {                          // one hub restart: both phones rejoin and the views are identical
          restarted = true;
          const wants = await Promise.all([s.a, s.b].map((p) => dbg(p, (api) => JSON.stringify(api.view()))));
          await stop();
          await start();
          for (const p of [s.a, s.b]) await expect.poll(() => dbg(p, (api) => api.state().link === 'online' && api.state().connected.every(Boolean)), { timeout: 20_000 }).toBe(true);
          expect(await Promise.all([s.a, s.b].map((p) => dbg(p, (api) => JSON.stringify(api.view()))))).toEqual(wants);
        }
      },
    });
    expect(reloaded && restarted).toBe(true);
    expect(steps).toBeGreaterThan(40);
    await expect(s.a.getByTestId(ID.result)).toBeVisible();
    await expect(s.a.getByTestId('result-score')).toContainText('100');
    await expect(s.b.getByTestId('result-stars')).toContainText('★★★');
    await s.close();
  } finally {
    await stop();
    rmSync(data, { recursive: true, force: true });
  }
});

test('?solo&debug: solve() plays both seats to the result; the strip switches sides', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля', 'solo&debug');
  await expect(page.getByTestId(ID.brief)).toBeVisible();
  await expect(page.getByTestId(ID.soloStrip)).toBeVisible();
  await expect(page.getByTestId('my-side')).toContainText('Ніч');
  await page.getByTestId(ID.soloSwitch).click();
  await expect(page.getByTestId('my-side')).toContainText('Архів');
  await page.getByTestId(ID.soloSwitch).click();
  const n = await dbg(page, (api) => api.solve());
  expect(n).toBeGreaterThan(40);
  await expect(page.getByTestId(ID.result)).toBeVisible();
  await expect(page.getByTestId('result-score')).toContainText('100');
  await close();
});

test('?glyphs shows all sixteen glyphs at 24, 56 and 120 px', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/?glyphs');
  const ids = ['key', 'moon', 'fish', 'star', 'bell', 'cup', 'bird', 'eye', 'sun', 'leaf', 'cross', 'snake', 'poppy', 'acorn', 'daisy', 'clover'];
  for (const id of ids) {
    const cell = page.getByTestId(`glyph-${id}`);
    await expect(cell).toBeVisible();
    expect(await cell.locator('svg').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)))).toEqual([24, 56, 120]);
  }
  await context.close();
});

test('the app shows the title, and the debug API is only there with ?debug', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByTestId(ID.title)).toBeVisible();
  expect(await page.evaluate(() => '__timecase' in window)).toBe(false);
  await context.close();
});
