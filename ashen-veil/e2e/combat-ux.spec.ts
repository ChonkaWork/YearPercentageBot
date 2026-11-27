import { expect, test, type Page } from '@playwright/test';
import { CARD_POS, enterFirstCombat, freshStart, handIndexOf, startRun, tap } from './helpers';

type Ashen = { __ashen: { setPlayer(p: { hp: number }): void; store: { getState(): any; setState(s: any): void } } };

/** Make the single enemy a known attacker (Cinder Hound, Pounce 4x2). */
async function forceAttacker(page: Page): Promise<void> {
  await page.evaluate(() => {
    const st = (window as unknown as Ashen).__ashen.store;
    const run = structuredClone(st.getState().run);
    const e = run.combat.enemies[0];
    e.defId = 'cinder_hound';
    e.intent = 'pounce';
    e.justSpawned = false;
    run.combat.enemies = [e];
    st.setState({ run });
  });
}

async function chipNumbers(page: Page): Promise<{ total: number; after: number }> {
  const chip = page.getByTestId('incoming-chip');
  await expect(chip).toBeVisible();
  return {
    total: Number(await chip.getAttribute('data-total')),
    after: Number(await chip.getAttribute('data-after-block')),
  };
}

test.describe('combat readability', () => {
  test('incoming chip matches intent and drops after a block card', async ({ page }) => {
    await freshStart(page);
    await startRun(page, 'knight');
    await enterFirstCombat(page);
    await forceAttacker(page);
    const chip = page.getByTestId('incoming-chip');
    await expect(chip).toContainText('Incoming 8');
    await expect(page.locator('[data-testid=enemy-0] .intent__dmg')).toContainText('4×2');
    const before = await chipNumbers(page);
    expect(before.total).toBe(8);

    const block = await handIndexOf(page, (id) => id === 'k_raise_shield');
    expect(block).toBeGreaterThanOrEqual(0);
    await tap(page, `[data-testid=hand-card-${block}]`, CARD_POS);
    await tap(page, `[data-testid=hand-card-${block}]`, CARD_POS);
    await expect(chip).toContainText('→');
    const after = await chipNumbers(page);
    expect(after.total).toBe(8);
    expect(after.after).toBeLessThan(before.after);
  });

  test('lethal incoming damage marks End Turn', async ({ page }) => {
    await freshStart(page);
    await startRun(page, 'knight');
    await enterFirstCombat(page);
    await forceAttacker(page);
    await expect(page.getByTestId('end-turn')).not.toHaveClass(/end-turn--lethal/);
    await page.evaluate(() => (window as unknown as Ashen).__ashen.setPlayer({ hp: 1 }));
    await expect(page.getByTestId('end-turn')).toHaveClass(/end-turn--lethal/);
    await expect(page.getByTestId('end-turn')).toContainText('Lethal');
    await expect(page.getByTestId('incoming-chip')).toHaveAttribute('data-lethal', 'true');
  });

  test('playable nudge is shown under End Turn', async ({ page }) => {
    await freshStart(page);
    await startRun(page, 'knight');
    await enterFirstCombat(page);
    await expect(page.getByTestId('end-turn')).toContainText('playable');
  });

  test('phone hand is legible, previews and plays, and the turn ends @mobile', async ({ page }) => {
    await freshStart(page);
    await startRun(page, 'knight');
    await enterFirstCombat(page);
    const box = await page.getByTestId('hand-card-0').boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(96);

    const block = await handIndexOf(page, (id) => id === 'k_raise_shield');
    await tap(page, `[data-testid=hand-card-${block}]`, CARD_POS);
    await expect(page.getByTestId('selected-panel')).toBeVisible();
    await tap(page, '[data-testid=play-selected]');
    await expect(page.getByTestId('selected-panel')).toBeHidden();
    await tap(page, '[data-testid=end-turn]');
    await expect(page.getByTestId('end-turn')).toContainText('Enemy Turn');
    await expect(page.getByTestId('end-turn')).toContainText('End Turn', { timeout: 15_000 });
  });
});
