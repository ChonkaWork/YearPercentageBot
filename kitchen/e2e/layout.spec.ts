// Phone layout at 360x640 (@small) and on a Pixel 7 (@portrait): no sideways scroll, targets of 44 px, the game screen fits at 360x560.
import { expect, test, type Page } from '@playwright/test';
import { FIXTURES, ID, prime } from './helpers';

async function noSideScroll(page: Page): Promise<void> {
  const w = page.viewportSize()!.width;
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(w);
  const wide = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll('main *, [role="dialog"] *'))) {
      const r = (el as HTMLElement).getBoundingClientRect();
      if (r.width > 0 && r.right > innerWidth + 0.5) out.push(`${(el as HTMLElement).className || el.tagName} ${Math.round(r.right)}`);
    }
    return out.slice(0, 5);
  });
  expect(wide, 'elements past the right edge').toEqual([]);
}

async function targets(page: Page): Promise<void> {
  const small = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll('button, [role="button"], input'))) {
      const r = (el as HTMLElement).getBoundingClientRect();
      const st = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || st.visibility === 'hidden' || st.display === 'none') continue;
      if (r.width < 43.5 || r.height < 43.5) out.push(`${(el as HTMLElement).dataset.testid ?? el.tagName} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return out;
  });
  expect(small, 'targets under 44 px').toEqual([]);
}

async function gameFits(page: Page): Promise<void> {
  const o = await page.evaluate(() => { const g = document.querySelector('[data-testid="game-screen"]') as HTMLElement; return { s: g.scrollHeight, c: g.clientHeight, w: g.scrollWidth, cw: g.clientWidth }; });
  expect(o.s, 'game screen scrolls vertically').toBeLessThanOrEqual(o.c);
  expect(o.w).toBeLessThanOrEqual(o.cw);
  // everything inside stays inside: the action bar, both rails, both bars, the board
  const vp = page.viewportSize()!;
  for (const id of ['action-bar', 'rail-0', 'rail-1', 'bar-0', 'bar-1', 'board', 'turn-text']) {
    const b = await page.getByTestId(id).boundingBox();
    expect(b, id).not.toBeNull();
    expect(b!.y, id).toBeGreaterThanOrEqual(-0.5);
    expect(b!.y + b!.height, id).toBeLessThanOrEqual(vp.height + 0.5);
    expect(b!.x + b!.width, id).toBeLessThanOrEqual(vp.width + 0.5);
  }
  const bar = (await page.getByTestId('action-bar').boundingBox())!;
  for (const btn of await page.getByTestId('action-bar').locator('button').all()) {
    const b = (await btn.boundingBox())!;
    expect(b.y).toBeGreaterThanOrEqual(bar.y - 1);
    expect(b.y + b.height).toBeLessThanOrEqual(vp.height + 0.5);
  }
  // the street keeps room for the dice
  const board = (await page.getByTestId('board').boundingBox())!;
  expect(board.height).toBeGreaterThanOrEqual(64);
}

for (const tag of ['@small', '@portrait']) {
  test.describe(`layout ${tag}`, () => {
    test(`title and how-to ${tag}`, async ({ page }) => {
      await prime(page);
      await page.goto('/?debug');
      await expect(page.getByTestId(ID.title)).toBeVisible();
      await noSideScroll(page);
      await targets(page);
      await page.getByTestId('btn-howto').click();
      await expect(page.getByTestId('howto-sheet')).toBeVisible();
      await noSideScroll(page);
      await targets(page);
    });

    test(`lobby ${tag}`, async ({ page }) => {
      await prime(page);
      await page.goto('/?debug');
      await expect(page.getByTestId(ID.create)).toBeEnabled();
      await page.getByTestId(ID.create).click();
      await expect(page.getByTestId(ID.lobby)).toBeVisible();
      await expect(page.getByTestId('room-code')).toHaveText(/^[A-Z0-9]{4}$/);
      await noSideScroll(page);
      await targets(page);
      await page.getByTestId('btn-leave').click();
      await expect(page.getByTestId(ID.title)).toBeVisible();
    });

    for (const fx of FIXTURES) {
      test(`fixture ${fx} ${tag}`, async ({ page }) => {
        await prime(page);
        if (tag === '@small') await page.setViewportSize({ width: 360, height: 560 });
        await page.goto(`/?debug&fast&fixture=${fx}`);
        if (fx === 'done') {
          await expect(page.getByTestId('result-screen')).toBeVisible();
          await expect(page.getByTestId('btn-again')).toBeVisible();
          await noSideScroll(page);
          await targets(page);
          return;
        }
        await expect(page.getByTestId('game-screen')).toBeVisible();
        if (fx === 'market') {
          await expect(page.getByTestId('market-sheet')).toBeVisible();
          await page.getByTestId('card-coffee').click();
          await noSideScroll(page);
          await targets(page);
          await page.getByTestId('market-sheet-close').click();
        }
        await noSideScroll(page);
        await targets(page);
        await gameFits(page);
        if (fx === 'buy' || fx === 'rich') {
          await page.getByTestId('rail-0').click();
          await expect(page.getByTestId('tableau-sheet')).toBeVisible();
          await noSideScroll(page);
          await targets(page);
          await page.getByTestId('tableau-sheet-close').click();
          await page.getByTestId('rail-1').click();
          await expect(page.getByTestId('tableau-sheet')).toBeVisible();
          await noSideScroll(page);
          await targets(page);
        }
      });
    }
  });
}
