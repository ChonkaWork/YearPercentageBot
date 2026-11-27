import { expect, test, type Page } from '@playwright/test';
import { enemyHp, enterFirstCombat, freshStart, runState, startRun, tap } from './helpers';

type Ashen = {
  __ashen: {
    store: { getState(): { newRun(hero: string, seed: string): void }; setState(patch: unknown): void };
    giveVial(id: string): boolean;
    setPlayer(p: { hp?: number; energy?: number }): void;
  };
};

async function giveVial(page: Page, id: string): Promise<boolean> {
  return page.evaluate((v) => (window as unknown as Ashen).__ashen.giveVial(v), id);
}

/** Inject a patch into the current run (rooms that WS1 content does not yet generate on its own). */
async function patchRun(page: Page, patchJs: string): Promise<void> {
  await page.evaluate(`(() => { const a = window.__ashen; const run = a.state().run; a.store.setState({ run: { ...run, ${patchJs} } }); })()`);
}

async function hpReadout(page: Page): Promise<number> {
  const text = await page.getByTestId('topbar-hp').innerText();
  return Number(text.split('/')[0]);
}

/** Start runs with different seeds until the first fight has at least two enemies. */
async function enterTwoEnemyCombat(page: Page): Promise<void> {
  for (let i = 0; i < 40; i++) {
    await page.evaluate((seed) => (window as unknown as Ashen).__ashen.store.getState().newRun('knight', seed), `vial-two-${i}`);
    await expect(page.getByTestId('map')).toBeVisible();
    await enterFirstCombat(page);
    if ((await page.locator('[data-enemy-uid]').count()) >= 2) return;
  }
  throw new Error('no two-enemy opening fight found');
}

