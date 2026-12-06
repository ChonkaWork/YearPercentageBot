// WS-B: the clock in the real game screen, 360x640 (`@small`) and Pixel 7 (`@portrait`), with touch. Runs on one device (?solo&debug) unless it says two phones.
// Skipped with a clear message when WebGL is unavailable. `CLOCK_SHOTS=<dir>` also saves the screenshots of docs/PLAN.md 14 (WS-B) there.
import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { dbg, ID, prime, seatTwo } from './helpers';

const DEG = Math.PI / 180;
const stats = (p: Page) => dbg(p, (api) => api.clock.stats() as { kind: string; frames: number; drawCalls: number; triangles: number; idle: boolean; pixelRatio: number });
const cam = (p: Page) => dbg(p, (api) => api.clock.camera() as { azimuth: number; polar: number; distance: number; target: [number, number, number] });
const settle = (p: Page) => expect.poll(async () => (await stats(p)).idle, { timeout: 15_000 }).toBe(true);
const point = (p: Page, part: string) => dbg(p, (api, part) => api.clock.point(part), part);
const pick = (p: Page, x: number, y: number) => dbg(p, (api, xy) => api.clock.pick(xy[0], xy[1]), [x, y] as [number, number]);
const seat = (p: Page, s: 0 | 1) => dbg(p, (api, s) => api.local.seat(s), s);
const camTo = (p: Page, c: object) => dbg(p, (api, c) => api.clock.setCamera(c), c);

async function hasWebgl(page: Page): Promise<boolean> {
  return page.evaluate(() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } });
}

/** One device, both seats ready, the Clock tab open on seat 0 (1936). */
async function startSolo(page: Page, query = 'solo&debug'): Promise<void> {
  await prime(page);
  await page.goto(`/?${query}`);
  await page.waitForFunction(() => '__timecase' in window);
  await expect(page.getByTestId(ID.brief)).toBeVisible();
  await dbg(page, async (api) => { api.local.seat(0); await api.step(); api.local.seat(1); await api.step(); api.local.seat(0); });
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await dbg(page, (api) => api.ui.tab('clock'));
  await expect(page.getByTestId('clock')).toBeVisible();
}
const sync = (page: Page) => dbg(page, async (api) => { api.local.seat(0); await api.send({ t: 'hands', h: 3, m: 15 }); });
const closeCards = (page: Page) => dbg(page, (api) => { api.ui.show(null); api.ui.sheet(null); });

const touch = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', pts: [number, number][]) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
async function drag(cdp: CDPSession, from: [number, number], dx: number, dy: number, steps = 8): Promise<void> {
  await touch(cdp, 'touchStart', [from]);
  for (let i = 1; i <= steps; i++) await touch(cdp, 'touchMove', [[from[0] + (dx * i) / steps, from[1] + (dy * i) / steps]]);
  await touch(cdp, 'touchEnd', []);
}
async function pinch(cdp: CDPSession, c: [number, number], from: number, to: number, steps = 8): Promise<void> {
  await touch(cdp, 'touchStart', [[c[0] - from, c[1]], [c[0] + from, c[1]]]);
  for (let i = 1; i <= steps; i++) { const r = from + ((to - from) * i) / steps; await touch(cdp, 'touchMove', [[c[0] - r, c[1]], [c[0] + r, c[1]]]); }
  await touch(cdp, 'touchEnd', []);
}
async function canvasCentre(page: Page): Promise<[number, number]> {
  const b = (await page.getByTestId('clock-canvas').boundingBox())!;
  return [b.x + b.width / 2, b.y + b.height / 2];
}

