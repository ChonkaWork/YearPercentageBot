// The market, the upgrade sheet and the back gesture on a 360x640 touch phone.
import { expect, test } from '@playwright/test';
import { dbg, prime } from './helpers';

test.describe('market @small', () => {
  test('the sheet opens and scrolls, a tile opens the panel, an unaffordable card shows why, buying puts the chip in my rail @small', async ({ page }) => {
    await prime(page);
    await page.goto('/?debug&fixture=buy&fast');
    await page.getByTestId('btn-market').tap();
    const sheet = page.getByTestId('market-sheet');
    await expect(sheet).toBeVisible();
    const scrolled = await page.evaluate(() => { const b = document.querySelector('[data-testid="market-sheet"] .sheet-body') as HTMLElement; b.scrollTop = 400; return b.scrollTop; });
    expect(scrolled).toBeGreaterThan(100);
    await page.evaluate(() => { (document.querySelector('[data-testid="market-sheet"] .sheet-body') as HTMLElement).scrollTop = 0; });
    // not affordable: 4 coins, the cauldron costs 5
    await page.getByTestId('card-borshch').tap();
    await expect(page.getByTestId('card-panel')).toBeVisible();
    await expect(page.getByTestId('buy-why')).toBeVisible();
    await expect(page.getByTestId('btn-buy')).toBeDisabled();
    // affordable: the coffee machine
    const before = await dbg(page, (api) => api.view()!.cards[0].coffee ?? 0);
    await page.getByTestId('card-coffee').tap();
    await expect(page.getByTestId('btn-buy')).toBeEnabled();
    await page.getByTestId('btn-buy').tap();
    await expect(sheet).toHaveCount(0);
    expect(await dbg(page, (api) => api.view()!.cards[0].coffee ?? 0)).toBe(before + 1);
    await expect(page.getByTestId('rail-1').or(page.getByTestId('rail-0')).first()).toBeVisible();
    await expect(page.locator('[data-testid="rail-0"] [data-card="coffee"]')).toHaveCount(1);
  });

  test('the upgrade sheet builds; Android back closes a sheet without leaving the game @small', async ({ page }) => {
    await prime(page);
    await page.goto('/?debug&fixture=market&fast');
    await expect(page.getByTestId('market-sheet')).toBeVisible();
    await page.goBack();
    await expect(page.getByTestId('market-sheet')).toHaveCount(0);
    await expect(page.getByTestId('game-screen')).toBeVisible();
    await page.getByTestId('mark-recipe').tap();
    await expect(page.getByTestId('mark-sheet')).toBeVisible();
    await page.getByTestId('btn-build').tap();
    await expect(page.getByTestId('mark-sheet')).toHaveCount(0);
    expect(await dbg(page, (api) => api.view()!.marks[0].includes('recipe'))).toBe(true);
    await expect(page.getByTestId('mark-recipe')).toHaveAttribute('data-built', '1');
  });
});
