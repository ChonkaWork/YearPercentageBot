import { expect, test, type Page } from '@playwright/test';
import { freshStart, tap } from './helpers';

type Ashen = { unlockDread(h: string, n: number): void; state(): { run: { dread: number } | null } };

async function openHeroSelect(page: Page): Promise<void> {
  await tap(page, '[data-testid=menu-new-run]');
  await expect(page.getByTestId('hero-select')).toBeVisible();
  await tap(page, '[data-testid=hero-knight]');
}

test.describe('Dread levels', () => {
  test('picker is locked on a fresh profile @mobile', async ({ page }, testInfo) => {
    await freshStart(page);
    await openHeroSelect(page);
    const picker = page.getByTestId('dread-picker');
    await expect(picker).toBeVisible();
    await expect(picker).toContainText('Win a run with this wanderer to unlock Dread.');
    await expect(page.getByTestId('dread-level-1')).toHaveCount(0);
    if (testInfo.project.name === 'desktop') await expect(page.getByTestId('begin-run')).toBeInViewport();
    else await expect(page.getByTestId('begin-run')).toBeVisible();
  });

  test('unlocked picker selects a level and the run shows the badge @mobile', async ({ page }, testInfo) => {
    await freshStart(page);
    await page.evaluate(() => (window as unknown as { __ashen: Ashen }).__ashen.unlockDread('knight', 2));
    await openHeroSelect(page);
    await expect(page.getByTestId('dread-picker')).toBeVisible();
    await expect(page.getByTestId('dread-level-3')).toBeDisabled();
    await tap(page, '[data-testid=dread-level-2]');
    await expect(page.getByTestId('dread-picker')).toContainText('Lean Roads');
    if (testInfo.project.name === 'desktop') await expect(page.getByTestId('begin-run')).toBeInViewport();
    else await expect(page.getByTestId('begin-run')).toBeVisible();
    await tap(page, '[data-testid=begin-run]');
    await expect(page.getByTestId('map')).toBeVisible();
    await expect(page.getByTestId('dread-badge')).toContainText('2');
    const dread = await page.evaluate(() => (window as unknown as { __ashen: Ashen }).__ashen.state().run!.dread);
    expect(dread).toBe(2);
  });
});