test.describe('the 3D clock', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    test.skip(!(await hasWebgl(page)), 'WebGL is not available in this browser: the 3D clock cannot be tested here');
  });

  test('is 3d, renders nothing at rest, and stays inside the budget @small @portrait', async ({ page }) => {
    await startSolo(page);
    await expect(page.getByTestId('clock')).toHaveAttribute('data-kind', '3d');
    await settle(page);
    const a = await stats(page);
    await page.waitForTimeout(1200);
    const b = await stats(page);
    expect(b.idle).toBe(true);
    expect(b.frames).toBe(a.frames);
    for (const s of [0, 1] as const) {
      await seat(page, s);
      await settle(page);
      const st = await stats(page);
      expect(st.drawCalls, `draw calls, seat ${s}`).toBeLessThanOrEqual(70);
      expect(st.triangles, `triangles, seat ${s}`).toBeLessThanOrEqual(20000);
    }
    await expect(page.getByTestId(ID.clockTime)).toContainText('9:45');
  });

  test('every part is picked at its own point, in both times @small @portrait', async ({ page }) => {
    await startSolo(page);
    await settle(page);
    await sync(page);
    // 1936: the front, then the back
    const front = ['dial', 'rosette0', 'rosette1', 'rosette2', 'rosette3', 'drawer'];
    for (const part of front) {
      const p = await point(page, part);
      expect(p, `1936 ${part}`).not.toBeNull();
      expect(await pick(page, p!.x, p!.y), `1936 ${part}`).toBe(part);
    }
    expect(await point(page, 'under')).toBeNull();
    await page.getByTestId('btn-view-back').click();
    await settle(page);
    const door = await point(page, 'backdoor');
    expect(door).not.toBeNull();
    expect(await pick(page, door!.x, door!.y)).toBe('backdoor');
    expect(await point(page, 'dial')).toBeNull();          // nothing of the front from behind
    expect(await point(page, 'bflap')).toBeNull();          // nothing through the closed door
    await expect(page.getByTestId('btn-tilt')).toHaveCount(0);   // 1936 cannot see the underside

    // 2026
    await seat(page, 1);
    await closeCards(page);
    await page.getByTestId('btn-view-front').click();
    await settle(page);
    for (const part of front) {
      const p = await point(page, part);
      expect(p, `2026 ${part}`).not.toBeNull();
      expect(await pick(page, p!.x, p!.y), `2026 ${part}`).toBe(part);
    }
    await page.getByTestId('btn-view-back').click();
    await settle(page);
    const door2 = await point(page, 'backdoor');
    await page.touchscreen.tap(door2!.x, door2!.y);        // opens the door (the first tap also reads the card)
    await expect.poll(() => dbg(page, (api) => (api.ui.state() as { clock: { backOpen: boolean } }).clock.backOpen)).toBe(true);
    await closeCards(page);
    await settle(page);
    // the camera has lifted to look into the case: the flap is on the floor of it
    const flap = await point(page, 'bflap');
    expect(flap, '2026 bflap').not.toBeNull();
    expect(await pick(page, flap!.x, flap!.y)).toBe('bflap');
    expect(await point(page, 'letter')).toBeNull();
    await camTo(page, { azimuth: 250 * DEG, polar: 80 * DEG, distance: 6, target: [1.4, 2.6, -1.2] });
    await settle(page);
    const plate = await point(page, 'plate');
    expect(plate, '2026 plate').not.toBeNull();
    expect(await pick(page, plate!.x, plate!.y)).toBe('plate');
    // the past sets 4:10: the flap springs open and the letter can be picked
    await sync(page);
    await dbg(page, async (api) => { api.local.seat(0); await api.send({ t: 'hands', h: 4, m: 10 }); api.local.seat(1); });
    await closeCards(page);
    await page.getByTestId('btn-view-back').click();
    await settle(page);
    const letter = await point(page, 'letter');
    expect(letter, '2026 letter').not.toBeNull();
    expect(await pick(page, letter!.x, letter!.y)).toBe('letter');
    expect(await point(page, 'bflap')).toBeNull();
    // the underside: lying down, only it can be picked, and the door has closed
    await page.getByTestId('btn-tilt').click();
    await settle(page);
    const under = await point(page, 'under');
    expect(under, '2026 under').not.toBeNull();
    expect(await pick(page, under!.x, under!.y)).toBe('under');
    for (const part of [...front, 'backdoor', 'plate', 'bflap', 'letter']) expect(await point(page, part), `tilted ${part}`).toBeNull();
    await expect(page.getByTestId('btn-tilt')).toContainText('рівно');
    await page.getByTestId('btn-tilt').click();
    await settle(page);
    expect(await point(page, 'under')).toBeNull();
  });

  test('one finger orbits, two fingers pinch and pan, and every limit holds @small', async ({ page }) => {
    await startSolo(page);
    await settle(page);
    const cdp = await page.context().newCDPSession(page);
    const [cx, cy] = await canvasCentre(page);
    const view0 = await dbg(page, (api) => JSON.stringify(api.view()));
    const c0 = await cam(page);
    await drag(cdp, [cx + 60, cy - 120], -140, 0);
    await settle(page);
    const c1 = await cam(page);
    expect(Math.abs(c1.azimuth - c0.azimuth)).toBeGreaterThan(0.3);
    expect(await dbg(page, (api) => JSON.stringify(api.view()))).toBe(view0);             // a drag is never a tap
    // polar stays between 35 and 100 degrees
    await drag(cdp, [cx, cy - 120], 0, 420, 12);
    await settle(page);
    expect((await cam(page)).polar).toBeGreaterThanOrEqual(35 * DEG - 1e-6);
    await drag(cdp, [cx, cy + 120], 0, -420, 12);
    await settle(page);
    const c2 = await cam(page);
    expect(c2.polar).toBeLessThanOrEqual(100 * DEG + 1e-6);
    expect(c2.polar).toBeGreaterThanOrEqual(35 * DEG - 1e-6);
    // pinch in: closer, never under 2.2; pinch out: further, never over 15
    const d0 = (await cam(page)).distance;
    await pinch(cdp, [cx, cy], 30, 120);
    await settle(page);
    const d1 = (await cam(page)).distance;
    expect(d1).toBeLessThan(d0);
    for (let k = 0; k < 4; k++) await pinch(cdp, [cx, cy], 30, 160);
    await settle(page);
    expect((await cam(page)).distance).toBeGreaterThanOrEqual(2.2 - 1e-6);
    for (let k = 0; k < 4; k++) await pinch(cdp, [cx, cy], 150, 30);
    await settle(page);
    expect((await cam(page)).distance).toBeLessThanOrEqual(15 + 1e-6);
    // the midpoint pans the target, inside the box
    await touch(cdp, 'touchStart', [[cx - 40, cy], [cx + 40, cy]]);
    for (let i = 1; i <= 10; i++) await touch(cdp, 'touchMove', [[cx - 40 - i * 30, cy + i * 30], [cx + 40 - i * 30, cy + i * 30]]);
    await touch(cdp, 'touchEnd', []);
    await settle(page);
    const t = (await cam(page)).target;
    expect(Math.abs(t[0])).toBeLessThanOrEqual(1.6 + 1e-6);
    expect(t[1]).toBeGreaterThanOrEqual(-1e-6); expect(t[1]).toBeLessThanOrEqual(5.4 + 1e-6);
    expect(Math.abs(t[2])).toBeLessThanOrEqual(1 + 1e-6);
    await dbg(page, (api) => api.clock.setCamera({ distance: 99, polar: 0.1, target: [9, 9, 9] }));
    const lim = await cam(page);
    expect(lim.distance).toBe(15); expect(lim.polar).toBeCloseTo(35 * DEG); expect(lim.target).toEqual([1.6, 5.4, 1]);
  });

  test('a double tap on the dial looks at it, a second one resets the view @small', async ({ page }) => {
    await startSolo(page);
    await settle(page);
    const before = await cam(page);
    const p = (await point(page, 'dial'))!;
    await page.touchscreen.tap(p.x, p.y);
    await page.waitForTimeout(80);
    await page.touchscreen.tap(p.x, p.y);
    await settle(page);
    const c = await cam(page);
    expect(c.distance).toBeGreaterThanOrEqual(3.6 - 1e-6);   // 3.6, or further when the canvas is too narrow for the whole dial
    expect(c.distance).toBeLessThan(5.2);
    expect(Math.abs(c.target[1] - 3.55)).toBeLessThan(0.5);
    expect(await dbg(page, (api) => (api.ui.state() as { node: string | null; sheet: unknown }).node)).toBeNull();   // the first tap of a double tap does nothing
    const q = (await point(page, 'dial'))!;
    await page.touchscreen.tap(q.x, q.y);
    await page.waitForTimeout(80);
    await page.touchscreen.tap(q.x, q.y);
    await settle(page);
    const r = await cam(page);
    expect(r.distance).toBeGreaterThan(before.distance - 0.5);
  });

  test('taps: the dial opens its card, then the hands sheet; rosettes press and the dots count @small', async ({ page }) => {
    await startSolo(page);
    await settle(page);
    const tapPart = async (part: string): Promise<void> => { await settle(page); const p = (await point(page, part))!; await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(420); };
    await tapPart('dial');
    expect(await dbg(page, (api) => (api.ui.state() as { node: string | null }).node)).toBe('p_dial');
    await closeCards(page);
    await tapPart('dial');
    await expect(page.getByTestId('hands-sheet')).toBeVisible();
    // the steppers: the clock behind shows the preview at once
    await page.getByTestId('hands-h-plus').click();
    await page.getByTestId('hands-m-plus').click();
    await expect(page.getByTestId(ID.clockTime)).toContainText('10:50');
    await page.getByTestId('btn-hands-set').click();
    await expect(page.getByTestId('hands-sheet')).toBeHidden();
    await expect(page.getByTestId(ID.clockTime)).toContainText('10:50');
    expect(await dbg(page, (api) => api.view()!.synced)).toBe(true);
    // the rosettes: the first tap reads the card, then four presses
    await tapPart('rosette0');
    expect(await dbg(page, (api) => (api.ui.state() as { node: string | null }).node)).toBe('p_rosettes');
    await closeCards(page);
    for (const i of [3, 0]) await tapPart(`rosette${i}`);
    await expect(page.getByTestId('rosette-dots')).toHaveAttribute('data-pressed', '2');
    await expect(page.getByTestId('rosette-dot-1')).toHaveClass(/on/);
    await expect(page.getByTestId('rosette-dot-2')).not.toHaveClass(/on/);
    for (const i of [2, 1]) await tapPart(`rosette${i}`);
    await expect.poll(() => dbg(page, (api) => api.view()!.clock.drawer)).toBe('unlocked');
    await expect(page.getByTestId('rosette-dots')).toHaveAttribute('data-pressed', '0');
    // the drawer slid out by itself; a tap on it opens the sheet
    expect(await dbg(page, (api) => (api.ui.state() as { clock: { drawerOpen: boolean } }).clock.drawerOpen)).toBe(true);
    await settle(page);
    await tapPart('drawer');
    await expect(page.getByTestId('drawer-sheet')).toBeVisible();
    await closeCards(page);
  });

  test('the hands of the other time turn by themselves: frames while it moves, none after (two phones) @small', async ({ browser }) => {
    const s = await seatTwo(browser, ['Оля', 'Андрій'], '', 'debug');
    const { a, b } = s;
    await dbg(a, (api) => api.step()); await dbg(b, (api) => api.step());
    await expect(a.getByTestId(ID.game)).toBeVisible();
    await expect(b.getByTestId(ID.game)).toBeVisible();
    await dbg(a, (api) => api.ui.tab('clock'));
    await dbg(b, (api) => api.ui.tab('clock'));
    await expect(b.getByTestId('clock')).toHaveAttribute('data-kind', '3d');
    await settle(b);
    const f0 = (await stats(b)).frames;
    await dbg(a, (api) => api.send({ t: 'hands', h: 4, m: 10 }));
    await expect(b.getByTestId(ID.clockTime)).toContainText('4:10');
    await expect.poll(async () => (await stats(b)).frames).toBeGreaterThan(f0);
    await settle(b);
    const f1 = (await stats(b)).frames;
    await b.waitForTimeout(800);
    expect((await stats(b)).frames).toBe(f1);
    await s.close();
  });

  test('prefers-reduced-motion: the hands jump, a handful of frames at most @small', async ({ browser }) => {
    const s = await seatTwo(browser, ['Оля', 'Андрій'], '', 'debug');
    const { a, b } = s;
    await b.emulateMedia({ reducedMotion: 'reduce' });
    await dbg(a, (api) => api.step()); await dbg(b, (api) => api.step());
    await expect(b.getByTestId(ID.game)).toBeVisible();
    await dbg(b, (api) => api.ui.tab('clock'));
    await expect(b.getByTestId('clock')).toHaveAttribute('data-kind', '3d');
    await settle(b);
    const f0 = (await stats(b)).frames;
    await dbg(a, (api) => api.send({ t: 'hands', h: 7, m: 30 }));
    await expect(b.getByTestId(ID.clockTime)).toContainText('7:30');
    await settle(b);
    expect((await stats(b)).frames - f0).toBeLessThanOrEqual(4);
    await s.close();
  });

  test('a lost WebGL context falls back to the flat clock without a reload @small', async ({ page }) => {
    await startSolo(page);
    await settle(page);
    await page.evaluate(() => {
      const gl = (document.querySelector('[data-testid=clock-canvas]') as HTMLCanvasElement).getContext('webgl2') as WebGL2RenderingContext;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    });
    await expect(page.getByTestId('clock')).toHaveAttribute('data-kind', 'flat', { timeout: 10_000 });
    expect(await dbg(page, (api) => api.clock.kind())).toBe('flat');
    await expect(page.getByTestId('part-dial')).toBeVisible();
  });

  test('the scripted solution finishes with the 3D clock mounted on every seat @small', async ({ page }) => {
    await startSolo(page);
    await settle(page);
    const n = await dbg(page, (api) => api.solve());
    expect(n).toBeGreaterThan(40);
    expect(await dbg(page, (api) => api.view()!.phase)).toBe('done');
  });
});

