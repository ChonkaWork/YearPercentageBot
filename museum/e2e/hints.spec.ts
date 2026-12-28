// Two people who have read nothing (docs/PLAN.md 3, 11.3): a fresh phone, tips on, and a whole first turn by tapping only what
// glows. No tap is refused, the hint line always says something, and the tips stand on the screen without hiding the taps.
import { expect, test, type Page } from '@playwright/test';
import { ID } from './helpers';
import { tapGlow } from './table';

/** A tip is wholly on the screen and its buttons can be hit. */
async function tipFits(page: Page): Promise<void> {
  const tip = page.locator('.tip');
  const box = (await tip.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.x, 'the tip leaves the screen').toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
  for (const id of ['btn-tip-ok', 'btn-tips-off']) {
    const b = (await page.getByTestId(id).boundingBox())!;
    expect(Math.min(b.width, b.height), id).toBeGreaterThanOrEqual(43.5);
  }
}

test('a whole first turn by tapping only what glows @small', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // no ?debug: tips are on and the partner plays at its own pace, as on a phone
  await page.goto('/?seed=11');
  await page.getByTestId('btn-bot').click();
  await page.getByTestId(ID.ready).click();
  await page.getByTestId(ID.start).click();
  await expect(page.getByTestId(ID.table)).toBeVisible();

  const tips = new Set<string>();
  const taps: string[] = [];
  for (let i = 0; i < 40; i++) {
    // a person looks before they tap: a note comes half a second after the table stands still
    const tip = page.locator('.tip');
    // (while the museum moves nothing glows: then it is the note that waits)
    await expect(page.locator('.t-glow, .tip').first()).toBeVisible({ timeout: 40_000 });
    await tip.waitFor({ timeout: 1500 }).catch(() => {});
    if (await tip.isVisible()) {
      tips.add((await tip.getAttribute('data-testid'))!);
      await tipFits(page);
    }
    const what = await tapGlow(page);
    expect(what, 'the night cannot be over in the first turn').not.toBeNull();
    taps.push(what!);
    await expect(page.getByTestId('hint')).not.toHaveText('');
    if (what === 'btn-end') break;
  }
  expect(taps, taps.join(', ')).toContain('btn-end');
  expect(taps).toContain('btn-play-all');
  await expect(page.getByTestId('turn-chip')).not.toHaveClass(/mine/);
  expect([...tips], `tips seen in the first turn; taps: ${taps.join(', ')}`).toContain('tip-playAll');
  expect(errors).toEqual([]);
});
