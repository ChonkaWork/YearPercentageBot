// One device, both seats (docs/PLAN.md 3.7): the strip switches the seat, solve() reaches the result.
import { expect, test } from '@playwright/test';
import { dbg, ID, openPhone } from './helpers';

test('?solo&debug: the strip flips the seat on every screen; solve() plays to the result', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля', 'solo&debug');
  await expect(page.getByTestId(ID.brief)).toBeVisible();
  await expect(page.getByTestId(ID.soloStrip)).toBeVisible();
  await expect(page.getByTestId('my-side')).toContainText('Ніч');
  await page.getByTestId(ID.ready).click();
  await page.getByTestId(ID.soloSwitch).click();
  await expect(page.getByTestId('my-side')).toContainText('Архів');
  await page.getByTestId(ID.ready).click();                          // the second seat's tap starts the game
  await expect(page.getByTestId(ID.game)).toBeVisible();
  // in the game the strip sits right above the tab bar, and the two sides look different
  const box = async (id: string) => (await page.getByTestId(id).boundingBox())!;
  const strip = await box(ID.soloStrip);
  const tabs = await box(ID.tab('scene'));
  expect(Math.abs(strip.y + strip.height - tabs.y)).toBeLessThan(3);
  await expect(page.getByTestId(ID.game)).toHaveAttribute('data-side', 'present');
  await page.getByTestId(ID.soloSwitch).click();
  await expect(page.getByTestId(ID.game)).toHaveAttribute('data-side', 'past');
  await expect(page.getByTestId('side-chip')).toContainText('Ніч');
  // the first beat is visible from the other seat too (no toast across a seat switch, but the sync card goes away)
  await dbg(page, (api) => api.step());
  await expect(page.getByTestId('sync-card')).toHaveCount(0);
  const n = await dbg(page, (api) => api.solve());
  expect(n).toBeGreaterThan(30);
  await expect(page.getByTestId(ID.result)).toBeVisible();
  await expect(page.getByTestId('result-score')).toContainText('100');
  await expect(page.getByTestId(ID.soloStrip)).toBeVisible();
  await page.getByTestId(ID.again).click();                          // one tap speaks for both seats
  await expect(page.getByTestId(ID.brief)).toBeVisible();
  await close();
});

test('the Title offers the one-device game with ?debug', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля', 'debug');
  await page.getByTestId('btn-solo').click();
  await expect(page.getByTestId(ID.brief)).toBeVisible();
  await page.getByTestId(ID.soloSwitch).click();
  await expect(page.getByTestId('my-side')).toContainText('Архів');
  await close();
});
