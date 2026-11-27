import { expect, test, type Page } from '@playwright/test';
import { enterFirstCombat, freshStart, runState, startRun, tap } from './helpers';

function dbg(page: Page, call: string): Promise<unknown> {
  return page.evaluate(`(() => { const a = window.__ashen; return ${call}; })()`);
}

test.describe('Cross-feature integration', () => {
  test('Dread 5 shrinks the belt to two slots and Run Info lists the belt @mobile', async ({ page }) => {
    await freshStart(page);
    await dbg(page, "a.unlockDread('knight', 5)");
    await tap(page, '[data-testid=menu-new-run]');
    await tap(page, '[data-testid=hero-knight]');
    await tap(page, '[data-testid=dread-level-5]');
    await tap(page, '[data-testid=begin-run]');
    await expect(page.getByTestId('map')).toBeVisible();
    await expect(page.getByTestId('dread-badge')).toContainText('5');
    await expect(page.getByTestId('vial-slot-0')).toBeVisible();
    await expect(page.getByTestId('vial-slot-1')).toBeVisible();
    await expect(page.getByTestId('vial-slot-2')).toHaveCount(0);
    expect(await runState<number>(page, 's.run.vialSlots')).toBe(2);
    await tap(page, '[data-testid=run-info]');
    const panel = page.getByTestId('run-info-panel');
    await expect(panel).toContainText('Vials 1/2');
    await expect(panel).toContainText('Mending Tincture');
  });

  test('a vial that kills the last enemy lingers, then lands on the reward screen', async ({ page }) => {
    await freshStart(page);
    await startRun(page);
    await enterFirstCombat(page);
    await dbg(page, 'a.setEnemyHp(1)');
    const count = await page.locator('[data-enemy-uid]').count();
    expect(count).toBeLessThanOrEqual(2);
    for (let i = 0; i < count; i++) {
      expect(await dbg(page, "a.giveVial('firebrand_flask')")).toBe(true);
      // The starter tincture holds slot 0; a used flask frees slot 1 again.
      await tap(page, '[data-testid=vial-slot-1]');
      await tap(page, '[data-testid=vial-use]');
      // With two enemies alive the first flask asks for a target; the last survivor is hit automatically.
      if (i === 0 && count > 1) await tap(page, '[data-testid=vial-target-0]');
    }
    await expect(page.getByTestId('reward-screen')).toBeVisible({ timeout: 8_000 });
    expect(await runState<number>(page, 's.run.stats.vialsUsed')).toBeGreaterThanOrEqual(count);
  });

  test('end screen and Chronicle show Dread and vials used @mobile', async ({ page }) => {
    await freshStart(page);
    await dbg(page, "a.unlockDread('knight', 3)");
    await tap(page, '[data-testid=menu-new-run]');
    await tap(page, '[data-testid=hero-knight]');
    await tap(page, '[data-testid=dread-level-3]');
    await tap(page, '[data-testid=begin-run]');
    await enterFirstCombat(page);
    await tap(page, '[data-testid=vial-slot-0]');
    await tap(page, '[data-testid=vial-use]');
    for (let i = 0; i < 14 && !(await page.getByTestId('defeat-screen').isVisible()); i++) {
      await dbg(page, 'a.setPlayer({ hp: 1 })');
      await page.getByTestId('end-turn').click({ timeout: 1500 }).catch(() => undefined);
      await page.waitForTimeout(800);
    }
    await expect(page.getByTestId('defeat-screen')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('end-dread')).toContainText('Dread 3');
    await expect(page.getByTestId('defeat-screen')).toContainText('Vials used');
    await tap(page, '[data-testid=end-menu]');
    await tap(page, '[data-testid=menu-chronicle]');
    await expect(page.getByTestId('history-row').first()).toContainText('Dread 3');
    await tap(page, '[data-testid=history-toggle]');
    await expect(page.getByTestId('history-detail')).toContainText('Vials used');
  });
});
