// Solo play against the three bots (docs/PLAN.md 9).
import { expect, test } from '@playwright/test';
import { dbg } from './helpers';
import { startSolo, view } from './solo-helpers';
import type { Level } from './solo-helpers';

for (const level of ['intern', 'assistant', 'manager'] as Level[]) {
  test(`the ${level} button starts a game @small`, async ({ page }) => {
    await page.goto('/?debug&readyms=0');
    await expect(page.getByTestId('title-screen')).toBeVisible();
    await page.getByTestId(`btn-bot-${level}`).tap();
    await expect(page.getByTestId('setup-screen')).toBeVisible();
    await page.getByTestId('btn-start').tap();
    await expect(page.getByTestId('game-screen')).toBeVisible();
    expect(await view(page, (v) => v.round)).toBe(1);
  });
}

test('a game against the intern reaches the result screen, and a reload resumes @small', async ({ page }) => {
  test.setTimeout(120_000);
  await startSolo(page, 'intern', 5);
  // some real taps first: hire the first affordable employee
  await page.getByTestId('market-0').tap();
  await page.getByTestId('btn-buy').tap();
  await page.reload();
  await expect(page.getByTestId('game-screen')).toBeVisible();   // the saved game is resumed
  expect(await view(page, (v) => v.round)).toBe(1);
  await page.waitForFunction(() => '__office' in window);
  await dbg(page, (api) => api.play());
  await expect(page.getByTestId('result-screen')).toBeVisible();
  await expect(page.getByTestId('result-title')).toHaveText(/Філія вистояла!|Нас оптимізували|Злиття філій/);
  await page.getByTestId('btn-again').tap();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  expect(await view(page, (v) => v.round)).toBe(1);
});
