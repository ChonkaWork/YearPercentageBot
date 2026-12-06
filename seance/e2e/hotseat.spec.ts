// One phone, two people: the curtain hides the target; a lost night ends in the finale after the last reveal.
import { expect, test } from '@playwright/test';
import { UK } from '../src/content/uk';
import { closeZoom, dbg, ID, openPhone, skipReveal, tapSend, toResult, wrongPickHot } from './helpers';

/** The phone is in the ghost's hands: if the curtain is up, the ghost takes it. */
async function toGhost(page: import('@playwright/test').Page): Promise<void> {
  if (await page.getByTestId('curtain').isVisible()) await page.getByTestId('btn-curtain').click();
  await expect(page.getByTestId(ID.game)).toHaveAttribute('data-role', 'ghost');
}

test('hot seat: the curtain after «Наслати сон» has no target in the DOM; pick; reveal; the curtain back; play to the end with autoPlay', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля', 'debug&hotseat&seed=3');
  await expect(page.locator(`[data-testid=${ID.game}], [data-testid=curtain]`).first()).toBeVisible();
  await toGhost(page);
  await expect(page.locator('[data-target=true]')).toHaveCount(1);
  await tapSend(page);
  // the ghost's screen is gone in the same breath: no target anywhere in the DOM
  await expect(page.getByTestId('curtain')).toBeVisible();
  await expect(page.locator('[data-target]')).toHaveCount(0);
  expect(await page.getByTestId('curtain').innerHTML()).not.toContain('data-target');
  await expect(page.getByTestId('curtain')).toContainText(UK.curtainToMedium);
  await page.getByTestId('btn-curtain').click();
  await expect(page.getByTestId(ID.game)).toHaveAttribute('data-role', 'medium');
  await expect(page.locator('[data-target]')).toHaveCount(0);
  await closeZoom(page);
  await expect(page.getByTestId(ID.dream(1))).toBeVisible();
  // a wrong pick, then the reveal plays on the medium's screen and the curtain to the ghost follows it
  const target = await dbg(page, (api) => { const v = api.view()!; api.local.seat(v.ghost); const t = api.target()!; api.local.seat((1 - v.ghost) as 0 | 1); return t; });
  const wrong = target === 0 ? 1 : 0;
  await page.getByTestId(ID.memory(wrong)).click();
  await page.getByTestId('btn-pick').click();
  await expect(page.getByTestId('curtain')).toHaveCount(0);
  await expect(page.locator('[data-target]')).toHaveCount(0);
  await expect(page.getByTestId('curtain')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('curtain')).toContainText(UK.curtainToGhost);
  await expect(page.locator('[data-target]')).toHaveCount(0);
  await page.getByTestId('btn-curtain').click();
  await expect(page.getByTestId(ID.game)).toHaveAttribute('data-role', 'ghost');
  await dbg(page, (api) => api.autoPlay());
  await toResult(page);
  // one tap on «Ще одну ніч» restarts; nobody is «you»: the note names the next ghost
  await expect(page.getByTestId('again-note')).toContainText(/гравець/);
  await page.getByTestId(ID.again).click();
  await expect(page.locator(`[data-testid=${ID.game}], [data-testid=curtain]`).first()).toBeVisible();
  expect(await dbg(page, (api) => api.view()!.game)).toBe(1);
  await close();
});

test('a lost night: the last notch burns, the reveal of the wrong pick plays out, then the candle goes out in the finale', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля', 'debug&hotseat&seed=5');
  await expect(page.locator(`[data-testid=${ID.game}], [data-testid=curtain]`).first()).toBeVisible();
  // ten dreams, every pick wrong while a wrong card is left; the last pick is left to play out by itself
  for (let i = 0; i < 10; i++) {
    await dbg(page, async (api) => { const v = api.view()!; api.local.seat(v.phase === 'dream' ? v.ghost : ((1 - v.ghost) as 0 | 1)); await api.auto(); });
    if (i < 9) { await wrongPickHot(page); await skipReveal(page); } else { await wrongPickHot(page); }
  }
  expect(await dbg(page, (api) => api.view()!.result!.outcome)).toBe('lost');
  // the reveal first (the game screen stays), then the finale
  await expect(page.getByTestId('finale')).toBeVisible({ timeout: 12_000 });
  await expect(page.getByTestId('finale-photos')).toBeVisible();
  await expect(page.getByTestId('finale-words')).toContainText(UK.lastWordsTitle, { timeout: 10_000 });
  await toResult(page);
  await expect(page.getByTestId('result-title')).toHaveText(UK.resultLost);
  await expect(page.getByTestId('stars')).toHaveAttribute('data-stars', '0');
  await expect(page.getByTestId('star-title')).toHaveCount(0);
  await expect(page.getByTestId('album')).toBeVisible();
  await close();
});
