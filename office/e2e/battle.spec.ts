// The battle overlay (docs/PLAN.md 3.4, 4.3).
import { expect, test } from '@playwright/test';
import { dbg } from './helpers';
import { startSolo, view } from './solo-helpers';

async function intoBattle(page: import('@playwright/test').Page): Promise<void> {
  await startSolo(page, 'manager', 9);
  await dbg(page, (api) => api.bot.turn('manager'));      // ends with my ready; the solo bot is ready at once, so the battle starts
  await expect(page.getByTestId('battle-screen')).toBeVisible();
}

test('the overlay plays to the result card at x4, replay and continue work @small', async ({ page }) => {
  test.setTimeout(90_000);
  await intoBattle(page);
  expect(await dbg(page, (api) => api.battle.beats())).toBeGreaterThan(3);
  await page.getByTestId('btn-speed-4').tap();
  await expect(page.getByTestId('btn-speed-4')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('battle-result')).toBeVisible({ timeout: 45_000 });
  await expect(page.getByTestId('battle-result-title')).toHaveText(/Планірку виграно!|Планірку програно|Нічия/);
  // replay starts again from the intro
  await page.getByTestId('btn-battle-replay').tap();
  await expect(page.getByTestId('battle-result')).toBeHidden();
  expect(await dbg(page, (api) => api.battle.beat())).toBeLessThan(2);
  // skip jumps to the result card
  await page.getByTestId('btn-battle-skip').tap();
  await expect(page.getByTestId('battle-result')).toBeVisible();
  expect(await dbg(page, (api) => api.battle.beat())).toBe((await dbg(page, (api) => api.battle.beats())) - 1);
  // continue sends «seen» and closes the overlay
  await page.getByTestId('btn-battle-next').tap();
  await expect(page.getByTestId('battle-screen')).toBeHidden();
  await expect(page.getByTestId(/game-screen|result-screen/)).toBeVisible();
  expect(await view(page, (v) => v.battle)).toBeNull();
});

test('an employee can be inspected during the battle, which pauses it @small', async ({ page }) => {
  await intoBattle(page);
  await page.getByTestId('btn-speed-1').tap();
  await page.locator('[data-testid=battle-row-me] .tile').first().tap();
  await expect(page.getByTestId('battle-inspect')).toBeVisible();
  const beat = await dbg(page, (api) => api.battle.beat());
  await page.waitForTimeout(1500);
  expect(await dbg(page, (api) => api.battle.beat())).toBe(beat);
  await page.getByTestId('battle-inspect-close').tap();
  await expect.poll(() => dbg(page, (api) => api.battle.beat())).toBeGreaterThan(beat);
});

test('a reload during the battle shows it again from the intro @small', async ({ page }) => {
  await intoBattle(page);
  await dbg(page, (api) => api.battle.skip());
  await page.reload();
  await expect(page.getByTestId('battle-screen')).toBeVisible();
  await page.waitForFunction(() => '__office' in window);
  expect(await dbg(page, (api) => api.battle.beat())).toBeLessThan(2);
});

test('reduced motion lands every beat at once @small', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await intoBattle(page);
  await page.getByTestId('btn-speed-4').tap();
  await expect(page.getByTestId('battle-result')).toBeVisible({ timeout: 45_000 });
  await ctx.close();
});
