import { expect, test } from '@playwright/test';
import { agr, freshStart, tap, waitForScreen } from './helpers';

test('portrait: menus fit, race asks for rotation, play sideways works @portrait', async ({ page }) => {
  await freshStart(page);
  const fits = async (): Promise<boolean> =>
    page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  expect(await fits()).toBe(true);
  for (const [open, screen] of [
    ['btn-settings', 'settings-screen'],
    ['btn-garage', 'garage-screen'],
    ['btn-multiplayer', 'mp-screen'],
  ] as const) {
    await tap(page, open);
    await waitForScreen(page, screen);
    expect(await fits(), screen).toBe(true);
    await page.goto('/?debug');
    await expect(page.getByTestId('title-screen')).toBeVisible();
  }
  await tap(page, 'btn-campaign');
  await waitForScreen(page, 'campaign-screen');
  expect(await fits()).toBe(true);
  await tap(page, 'btn-start-race');
  await expect(page.getByTestId('rotate-overlay')).toBeVisible();

  // the solo race is paused behind the overlay
  const t0 = await agr<number>(page, 'agr.state().race.tick');
  await page.waitForTimeout(400);
  expect(await agr<number>(page, 'agr.state().race.tick')).toBe(t0);

  await page.getByTestId('rotate-sideways-btn').tap();
  await expect(page.getByTestId('rotate-overlay')).toBeHidden();
  await expect(page.locator('[data-stage-rotated="true"]')).toHaveCount(1);
  const canvas = await page.getByTestId('race-canvas').evaluate((c) => ({ w: (c as HTMLElement).offsetWidth, h: (c as HTMLElement).offsetHeight }));
  expect(canvas.w).toBeGreaterThan(canvas.h);
  await expect.poll(() => agr<number>(page, 'agr.state().race.tick')).toBeGreaterThan(t0);
});

test('portrait: becoming landscape removes the overlay by itself @portrait', async ({ page }) => {
  await freshStart(page);
  await tap(page, 'btn-campaign');
  await tap(page, 'btn-start-race');
  await expect(page.getByTestId('rotate-overlay')).toBeVisible();
  // the phone is turned: emulate the new screen size (setViewportSize is refused under device emulation)
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 915, height: 412, deviceScaleFactor: 2.625, mobile: true });
  await expect(page.getByTestId('rotate-overlay')).toBeHidden();
  await expect.poll(() => agr<number>(page, 'agr.state().race.tick')).toBeGreaterThan(5);
});
