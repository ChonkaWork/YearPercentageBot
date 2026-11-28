import { expect, test, type Page } from '@playwright/test';
import { agr, freshStart, startFirstRace, tap, waitForRacePhase, waitForScreen } from './helpers';

async function noHScroll(page: Page): Promise<void> {
  const o = await page.evaluate(() => {
    const st = document.querySelector('[data-testid="stage"]') as HTMLElement;
    return {
      doc: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      stage: st.scrollWidth <= st.clientWidth,
    };
  });
  expect(o.doc).toBe(true);
  expect(o.stage).toBe(true);
}

async function box(page: Page, id: string) {
  const b = await page.getByTestId(id).first().boundingBox();
  expect(b, id).not.toBeNull();
  return b!;
}

function overlap(a: { x: number; y: number; width: number; height: number }, b: typeof a): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** A real held touch through CDP (pointer events are derived from it). */
async function hold(page: Page, id: string, ms: number, during?: () => Promise<void>): Promise<void> {
  const b = await box(page, id);
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  await page.waitForTimeout(ms);
  if (during) await during();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

test('mobile landscape: menus fit, controls work, HUD clear of controls @mobile', async ({ page }) => {
  await freshStart(page);
  await noHScroll(page);
  await tap(page, 'btn-campaign');
  await waitForScreen(page, 'campaign-screen');
  await noHScroll(page);
  await tap(page, 'btn-start-race');
  await waitForScreen(page, 'race-screen');
  await waitForRacePhase(page, 'racing', 20_000);

  // boost first: a launch that rear-ends the car ahead costs 5 meter, so read the meter before anything slow
  // boost burns a cell
  const m0 = await agr<number>(page, 'agr.state().race.meter');
  expect(m0).toBeGreaterThanOrEqual(25 - 1e-6);
  await hold(page, 'touch-boost', 250);
  const m1 = await agr<number>(page, 'agr.state().race.meter');
  expect(m1).toBeLessThan(m0 - 10);

  const vp = page.viewportSize()!;
  const ids = ['touch-left', 'touch-right', 'touch-boost', 'touch-brake'];
  for (const id of ids) {
    await expect(page.getByTestId(id)).toBeVisible();
    const b = await box(page, id);
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(vp.width);
    expect(b.y + b.height).toBeLessThanOrEqual(vp.height);
  }

  // HUD parts never sit on a control
  const hudIds = ['hud-place', 'hud-lap', 'hud-time', 'hud-speed', 'hud-meter', 'hud-progress', 'btn-pause'];
  for (const h of hudIds) {
    const hb = await box(page, h);
    for (const c of ids) expect(overlap(hb, await box(page, c)), `${h} vs ${c}`).toBe(false);
  }

  // steering
  const x0 = await agr<number>(page, 'agr.state().race.x');
  await hold(page, 'touch-right', 700);
  const x1 = await agr<number>(page, 'agr.state().race.x');
  expect(x1).toBeGreaterThan(x0 + 0.1);
});
