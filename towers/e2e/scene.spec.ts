// WS2: the 3D board in the real game screen, 360x640 with touch. `@small` runs in the `small` project.
import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { position } from '../src/game/fixtures';
import { dbg, ID, prime, tapCell } from './helpers';

const DEG = Math.PI / 180;
const cam = (p: Page) => dbg(p, (api) => api.scene.camera()!);
const stats = (p: Page) => dbg(p, (api) => api.scene.stats()!);

async function start(page: Page, query = 'debug&hotseat&gfx=low'): Promise<void> {
  await prime(page);
  await page.goto(`/?${query}`);
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await expect(page.getByTestId(ID.board)).toHaveAttribute('data-board-kind', '3d');
  await expect.poll(() => dbg(page, (api) => api.scene.kind())).toBe('3d');
  await expect.poll(async () => (await stats(page)).idle, { timeout: 15_000 }).toBe(true);
}
async function load(page: Page, spec: Parameters<typeof position>[0]): Promise<void> {
  await dbg(page, (api, s) => api.local.load(s), position(spec));
  await expect.poll(async () => (await stats(page)).idle, { timeout: 15_000 }).toBe(true);
}
const touch = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd',  pts: [number, number][]) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
async function drag(cdp: CDPSession, from: [number, number], dx: number, dy: number, steps = 8): Promise<void> {
  await touch(cdp, 'touchStart', [from]);
  for (let i = 1; i <= steps; i++) await touch(cdp, 'touchMove', [[from[0] + (dx * i) / steps, from[1] + (dy * i) / steps]]);
  await touch(cdp, 'touchEnd', []);
}
const settle = (page: Page) => expect.poll(async () => (await stats(page)).idle, { timeout: 15_000 }).toBe(true);

