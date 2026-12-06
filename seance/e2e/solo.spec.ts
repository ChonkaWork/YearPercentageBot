// Solo against the computer ghost: both levels from the Title by tap; the human is always the medium.
import { expect, test } from '@playwright/test';
import { UK } from '../src/content/uk';
import { dbg, dismissRole, ID, openPhone, skipReveal, toResult } from './helpers';

for (const level of ['kind', 'sly'] as const) {
  test(`solo «${level}»: from the Title by tap, the human is the medium, autoPlay reaches the result, again keeps the human as the medium`, async ({ browser }) => {
    const { page, close } = await openPhone(browser, 'Оля', 'debug&botdelay=0');
    await page.getByTestId(level === 'kind' ? 'btn-solo-kind' : 'btn-solo-sly').click();
    await expect(page.getByTestId(ID.game)).toBeVisible();
    await dismissRole(page);
    expect(await dbg(page, (api) => api.state().mode)).toBe('solo');
    expect(await dbg(page, (api) => api.state().botLevel)).toBe(level);
    await expect(page.getByTestId(ID.game)).toHaveAttribute('data-role', 'medium');
    await expect(page.locator('[data-target]')).toHaveCount(0);
    await dbg(page, (api) => api.autoPlay());
    await expect.poll(async () => { await skipReveal(page); return (await page.getByTestId('finale').isVisible()) || (await page.getByTestId(ID.result).isVisible()); }, { timeout: 15_000, intervals: [100] }).toBe(true);
    // the finale can be skipped
    await toResult(page);
    await expect(page.getByTestId('stars')).toBeVisible();
    await expect(page.getByTestId('again-note')).toHaveText(UK.againNoteSolo);
    await page.getByTestId(ID.again).click();
    await expect(page.getByTestId(ID.game)).toBeVisible();
    expect(await dbg(page, (api) => api.view()!.game)).toBe(1);
    await expect(page.getByTestId(ID.game)).toHaveAttribute('data-role', 'medium');
    // «На головну» forgets the game: the Title has no resume button
    await dbg(page, (api) => api.autoPlay());
    await toResult(page);
    await page.getByTestId(ID.toTitle).click();
    await expect(page.getByTestId(ID.title)).toBeVisible();
    await expect(page.getByTestId('btn-resume')).toHaveCount(0);
    await close();
  });
}

test('solo: leaving in the middle keeps the night; the Title offers «Повернутися на горище»', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля', 'debug&botdelay=0');
  await page.getByTestId('btn-solo-kind').click();
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await dismissRole(page);
  await page.reload();
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await expect(page.getByTestId('btn-resume')).toBeVisible();
  await page.getByTestId('btn-resume').click();
  await expect(page.getByTestId(ID.game)).toBeVisible();
  expect(await dbg(page, (api) => api.state().mode)).toBe('solo');
  await close();
});
