// The placing flow by touch-style taps (PLAN 4.2), on fixture games (real engine states, no hub needed).
import { expect, test, type Page } from '@playwright/test';
import { UK } from '../src/content/uk';
import { dbg } from './helpers';

async function open(page: Page, fixture: string): Promise<void> {
  await page.goto(`/?debug&fixture=${fixture}`);
  await expect(page.getByTestId('game-screen')).toBeVisible();
  await page.waitForFunction(() => '__swamp' in window);
}

/** A free tile and an anchor cell that offers at least two ways to lie (so Rotate is enabled). */
async function pickTwoWay(page: Page): Promise<{ tile: string; x: number; y: number }> {
  const r = await dbg(page, (api) => {
    const v = api.view()!;
    for (const slot of v.row) {
      if (slot.by !== null) continue;
      const spots = api.legal(slot.tile);
      const D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
      for (const s of spots) {
        const covers = spots.filter((q) => (q.x === s.x && q.y === s.y) || (q.x + D[q.dir][0] === s.x && q.y + D[q.dir][1] === s.y));
        if (covers.length >= 2) return { tile: slot.tile, x: s.x, y: s.y };
      }
    }
    return null;
  });
  expect(r, 'a tile with a two-way anchor').not.toBeNull();
  return r!;
}

test('select, glow, ghost, rotate, undo (nothing sent), confirm', async ({ page }) => {
  await open(page, 'mid');
  const { tile, x, y } = await pickTwoWay(page);
  const before = await dbg(page, (api) => ({ seq: api.view()!.last?.seq ?? 0, lands: api.view()!.lands[0].length }));

  await page.getByTestId(`tile-${tile}`).click();
  await expect(page.getByTestId(`tile-${tile}`)).toHaveAttribute('data-selected', '1');
  await expect(page.locator('[data-glow="1"]').first()).toBeVisible();
  await expect(page.getByTestId('hint')).toHaveText(UK.placePickSpot);
  await expect(page.getByTestId('ghost')).toHaveCount(0);
  await expect(page.getByTestId('btn-confirm')).toBeDisabled();

  await page.getByTestId(`cell-${x}-${y}`).click();
  await expect(page.getByTestId('ghost')).toHaveCount(1);
  await expect(page.getByTestId('hint')).toHaveText(UK.placeAdjust);
  await expect(page.getByTestId('gain-chip')).toBeVisible();
  await expect(page.getByTestId('btn-confirm')).toBeEnabled();
  const first = await page.getByTestId('ghost').getAttribute('data-cells');

  await page.getByTestId('btn-rotate').click();
  await expect(page.getByTestId('ghost')).not.toHaveAttribute('data-cells', first!);

  await page.getByTestId('btn-undo').click();
  await expect(page.getByTestId('ghost')).toHaveCount(0);
  await expect(page.getByTestId(`tile-${tile}`)).toHaveAttribute('data-selected', '1');
  expect(await dbg(page, (api) => api.view()!.last?.seq ?? 0)).toBe(before.seq);
  await page.getByTestId('btn-undo').click();
  await expect(page.getByTestId(`tile-${tile}`)).toHaveAttribute('data-selected', '0');

  await page.getByTestId(`tile-${tile}`).click();
  await page.getByTestId(`cell-${x}-${y}`).click();
  await page.getByTestId('btn-confirm').click();
  await expect.poll(() => dbg(page, (api) => api.view()!.lands[0].length)).toBe(before.lands + 1);
  await expect(page.getByTestId('ghost')).toHaveCount(0);
  await expect(page.getByTestId(`tile-${tile}`)).toHaveAttribute('data-taken', '1');
});

test('a cell that does not glow says why', async ({ page }) => {
  await open(page, 'mid');
  const { tile } = await pickTwoWay(page);
  await page.getByTestId(`tile-${tile}`).click();
  await page.getByTestId('cell-0-0').click({ force: true });       // the hut
  await expect(page.getByTestId('toast').first()).toHaveText(UK.spotProblems.occupied);
  const dead = page.locator('[data-glow="0"][data-filled="0"]').first();
  await dead.click({ force: true });
  await expect(page.getByTestId('toast').last()).toBeVisible();
  await expect(page.getByTestId('ghost')).toHaveCount(0);
});

test('trying on works off turn, with Confirm disabled', async ({ page }) => {
  await open(page, 'partner');
  expect(await dbg(page, (api) => api.view()!.turn)).toBe(1);
  const { tile, x, y } = await pickTwoWay(page);
  await page.getByTestId(`tile-${tile}`).click();
  await expect(page.getByTestId('hint')).toHaveText(UK.tryOn);
  await page.getByTestId(`cell-${x}-${y}`).click();
  await expect(page.getByTestId('ghost')).toHaveCount(1);
  await expect(page.getByTestId('btn-confirm')).toBeDisabled();
});

test('a tile with no spot offers to take it and drown it', async ({ page }) => {
  await open(page, 'nospot');
  const tile = await dbg(page, (api) => api.view()!.row.find((r) => r.by === null && api.legal(r.tile).length === 0)?.tile ?? null);
  expect(tile).not.toBeNull();
  const before = await dbg(page, (api) => api.view()!.drowned[0].length);
  await page.getByTestId(`tile-${tile}`).click();
  await expect(page.getByTestId('nospot-sheet')).toBeVisible();
  await expect(page.locator('[data-glow="1"]')).toHaveCount(0);
  await page.getByTestId('btn-drown').click();
  await expect(page.getByTestId('confirm')).toContainText(UK.drownConfirm);
  await page.getByTestId('btn-confirm-yes').click();
  await expect.poll(() => dbg(page, (api) => api.view()!.drowned[0].length)).toBe(before + 1);
});