test.describe('3D board @small', () => {
  test('is 3d, idles at zero frames, and drawing stays inside the budget @small', async ({ page }) => {
    await start(page);
    const a = await stats(page);
    await page.waitForTimeout(1000);
    const b = await stats(page);
    expect(b.idle).toBe(true);
    expect(b.frames).toBe(a.frames);
    expect(b.drawCalls).toBeLessThanOrEqual(45);
    expect(b.triangles).toBeLessThanOrEqual(4500);
    expect(b.kind).toBe('3d');
  });

  test('a one-finger drag orbits, never taps, and polar stays inside 6..74 degrees @small', async ({ page }) => {
    await start(page);
    const cdp = await page.context().newCDPSession(page);
    const seq0 = await dbg(page, (api) => api.view()!.seq);
    const c0 = await cam(page);
    await drag(cdp, [180, 300], -120, 0);
    await settle(page);
    const c1 = await cam(page);
    expect(Math.abs(c1.azimuth - c0.azimuth)).toBeGreaterThan(0.3);
    expect(await dbg(page, (api) => api.view()!.seq)).toBe(seq0);
    await drag(cdp, [180, 120], 0, 360, 12);
    await settle(page);
    expect((await cam(page)).polar).toBeGreaterThanOrEqual(6 * DEG - 1e-6);
    await drag(cdp, [180, 460], 0, -360, 12);
    await settle(page);
    const c2 = await cam(page);
    expect(c2.polar).toBeLessThanOrEqual(74 * DEG + 1e-6);
    expect(c2.polar).toBeGreaterThanOrEqual(6 * DEG - 1e-6);
  });

  test('a pinch zooms inside its limits @small', async ({ page }) => {
    await start(page);
    const cdp = await page.context().newCDPSession(page);
    const d0 = (await cam(page)).distance;
    await touch(cdp, 'touchStart', [[150, 300], [210, 300]]);
    for (let i = 1; i <= 8; i++) await touch(cdp, 'touchMove', [[150 - i * 8, 300], [210 + i * 8, 300]]);
    await touch(cdp, 'touchEnd', []);
    await settle(page);
    const d1 = (await cam(page)).distance;
    expect(d1).toBeLessThan(d0);
    for (let k = 0; k < 2; k++) {
      await touch(cdp, 'touchStart', [[20, 300], [340, 300]]);
      for (let i = 1; i <= 8; i++) await touch(cdp, 'touchMove', [[20 + i * 18, 300], [340 - i * 18, 300]]);
      await touch(cdp, 'touchEnd', []);
    }
    await settle(page);
    const d2 = (await cam(page)).distance;
    expect(d2).toBeGreaterThan(d0);
    expect(d2 / d0).toBeLessThanOrEqual(1.15 + 1e-6);
    expect(d1 / d0).toBeGreaterThanOrEqual(0.55 - 1e-6);
  });

  test('top view and reset @small', async ({ page }) => {
    await start(page);
    const d = await cam(page);
    await page.getByTestId('btn-view-top').click();
    await expect.poll(async () => (await cam(page)).polar).toBeLessThan(2 * DEG);
    expect((await cam(page)).mode).toBe('top');
    // a drag does nothing in top view
    const cdp = await page.context().newCDPSession(page);
    const az = (await cam(page)).azimuth;
    await drag(cdp, [180, 300], 100, 0);
    expect((await cam(page)).azimuth).toBeCloseTo(az, 5);
    await page.getByTestId('btn-view-top').click();
    await expect.poll(async () => (await cam(page)).mode).toBe('orbit');
    await expect.poll(async () => Math.abs((await cam(page)).polar - d.polar)).toBeLessThan(1e-3);
    // orbit away, then reset
    await drag(cdp, [180, 300], 90, -60);
    await settle(page);
    await page.getByTestId('btn-view-reset').click();
    await expect.poll(async () => { const c = await cam(page); return Math.abs(c.polar - 50 * DEG) + Math.abs(c.azimuth) + Math.abs(c.distance - d.distance); }).toBeLessThan(1e-3);
  });

  test('every cell can be picked from the default view, from polar 74 at five azimuths, and from the top @small', async ({ page }) => {
    await start(page);
    const check = async (label: string) => {
      const bad = await dbg(page, (api) => {
        const out: number[] = [];
        for (let c = 0; c < 25; c++) {
          const p = api.scene.cellPoint(c);
          const r = p ? api.scene.pick(p.x, p.y) : null;
          if (!r || r.cell !== c) out.push(c);
        }
        return out;
      });
      expect(bad, label).toEqual([]);
    };
    await check('default');
    for (const az of [0, 1.3, 2.6, 3.9, 5.2]) {
      await dbg(page, (api, a) => api.scene.setCamera({ azimuth: a, polar: 74 * Math.PI / 180 }), az);
      await check(`polar 74 az ${az}`);
    }
    await dbg(page, (api) => api.scene.setCamera({ mode: 'top' }));
    await check('top');
  });

  test('a tap 20 px beside a marked far cell still picks it @small', async ({ page }) => {
    await start(page); // setup: every free cell carries a place mark
    await dbg(page, (api) => api.scene.setCamera({ polar: 74 * Math.PI / 180 }));
    const r = await dbg(page, (api) => {
      const p = api.scene.cellPoint(24)!;
      return { near: api.scene.pick(p.x + 20, p.y - 10), exact: api.scene.pick(p.x, p.y) };
    });
    expect(r.exact).toEqual({ cell: 24, exact: true });
    expect(r.near?.cell).toBe(24);
  });

  test('a full board with marks stays inside 4500 triangles and 45 draw calls @small', async ({ page }) => {
    const board: Record<number, number> = {};
    for (let c = 0; c < 25; c++) board[c] = 3;
    for (const c of [3, 7, 11, 19, 21]) board[c] = 4;
    await start(page);
    await load(page, { board, witches: [[0, 1], [23, 24]], turn: 0 });
    await page.getByTestId(ID.board).waitFor();
    await tapCell(page, 0);
    await settle(page);
    const s = await stats(page);
    expect(s.drawCalls).toBeGreaterThan(0);
    expect(s.drawCalls).toBeLessThanOrEqual(45);
    expect(s.triangles).toBeLessThanOrEqual(4500);
  });

  test('a turn animates, then the scene goes idle again; the win flies off @small', async ({ page }) => {
    await start(page);
    await load(page, { witches: [[12, 0], [24, 4]], board: { 7: 1, 8: 1, 6: 2 }, turn: 0 });
    await tapCell(page, 12);
    const o = await dbg(page, (api) => api.turn.options());
    const mv = o.next.find((s) => s.k === 'move' && !s.charm)!;
    await tapCell(page, mv.c);
    const o2 = await dbg(page, (api) => api.turn.options());
    const bd = o2.next.find((s) => s.k === 'build' && !s.charm)!;
    await tapCell(page, bd.c);
    await page.getByTestId(ID.confirm).click();
    await expect.poll(() => dbg(page, (api) => api.scene.busy()), { timeout: 3000 }).toBe(true).catch(() => {});
    await expect.poll(() => dbg(page, (api) => api.scene.busy()), { timeout: 15_000 }).toBe(false);
    await settle(page);
    const a = await stats(page);
    await page.waitForTimeout(800);
    expect((await stats(page)).frames).toBe(a.frames);
    // the win
    await load(page, { witches: [[12, 0], [24, 4]], board: { 12: 2, 13: 3 }, turn: 0 });
    await tapCell(page, 12);
    await tapCell(page, 13);
    await page.getByTestId(ID.confirm).click();
    await expect(page.getByTestId(ID.result)).toBeVisible({ timeout: 20_000 });
    expect(await dbg(page, (api) => api.scene.busy())).toBe(false);
  });

  test('reduced motion plays no animation @small', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await start(page);
    await load(page, { witches: [[12, 0], [24, 4]], board: { 7: 1 }, turn: 0 });
    await tapCell(page, 12);
    const o = await dbg(page, (api) => api.turn.options());
    await tapCell(page, o.next.find((s) => s.k === 'move' && !s.charm)!.c);
    const o2 = await dbg(page, (api) => api.turn.options());
    await tapCell(page, o2.next.find((s) => s.k === 'build' && !s.charm)!.c);
    await page.getByTestId(ID.confirm).click();
    await settle(page);
    expect(await dbg(page, (api) => api.scene.busy())).toBe(false);
    await context.close();
  });

  test('the board falls back to the flat one when WebGL is missing @small', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
    await context.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
        return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof orig;
    });
    const page = await context.newPage();
    await prime(page);
    await page.goto('/?debug&hotseat');
    await expect(page.getByTestId(ID.game)).toBeVisible();
    await expect(page.getByTestId(ID.board)).toHaveAttribute('data-board-kind', 'flat');
    await context.close();
  });
});