test.describe('Vials', () => {
  test('belt shows the starter vial and Mending Tincture heals in combat @mobile', async ({ page }) => {
    await freshStart(page);
    await startRun(page);
    await expect(page.getByTestId('vial-belt')).toBeVisible();
    await expect(page.getByTestId('vial-slot-0')).toBeVisible();
    await expect(page.getByTestId('vial-slot-0')).toHaveAttribute('data-vial', 'mending_tincture');
    await expect(page.getByTestId('vial-slot-1')).toBeVisible();
    await expect(page.getByTestId('vial-slot-1')).not.toHaveAttribute('data-vial', /.+/);
    await enterFirstCombat(page);
    await page.evaluate(() => (window as unknown as Ashen).__ashen.setPlayer({ hp: 30 }));
    await expect.poll(() => hpReadout(page)).toBe(30);
    await tap(page, '[data-testid=vial-slot-0]');
    await expect(page.getByTestId('vial-popover')).toBeVisible();
    await tap(page, '[data-testid=vial-use]');
    await expect.poll(() => hpReadout(page)).toBe(44);
    await expect(page.getByTestId('vial-slot-0')).not.toHaveAttribute('data-vial', /.+/);
  });

  test('a thrown vial asks for a target and hits the chosen enemy', async ({ page }) => {
    await freshStart(page);
    await startRun(page);
    await enterTwoEnemyCombat(page);
    expect(await giveVial(page, 'firebrand_flask')).toBe(true);
    const before = await enemyHp(page, 0);
    const other = await enemyHp(page, 1);
    await tap(page, '[data-testid=vial-slot-1]');
    await tap(page, '[data-testid=vial-use]');
    await expect(page.getByTestId('vial-target-0')).toBeVisible();
    await expect(page.getByTestId('vial-target-1')).toBeVisible();
    await tap(page, '[data-testid=vial-target-0]');
    await expect(page.getByTestId('vial-target-overlay')).toHaveCount(0);
    await expect.poll(() => enemyHp(page, 0)).toBe(Math.max(0, before - 18));
    expect(await enemyHp(page, 1)).toBe(other);
  });

  test('Escape cancels targeting and keeps the vial', async ({ page }) => {
    await freshStart(page);
    await startRun(page);
    await enterTwoEnemyCombat(page);
    expect(await giveVial(page, 'firebrand_flask')).toBe(true);
    await tap(page, '[data-testid=vial-slot-1]');
    await tap(page, '[data-testid=vial-use]');
    await expect(page.getByTestId('vial-target-overlay')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('vial-target-overlay')).toHaveCount(0);
    await expect(page.getByTestId('vial-slot-1')).toHaveAttribute('data-vial', 'firebrand_flask');
  });

  test('discarding a vial empties the slot after a confirm', async ({ page }) => {
    await freshStart(page);
    await startRun(page);
    await tap(page, '[data-testid=vial-slot-0]');
    await tap(page, '[data-testid=vial-discard]');
    // First press only arms the confirmation.
    await expect(page.getByTestId('vial-discard')).toContainText('Confirm');
    await expect(page.getByTestId('vial-slot-0')).toHaveAttribute('data-vial', 'mending_tincture');
    await tap(page, '[data-testid=vial-discard]');
    await expect(page.getByTestId('vial-slot-0')).not.toHaveAttribute('data-vial', /.+/);
    expect(await runState<number>(page, 's.run.vials.length')).toBe(0);
  });

  test('a full belt blocks claiming a reward vial and shows an error', async ({ page }) => {
    await freshStart(page);
    await startRun(page);
    expect(await giveVial(page, 'firebrand_flask')).toBe(true);
    expect(await giveVial(page, 'mending_tincture')).toBe(true);
    await patchRun(
      page,
      `room: 'reward', combat: null, reward: { source: 'normal', gold: 0, goldClaimed: true, cards: null, cardResolved: true, relic: null, relicClaimed: false, bossRelics: null, bossRelicClaimed: false, vial: 'firebrand_flask', vialClaimed: false, notes: [] }`,
    );
    await expect(page.getByTestId('reward-screen')).toBeVisible();
    await expect(page.getByTestId('reward-vial')).toContainText('Belt full');
    await tap(page, '[data-testid=reward-vial]');
    await expect(page.locator('.toast--error')).toContainText('belt is full');
    await expect(page.getByTestId('reward-vial')).toBeVisible();
    expect(await runState<number>(page, 's.run.vials.length')).toBe(3);
  });

  test('a free belt slot lets you claim the reward vial', async ({ page }) => {
    await freshStart(page);
    await startRun(page);
    await patchRun(
      page,
      `room: 'reward', combat: null, reward: { source: 'normal', gold: 0, goldClaimed: true, cards: null, cardResolved: true, relic: null, relicClaimed: false, bossRelics: null, bossRelicClaimed: false, vial: 'firebrand_flask', vialClaimed: false, notes: [] }`,
    );
    await tap(page, '[data-testid=reward-vial]');
    await expect(page.getByTestId('reward-vial')).toHaveCount(0);
    await expect(page.getByTestId('vial-slot-1')).toHaveAttribute('data-vial', 'firebrand_flask');
  });

  test('buying a shop vial deducts gold and fills a slot @mobile', async ({ page }) => {
    await freshStart(page);
    await startRun(page);
    await patchRun(
      page,
      `room: 'shop', gold: 200, combat: null, shop: { cards: [], relics: [], vials: [{ vial: 'firebrand_flask', price: 40, sold: false }, { vial: 'mending_tincture', price: 36, sold: false }], removalPrice: 75, removalUsed: false }`,
    );
    await expect(page.getByTestId('shop-screen')).toBeVisible();
    await expect(page.getByTestId('shop-vial-0')).toBeVisible();
    await tap(page, '[data-testid=shop-vial-0]');
    await expect.poll(() => runState<number>(page, 's.run.gold')).toBe(160);
    await expect(page.getByTestId('vial-slot-1')).toHaveAttribute('data-vial', 'firebrand_flask');
    await expect(page.getByTestId('shop-vial-0')).toContainText('Sold');
  });
});
