import { expect, test } from '@playwright/test';
import { enterFirstCombat, freshStart, runState, startRun, tap } from './helpers';

type Dbg = { __ashen: { patchProfile(p: unknown): void; setPlayer(p: { hp: number }): void } };

const FULL_STATS = {
  floorsCleared: 7,
  enemiesKilled: 9,
  elitesKilled: 1,
  bossesKilled: 1,
  damageDealt: 640,
  damageTaken: 210,
  maxHit: 31,
  cardsPlayed: 88,
  goldEarned: 300,
  goldSpent: 120,
  cardsAdded: 6,
  cardsRemoved: 1,
  cardsUpgraded: 2,
  turns: 40,
  healed: 30,
  vialsUsed: 2,
};

test.describe('chronicle', () => {
  test('shows an empty state on a fresh profile @mobile', async ({ page }) => {
    await freshStart(page);
    await tap(page, '[data-testid=menu-chronicle]');
    await expect(page.getByTestId('chronicle-screen')).toBeVisible();
    await expect(page.getByTestId('chronicle-screen')).toContainText('No journeys recorded yet. The ash is patient.');
    await expect(page.getByTestId('history-row')).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });

  test('lists past runs and expands a full entry; legacy entries render @mobile', async ({ page }) => {
    await freshStart(page);
    await page.evaluate((stats) => {
      (window as unknown as Dbg).__ashen.patchProfile({
        runs: 2,
        wins: 1,
        history: [
          {
            heroId: 'knight',
            victory: true,
            floor: 15,
            date: Date.now(),
            seed: 'EMBER-1234',
            dread: 2,
            durationMs: 25 * 60000,
            relics: ['oathbound_aegis', 'no_such_relic'],
            deck: ['k_sunder', 'k_sunder+', 'k_raise_shield', 'no_such_card'],
            stats,
          },
          { heroId: 'witch', victory: false, floor: 4, killedBy: 'Hound Pack', date: Date.now() - 86400000, seed: 'OLD-SEED' },
        ],
      });
    }, FULL_STATS);
    await tap(page, '[data-testid=menu-chronicle]');
    const rows = page.getByTestId('history-row');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText('Victory');
    await expect(rows.nth(0)).toContainText('Dread 2');
    await expect(rows.nth(1)).toContainText('Fell on floor 4 to Hound Pack');
    await tap(page, '[data-testid=history-row]:nth-child(1) [data-testid=history-toggle]');
    await expect(rows.nth(0).locator('[data-relic]')).toHaveCount(1);
    await expect(rows.nth(0).getByTestId('history-detail')).toContainText('Damage dealt');
    await expect(rows.nth(0).locator('.deck-chip')).toHaveCount(3);
    // Legacy entry expands gracefully.
    await tap(page, '[data-testid=history-row]:nth-child(2) [data-testid=history-toggle]');
    await expect(rows.nth(1).getByTestId('history-detail')).toContainText('not recorded');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });

  test('Run Info shows the seed and the starting relic @mobile', async ({ page }) => {
    await freshStart(page);
    await startRun(page, 'knight');
    const seed = await runState<string>(page, 's.run.seed');
    await tap(page, '[data-testid=run-info]');
    const panel = page.getByTestId('run-info-panel');
    await expect(panel).toBeVisible();
    await expect(panel).toContainText(seed);
    await expect(panel).toContainText('Oathbound Aegis');
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
  });

  test('Venture Again after a defeat starts a new run with the same hero', async ({ page }) => {
    await freshStart(page);
    await startRun(page, 'knight');
    await enterFirstCombat(page);
    for (let i = 0; i < 6; i++) {
      if (await page.getByTestId('defeat-screen').isVisible().catch(() => false)) break;
      await page.evaluate(() => (window as unknown as Dbg).__ashen.setPlayer({ hp: 1 }));
      await tap(page, '[data-testid=end-turn]');
      await page.waitForTimeout(2500);
    }
    await expect(page.getByTestId('defeat-screen')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('end-journey')).toBeVisible();
    await tap(page, '[data-testid=end-again]');
    await expect(page.getByTestId('map')).toBeVisible();
    expect(await runState<string>(page, 's.run.heroId')).toBe('knight');
    expect(await runState<number>(page, 's.run.visited.length')).toBe(0);
  });
});
