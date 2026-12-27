// The shell: how-to (opens once by itself, five cards, live scenes), the stove toggle, the hints switch.
import { expect, test } from '@playwright/test';
import { ID, openPhone } from './helpers';
import { UK, KIND_UK } from '../src/content/uk';

test('the how-to opens once by itself, its pages turn and the scenes render', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto('/?debug');
  await expect(page.getByTestId('howto-sheet')).toBeVisible();
  for (const h of UK.how) {
    await expect(page.getByTestId(`howto-page-${h.id}`)).toBeVisible();
    await expect(page.getByTestId(`howto-scene-${h.id}`)).toBeVisible();
    await expect(page.getByTestId(`howto-page-${h.id}`)).toContainText(h.h);
    await page.getByTestId('howto-next').tap();
  }
  await expect(page.getByTestId('howto-page-kinds')).toBeVisible();
  for (const k of Object.values(KIND_UK)) await expect(page.getByTestId('howto-page-kinds')).toContainText(k.name);
  await expect(page.getByTestId('howto-page-free')).toHaveCount(0);        // painted stove: no extra card
  await page.getByTestId('howto-back').tap();
  await expect(page.getByTestId('howto-page-end')).toBeVisible();
  await page.getByTestId('howto-sheet-close').tap();
  await expect(page.getByTestId('howto-sheet')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByTestId('howto-sheet')).toHaveCount(0);            // once per device
  await page.getByTestId('btn-howto').tap();
  await expect(page.getByTestId('howto-sheet')).toBeVisible();
  await ctx.close();
});

test('scene 2 reacts to a tap on the fish', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля');
  await page.getByTestId('btn-howto').tap();
  await page.getByTestId('howto-next').tap();
  await expect(page.getByTestId('howto-scene-pick')).toHaveAttribute('data-phase', '0');
  await page.getByTestId('howto-fish').tap();
  await expect(page.getByTestId('howto-scene-pick')).toHaveAttribute('data-phase', /^[12]$/);
  await expect(page.getByTestId('howto-scene-pick')).toHaveAttribute('data-phase', '2');
  await close();
});

test('the free stove adds a card to the how-to', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля');
  await page.getByTestId('setup-free').tap();
  await page.getByTestId('btn-howto').tap();
  for (let i = 0; i < 6; i++) await page.getByTestId('howto-next').tap();
  await expect(page.getByTestId('howto-page-free')).toContainText(UK.howFree.h);
  await close();
});

test('the stove toggle is remembered', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля');
  await expect(page.getByTestId('setup-painted')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('setup-free').tap();
  await expect(page.getByTestId('setup-free')).toHaveAttribute('aria-checked', 'true');
  await page.reload();
  await expect(page.getByTestId('setup-free')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('setup-painted').tap();
  await page.reload();
  await expect(page.getByTestId('setup-painted')).toHaveAttribute('aria-checked', 'true');
  await close();
});

test('the hints switch flips and is saved', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля');
  await expect(page.getByTestId('hints-toggle')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('hints-toggle').tap();
  await expect(page.getByTestId('hints-toggle')).toHaveAttribute('aria-checked', 'false');
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('kahli.hints'))) ?? '{}').off).toBe(true);
  await page.reload();
  await expect(page.getByTestId('hints-toggle')).toHaveAttribute('aria-checked', 'false');
  await close();
});