test.describe('the flat clock', () => {
  test('?flat: every part can be tapped, the views switch, and the case can be played @small', async ({ page }) => {
    await startSolo(page, 'solo&debug&flat');
    await expect(page.getByTestId('clock')).toHaveAttribute('data-kind', 'flat');
    expect(await dbg(page, (api) => api.clock.kind())).toBe('flat');
    await sync(page);
    await closeCards(page);
    for (const part of ['dial', 'rosette0', 'rosette1', 'rosette2', 'rosette3', 'drawer']) {
      const p = await point(page, part);
      expect(p, part).not.toBeNull();
      expect(await pick(page, p!.x, p!.y), part).toBe(part);
    }
    await page.getByTestId('flat-back').click();
    await expect(page.getByTestId('part-backdoor')).toBeVisible();
    await page.getByTestId('flat-front').click();
    // rosettes with real clicks
    await page.getByTestId('part-rosette0').click();
    expect(await dbg(page, (api) => (api.ui.state() as { node: string | null }).node)).toBe('p_rosettes');
    await closeCards(page);
    for (const i of [3, 0, 2, 1]) await page.getByTestId(`part-rosette${i}`).click();
    await expect.poll(() => dbg(page, (api) => api.view()!.clock.drawer)).toBe('unlocked');
    // the other time: the views, the door, the underside
    await seat(page, 1);
    await closeCards(page);
    await expect(page.getByTestId('flat-under')).toBeVisible();
    await page.getByTestId('flat-under').click();
    await expect(page.getByTestId('part-under')).toBeVisible();
    await page.getByTestId('part-under').click();
    expect(await dbg(page, (api) => (api.ui.state() as { node: string | null }).node)).toBe('a_under');
    await closeCards(page);
    await page.getByTestId('flat-back').click();
    await page.getByTestId('part-backdoor').click();
    await closeCards(page);
    await expect(page.getByTestId('part-plate')).toBeVisible();
    await expect(page.getByTestId('part-bflap')).toBeVisible();
    await seat(page, 0);
  });

  test('?flat: solve() reaches the result with the flat clock mounted @small', async ({ page }) => {
    await startSolo(page, 'solo&debug&flat');
    const n = await dbg(page, (api) => api.solve());
    expect(n).toBeGreaterThan(40);
    expect(await dbg(page, (api) => api.view()!.phase)).toBe('done');
  });
});

