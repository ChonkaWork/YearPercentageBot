import { expect, test } from '@playwright/test';
import { CARD_POS, enterFirstCombat, freshStart, freshStartWithHints, startRun, tap } from './helpers';

test.describe('onboarding tips and codex', () => {
  test('first map tip shows once, dismisses and never returns @mobile', async ({ page }) => {
    await freshStartWithHints(page);
    await startRun(page);
    const card = page.getByTestId('hint-card');
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute('data-hint', 'map_first');
    await tap(page, '[data-testid=hint-dismiss]');
    await expect(card).toHaveCount(0);
    await page.reload();
    await page.getByTestId('menu-continue').click();
    await expect(page.getByTestId('map')).toBeVisible();
    await page.waitForTimeout(1000);
    await expect(page.getByTestId('hint-card')).toHaveCount(0);
  });

  test('combat shows the Energy tip without blocking play, clear of End Turn @mobile', async ({ page }) => {
    await freshStartWithHints(page);
    await startRun(page);
    await tap(page, '[data-testid=hint-dismiss]');
    await enterFirstCombat(page);
    const card = page.getByTestId('hint-card');
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute('data-hint', 'combat_energy');

    const tipBox = (await card.boundingBox())!;
    const endBox = (await page.getByTestId('end-turn').boundingBox())!;
    const overlap = tipBox.x < endBox.x + endBox.width && tipBox.x + tipBox.width > endBox.x && tipBox.y < endBox.y + endBox.height && tipBox.y + tipBox.height > endBox.y;
    expect(overlap).toBe(false);

    // Playing a card still works while the tip is up.
    const before = Number((await page.getByTestId('energy').innerText()).split('/')[0]);
    const idx = await page.$$eval('[data-testid^=hand-card-]', (els) =>
      els.findIndex((e) => {
        const c = e.querySelector('.card');
        return !!c && c.classList.contains('card--playable') && !c.classList.contains('card--attack');
      }),
    );
    test.skip(idx < 0, 'no non-attack playable card in the opening hand');
    await tap(page, `[data-testid=hand-card-${idx}]`, CARD_POS);
    const play = page.getByTestId('play-selected');
    if (await play.isVisible().catch(() => false)) await tap(page, '[data-testid=play-selected]');
    await expect.poll(async () => Number((await page.getByTestId('energy').innerText()).split('/')[0])).toBeLessThan(before);
    await expect(card).toBeVisible();
  });

  test('"Turn off tips" stops further tips and the Settings toggle reflects it', async ({ page }) => {
    await freshStartWithHints(page);
    await startRun(page);
    await expect(page.getByTestId('hint-card')).toBeVisible();
    await page.getByTestId('hint-off').click();
    await expect(page.getByTestId('hint-card')).toHaveCount(0);
    await enterFirstCombat(page);
    await page.waitForTimeout(1000);
    await expect(page.getByTestId('hint-card')).toHaveCount(0);
    await page.getByTestId('open-settings').click();
    await expect(page.getByTestId('setting-hints')).not.toBeChecked();
  });

  test('Codex opens from the menu and from Settings during a run @mobile', async ({ page }) => {
    await freshStart(page);
    await tap(page, '[data-testid=menu-codex]');
    await expect(page.getByTestId('codex-screen')).toBeVisible();
    await tap(page, '[data-testid=codex-tab-keywords]');
    await expect(page.getByTestId('codex-section-keywords')).toContainText('Vulnerable');
    await tap(page, '[data-testid=codex-tab-vials]');
    await expect(page.getByTestId('codex-section-vials')).toContainText('Mending Tincture');
    await tap(page, '[data-testid=codex-tab-dread]');
    await expect(page.getByTestId('codex-section-dread')).toContainText('Known Road');

    await page.getByRole('button', { name: /Back/ }).click();
    await startRun(page);
    await tap(page, '[data-testid=open-settings]');
    await tap(page, '[data-testid=settings-codex]');
    await expect(page.locator('.modal')).toContainText('How to Play');
    await tap(page, '[data-testid=codex-tab-keywords]');
    await expect(page.locator('.modal')).toContainText('Vulnerable');
  });

  test('with tips off no hint card ever appears', async ({ page }) => {
    await freshStart(page);
    await startRun(page);
    await enterFirstCombat(page);
    await page.waitForTimeout(1200);
    await expect(page.getByTestId('hint-card')).toHaveCount(0);
  });
});
