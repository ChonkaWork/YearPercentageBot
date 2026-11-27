import { expect, type Page } from '@playwright/test';

/** Fresh profile with gameplay tips disabled so they never cover the UI under test. */
export async function freshStart(page: Page): Promise<void> {
  await page.goto('/?debug');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('ashenveil.settings', JSON.stringify({ saveVersion: 2, savedAt: 0, data: { hints: false } }));
  });
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible();
}

/** Fresh profile with the default settings (tips enabled). */
export async function freshStartWithHints(page: Page): Promise<void> {
  await page.goto('/?debug');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByTestId('main-menu')).toBeVisible();
}

export async function tap(page: Page, selector: string, opts: { position?: { x: number; y: number } } = {}): Promise<void> {
  const loc = page.locator(selector).first();
  const isMobile = page.viewportSize()!.width < 760;
  if (isMobile) await loc.tap(opts);
  else {
    // Park the pointer first so a hovered (enlarged) neighbouring card does not cover the target.
    if (selector.includes('hand-card')) await page.mouse.move(2, 2);
    await loc.click(opts);
  }
}

export async function startRun(page: Page, hero: 'knight' | 'witch' = 'knight'): Promise<void> {
  await tap(page, '[data-testid=menu-new-run]');
  await expect(page.getByTestId('hero-select')).toBeVisible();
  await tap(page, `[data-testid=hero-${hero}]`);
  await tap(page, '[data-testid=begin-run]');
  await expect(page.getByTestId('map')).toBeVisible();
}

export async function enterFirstCombat(page: Page): Promise<void> {
  await tap(page, '[data-testid=map-node-reachable]');
  await expect(page.getByTestId('combat-screen')).toBeVisible();
  await expect(page.locator('[data-testid^=hand-card-]').first()).toBeVisible();
}

/** Index of the first hand card whose id matches. */
export async function handIndexOf(page: Page, predicate: (id: string) => boolean): Promise<number> {
  const ids = await page.$$eval('[data-testid^=hand-card-]', (els) => els.map((e) => e.getAttribute('data-card') ?? ''));
  return ids.findIndex(predicate);
}

/** A point safely inside a (possibly rotated, partially overlapped) hand card. */
export const CARD_POS = { position: { x: 30, y: 90 } };

export async function energy(page: Page): Promise<number> {
  const text = await page.getByTestId('energy').innerText();
  return Number(text.split('/')[0]);
}

export async function enemyHp(page: Page, index = 0): Promise<number> {
  const text = await page.locator(`[data-testid=enemy-${index}] .hpbar__label`).innerText();
  return Number(text.split('/')[0]);
}

export async function runState<T>(page: Page, fn: string): Promise<T> {
  return page.evaluate(`(() => { const s = window.__ashen.state(); return ${fn}; })()`) as Promise<T>;
}

/** Play the first playable attack in hand on the first living enemy (click to select, click to target). */
export async function playAttack(page: Page): Promise<boolean> {
  const idx = await page.$$eval('[data-testid^=hand-card-]', (els) =>
    els.findIndex((e) => {
      const card = e.querySelector('.card');
      return !!card && card.classList.contains('card--attack') && card.classList.contains('card--playable');
    }),
  );
  if (idx < 0) return false;
  const needsTarget = await page.locator('[data-enemy-uid]').count();
  await tap(page, `[data-testid=hand-card-${idx}]`, CARD_POS);
  if (await page.locator('.combatant--targetable').count()) {
    if (needsTarget) await tap(page, '[data-enemy-uid] .combatant__figure');
  } else {
    await tap(page, `[data-testid=hand-card-${idx}]`, CARD_POS);
  }
  return true;
}

type Debug = { __ashen: { setEnemyHp(n: number): void } };

/** Finish the current combat quickly: set enemies to 1 HP and attack until the combat ends. */
export async function winCombat(page: Page): Promise<void> {
  for (let attempt = 0; attempt < 12; attempt++) {
    const room = await runState<string>(page, 's.run.room');
    if (room !== 'combat') break;
    const phase = await runState<string>(page, 's.run.combat.phase');
    if (phase !== 'player') {
      await page.waitForTimeout(400);
      continue;
    }
    await page.evaluate(() => (window as unknown as Debug).__ashen.setEnemyHp(1));
    await page.waitForTimeout(100);
    const played = await playAttack(page);
    if (!played) {
      await tap(page, '[data-testid=end-turn]');
      await expect(page.getByTestId('end-turn')).toBeEnabled({ timeout: 15_000 });
    }
    await page.waitForTimeout(250);
  }
  await expect(page.getByTestId('reward-screen').or(page.getByTestId('victory-screen'))).toBeVisible({ timeout: 10_000 });
}
