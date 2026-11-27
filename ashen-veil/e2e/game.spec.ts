import { expect, test } from '@playwright/test';
import { CARD_POS, energy, enemyHp, enterFirstCombat, freshStart, handIndexOf, runState, startRun, tap, winCombat } from './helpers';

test.describe('Ashen Veil', () => {
  test.beforeEach(async ({ page }) => {
    await freshStart(page);
  });

  test('main menu, collection, settings and credits work @mobile', async ({ page }) => {
    await expect(page.getByText('Ashen')).toBeVisible();
    await expect(page.getByTestId('menu-continue')).toHaveCount(0);
    await tap(page, '[data-testid=menu-collection]');
    await expect(page.getByTestId('collection')).toBeVisible();
    await page.getByText('◂ Back').click();
    await tap(page, '[data-testid=menu-settings]');
    await expect(page.getByTestId('settings')).toBeVisible();
    await page.locator('label:has([data-testid=setting-animations])').click();
    await expect(page.locator('.app')).toHaveClass(/no-anim/);
    await page.reload();
    await expect(page.locator('.app')).toHaveClass(/no-anim/);
    await tap(page, '[data-testid=menu-credits]');
    await expect(page.getByTestId('credits')).toBeVisible();
  });

  test('starts a new run with a chosen hero and shows the branching map @mobile', async ({ page }) => {
    await startRun(page, 'witch');
    await expect(page.getByTestId('topbar-hp')).toContainText('72/72');
    expect(await page.getByTestId('map-node-reachable').count()).toBeGreaterThanOrEqual(2);
    // Locked hero cannot be started
    await page.goto('/?debug');
    await tap(page, '[data-testid=menu-new-run]');
    await tap(page, '[data-testid=confirm-yes]');
    await tap(page, '[data-testid=hero-gravebound]');
    await expect(page.getByTestId('begin-run')).toBeDisabled();
  });

  test('plays attack and defensive cards, ends the turn, and enemies act', async ({ page }) => {
    await startRun(page, 'knight');
    await enterFirstCombat(page);
    expect(await energy(page)).toBe(3);

    const hp0 = await enemyHp(page);
    const atk = await handIndexOf(page, (id) => id === 'k_sunder' || id === 'k_crushing_blow');
    expect(atk).toBeGreaterThanOrEqual(0);
    await tap(page, `[data-testid=hand-card-${atk}]`, CARD_POS);
    await expect(page.locator('.combatant--targetable')).toHaveCount(await page.locator('[data-enemy-uid]').count());
    await tap(page, '[data-enemy-uid] .combatant__figure');
    await expect.poll(() => enemyHp(page)).toBeLessThan(hp0);
    expect(await energy(page)).toBeLessThan(3);

    const def = await handIndexOf(page, (id) => id === 'k_raise_shield');
    if (def >= 0) {
      await tap(page, `[data-testid=hand-card-${def}]`, CARD_POS);
      await tap(page, `[data-testid=hand-card-${def}]`, CARD_POS);
      await expect(page.getByTestId('hero').locator('.hpbar__block')).toBeVisible();
    }

    await tap(page, '[data-testid=end-turn]');
    await expect(page.getByTestId('end-turn')).toContainText('Enemy Turn');
    await expect(page.getByTestId('end-turn')).toContainText('End Turn', { timeout: 15_000 });
    expect(await runState<number>(page, 's.run.combat.turn')).toBe(2);
    expect(await energy(page)).toBe(3);
    await expect(page.getByTestId('combat-log')).toContainText('Turn 2');
  });

  test('drag-and-drop plays a targeted card', async ({ page }) => {
    await startRun(page, 'knight');
    await enterFirstCombat(page);
    const hp0 = await enemyHp(page);
    const atk = await handIndexOf(page, (id) => id === 'k_sunder');
    test.skip(atk < 0, 'no Sunder in opening hand');
    const card = page.getByTestId(`hand-card-${atk}`);
    // Cards fly in from the draw pile (an animation on the inner element); wait for the deal to finish.
    await page.waitForFunction(() =>
      Array.from(document.querySelectorAll('.hand-card__anim')).every((el) => el.getAnimations().every((a) => a.playState !== 'running')),
    );
    const box = (await card.boundingBox())!;
    // Fanned cards are rotated and overlap: grab a point that really belongs to this card.
    const grab = await page.evaluate(
      ({ idx, b }) => {
        for (const fy of [0.55, 0.45, 0.65, 0.35, 0.75]) {
          for (const fx of [0.3, 0.4, 0.2, 0.5, 0.6]) {
            const x = b.x + b.width * fx;
            const y = b.y + b.height * fy;
            if (document.elementFromPoint(x, y)?.closest(`[data-testid=hand-card-${idx}]`)) return { x, y };
          }
        }
        return null;
      },
      { idx: atk, b: box },
    );
    expect(grab).not.toBeNull();
    const target = (await page.locator('[data-enemy-uid] .combatant__figure').first().boundingBox())!;
    await page.mouse.move(grab!.x, grab!.y);
    await page.mouse.down();
    await page.mouse.move(grab!.x + 30, box.y - 100, { steps: 5 });
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => enemyHp(page)).toBeLessThan(hp0);
  });

  test('refuses to play a card without energy', async ({ page }) => {
    await startRun(page, 'knight');
    await enterFirstCombat(page);
    await page.evaluate(() => (window as unknown as { __ashen: { setPlayer(p: { energy: number }): void } }).__ashen.setPlayer({ energy: 0 }));
    const idx = await handIndexOf(page, (id) => id !== '');
    await tap(page, `[data-testid=hand-card-${idx}]`, CARD_POS);
    await expect(page.locator('.toast--error')).toContainText(/Energy/);
  });

  test('defeats an enemy, takes a card reward and moves to the next node @mobile', async ({ page }) => {
    await startRun(page, 'knight');
    await enterFirstCombat(page);
    const deck = await runState<number>(page, 's.run.deck.length');
    await winCombat(page);
    await expect(page.getByTestId('reward-screen')).toBeVisible();
    await tap(page, '[data-testid=reward-card]');
    await expect(page.getByTestId('card-detail')).toBeVisible();
    await tap(page, '[data-testid=card-detail-confirm]');
    await tap(page, '[data-testid=reward-continue]');
    await expect(page.getByTestId('map')).toBeVisible();
    expect(await runState<number>(page, 's.run.deck.length')).toBe(deck + 1);
    const floor = await runState<number>(page, 's.run.visited.length');
    await tap(page, '[data-testid=map-node-reachable]');
    expect(await runState<number>(page, 's.run.visited.length')).toBe(floor + 1);
  });

  test('saves progress and restores it after a reload', async ({ page }) => {
    await startRun(page, 'witch');
    await enterFirstCombat(page);
    const atk = await handIndexOf(page, (id) => id.startsWith('w_'));
    await tap(page, `[data-testid=hand-card-${atk}]`, CARD_POS);
    if (await page.locator('.combatant--targetable').count()) await tap(page, '[data-enemy-uid] .combatant__figure');
    else await tap(page, `[data-testid=hand-card-${atk}]`, CARD_POS);
    const before = await runState<{ hp: number; hand: number; energy: number; seed: string }>(
      page,
      '({ hp: s.run.combat.enemies[0].hp, hand: s.run.combat.hand.length, energy: s.run.combat.player.energy, seed: s.run.seed })',
    );
    await page.reload();
    await expect(page.getByTestId('menu-continue')).toBeVisible();
    await tap(page, '[data-testid=menu-continue]');
    await expect(page.getByTestId('combat-screen')).toBeVisible();
    const after = await runState<typeof before>(
      page,
      '({ hp: s.run.combat.enemies[0].hp, hand: s.run.combat.hand.length, energy: s.run.combat.player.energy, seed: s.run.seed })',
    );
    expect(after).toEqual(before);
  });

  test('completes a Warden fight, claims a boss relic, then wins against the final boss', async ({ page }) => {
    await startRun(page, 'knight');
    await page.evaluate(() => (window as unknown as { __ashen: { jumpToBoss(w: string): void } }).__ashen.jumpToBoss('warden'));
    await tap(page, '[data-testid=map-node-reachable]');
    await expect(page.locator('.combatant--kind-boss')).toBeVisible();
    await winCombat(page);
    await expect(page.getByTestId('reward-screen')).toContainText('Warden');
    await tap(page, '[data-testid=boss-relic]');
    const relics = await runState<number>(page, 's.run.relics.length');
    expect(relics).toBe(2);
    await tap(page, '[data-testid=reward-continue]');
    await page.evaluate(() => (window as unknown as { __ashen: { jumpToBoss(w: string): void } }).__ashen.jumpToBoss('final'));
    await tap(page, '[data-testid=map-node-reachable]');
    await expect(page.locator('.combatant--kind-boss')).toContainText('Pale Sovereign');
    await winCombat(page);
    await expect(page.getByTestId('victory-screen')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('victory-screen')).toContainText('The Veil Lifts');
    await tap(page, '[data-testid=end-menu]');
    await expect(page.getByTestId('main-menu')).toContainText('Victories 1');
    // permanent progress survives
    await page.reload();
    await expect(page.getByTestId('main-menu')).toContainText('Victories 1');
    await expect(page.getByTestId('menu-continue')).toHaveCount(0);
  });

  test('shows the defeat screen when the hero falls', async ({ page }) => {
    await startRun(page, 'knight');
    await enterFirstCombat(page);
    for (let i = 0; i < 6; i++) {
      if (await page.getByTestId('defeat-screen').isVisible().catch(() => false)) break;
      await page.evaluate(() => (window as unknown as { __ashen: { setPlayer(p: { hp: number }): void } }).__ashen.setPlayer({ hp: 1 }));
      await tap(page, '[data-testid=end-turn]');
      await page.waitForTimeout(2500);
    }
    await expect(page.getByTestId('defeat-screen')).toBeVisible({ timeout: 10_000 });
    await tap(page, '[data-testid=end-menu]');
    await expect(page.getByTestId('main-menu')).toContainText('Runs 1');
  });

  test('shop, rest site and event rooms are functional', async ({ page }) => {
    await startRun(page, 'knight');
    for (const type of ['shop', 'rest', 'event']) {
      await page.evaluate((t) => (window as unknown as { __ashen: { goToNodeType(t: string): boolean } }).__ashen.goToNodeType(t), type);
      await tap(page, `[data-testid=map-node-reachable][data-node-type=${type}]`);
      if (type === 'shop') {
        await expect(page.getByTestId('shop-screen')).toBeVisible();
        await page.evaluate(() => (window as unknown as { __ashen: { addGold(n: number): void } }).__ashen.addGold(500));
        const deck = await runState<number>(page, 's.run.deck.length');
        await tap(page, '[data-testid=shop-card]');
        await tap(page, '[data-testid=card-detail-confirm]');
        expect(await runState<number>(page, 's.run.deck.length')).toBe(deck + 1);
      }
      if (type === 'rest') {
        await expect(page.getByTestId('rest-screen')).toBeVisible();
        await tap(page, '[data-testid=rest-upgrade]');
        await tap(page, '.deck-action .card-grid__cell');
        await tap(page, '[data-testid=deck-action-confirm]');
        expect(await runState<number>(page, 's.run.deck.filter((c) => c.upgraded).length')).toBe(1);
      }
      if (type === 'event') {
        await expect(page.getByTestId('event-screen')).toBeVisible();
        await page.locator('[data-testid=event-choice]:not([disabled])').first().click();
        if (await page.getByTestId('deck-action-confirm').isVisible().catch(() => false)) {
          await tap(page, '.deck-action .card-grid__cell');
          await tap(page, '[data-testid=deck-action-confirm]');
        }
        await expect(page.locator('.event__text')).toBeVisible();
        const fight = page.getByTestId('event-fight');
        if (await fight.isVisible().catch(() => false)) break;
        if (await page.getByTestId('event-card').first().isVisible().catch(() => false)) {
          await tap(page, '[data-testid=event-card]');
          await tap(page, '[data-testid=card-detail-confirm]');
        }
      }
      await tap(page, '[data-testid=leave-room]');
      await expect(page.getByTestId('map')).toBeVisible();
    }
  });

  test('combat is usable on a phone-sized screen @mobile', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'phone-only scenario');
    await startRun(page, 'knight');
    await enterFirstCombat(page);
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    const vw = page.viewportSize()!.width;
    expect(width).toBeLessThanOrEqual(vw);
    const hp0 = await enemyHp(page);
    const atk = await handIndexOf(page, (id) => id === 'k_sunder' || id === 'k_crushing_blow');
    await tap(page, `[data-testid=hand-card-${atk}]`, CARD_POS);
    await tap(page, '[data-enemy-uid] .combatant__figure');
    await expect.poll(() => enemyHp(page)).toBeLessThan(hp0);
    // untargeted card via the preview's Play button
    const def = await handIndexOf(page, (id) => id === 'k_raise_shield');
    if (def >= 0) {
      await tap(page, `[data-testid=hand-card-${def}]`, CARD_POS);
      await tap(page, '[data-testid=play-selected]');
      await expect(page.getByTestId('hero').locator('.hpbar__block')).toBeVisible();
    }
    await expect(page.getByTestId('end-turn')).toBeVisible();
  });

  test('a new run carries a starter vial and the debug API can use a vial in combat', async ({ page }) => {
    await startRun(page, 'knight');
    expect(await runState<string[]>(page, 's.run.vials')).toEqual(['mending_tincture']);
    await enterFirstCombat(page);
    await page.evaluate(() => (window as any).__ashen.giveVial('firebrand_flask'));
    const before = await runState<number[]>(page, 's.run.combat.enemies.map(e => e.hp)');
    const uid = await runState<string>(page, 's.run.combat.enemies[0].uid');
    const ok = await page.evaluate((u) => (window as any).__ashen.state().useVial(1, u), uid);
    expect(ok).toBe(true);
    const after = await runState<number[]>(page, 's.run.combat.enemies.map(e => e.hp)');
    expect(after[0]).toBeLessThan(before[0]);
    expect(await runState<string[]>(page, 's.run.vials')).toEqual(['mending_tincture']);
  });
});