// The screenshots of docs/PLAN.md 14 (WS-B). Only with CLOCK_SHOTS=<dir>.
test.describe('screenshots', () => {
  test.skip(!process.env.CLOCK_SHOTS, 'set CLOCK_SHOTS=<dir> to save the screenshots');
  test('the clock in both times, the sheets, a rosette press, the flat clock @small @portrait', async ({ page }, info) => {
    const dir = process.env.CLOCK_SHOTS as string;
    const shot = async (name: string): Promise<void> => { await page.waitForTimeout(300); await page.screenshot({ path: `${dir}/${info.project.name}-${name}.png` }); };
    await startSolo(page);
    await settle(page);
    await page.addStyleTag({ content: '[data-testid=sync-card]{display:none}' });
    await shot('1936-front');
    await page.getByTestId('btn-view-back').click(); await settle(page); await shot('1936-back');
    await page.getByTestId('btn-view-front').click(); await settle(page);
    const tapPart = async (part: string): Promise<void> => { await settle(page); const p = (await point(page, part))!; await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(450); };
    await tapPart('dial'); await closeCards(page); await tapPart('dial');
    await page.getByTestId('hands-h-plus').click(); await page.getByTestId('hands-h-plus').click(); await page.getByTestId('hands-m-plus').click();
    await settle(page); await shot('1936-hands-sheet');
    await page.getByTestId('btn-hands-set').click(); await settle(page);
    await tapPart('rosette0'); await closeCards(page);
    await tapPart('rosette3'); await tapPart('rosette0');
    await shot('1936-rosette-press');
    await tapPart('rosette2'); await tapPart('rosette1');
    await dbg(page, async (api) => { await api.send({ t: 'open', node: 'p_tray' }); api.ui.show(null); });
    await tapPart('drawer'); await closeCards(page); await tapPart('drawer');
    await settle(page);
    await dbg(page, (api) => api.ui.show(null));
    await shot('1936-drawer-sheet');
    await page.getByTestId('stash-heart').click(); await settle(page); await shot('1936-drawer-stashed');
    await closeCards(page);
    // 2026
    await seat(page, 1); await closeCards(page); await settle(page);
    await page.addStyleTag({ content: '[data-testid=sync-card]{display:none}' });
    await shot('2026-front');
    await page.getByTestId('btn-view-back').click(); await settle(page);
    const d = (await point(page, 'backdoor'))!;
    await page.touchscreen.tap(d.x, d.y); await page.waitForTimeout(450); await closeCards(page); await settle(page);
    await shot('2026-back-open');
    await dbg(page, async (api) => { api.local.seat(0); await api.send({ t: 'hands', h: 4, m: 10 }); api.local.seat(1); });
    await closeCards(page); await settle(page);
    await page.getByTestId('btn-view-back').click(); await settle(page); await shot('2026-back-open-flap');
    await page.getByTestId('btn-tilt').click(); await settle(page); await shot('2026-tilted-underside');
    await page.getByTestId('btn-tilt').click(); await settle(page);
    await page.getByTestId('btn-view-front').click(); await settle(page);
    await shot('2026-front-hands-4-10');
    await page.goto('/?solo&debug&flat');
    await page.waitForFunction(() => '__timecase' in window);
    await dbg(page, async (api) => { api.local.seat(0); await api.step(); api.local.seat(1); await api.step(); api.local.seat(0); api.ui.tab('clock'); });
    await page.addStyleTag({ content: '[data-testid=sync-card]{display:none}' });
    await shot('flat-1936-front');
    await page.getByTestId('flat-back').click(); await shot('flat-1936-back');
    await seat(page, 1); await closeCards(page);
    await page.getByTestId('flat-front').click(); await shot('flat-2026-front');
  });
});
