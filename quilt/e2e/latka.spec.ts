// The bonus patch: the mode opens by itself, a tap on an empty cell and «Залатати» sews it.
import { expect, test } from '@playwright/test';
import { dbg, ID, prime, tapCell } from './helpers';

test('bonus patch by tap @small', async ({ page }) => {
  await prime(page);
  await page.goto('/?hotseat&debug&seed=5');
  await expect(page.getByTestId('game-screen')).toBeVisible();
  // spin until somebody crosses space 7
  let pending = 0;
  for (let i = 0; i < 40 && pending === 0; i++) {
    await dbg(page, (api) => api.send({ t: 'pass' }));
    pending = await dbg(page, (api) => api.view()!.pending);
  }
  expect(pending).toBeGreaterThan(0);
  await expect(page.getByTestId('btn-sew')).toBeDisabled();
  await expect(page.getByTestId('preview')).toContainText('Латка');
  await page.screenshot({ path: process.env.SHOTS ? `${process.env.SHOTS}/07-bonus-patch.png` : undefined });
  await tapCell(page, 3, 3);
  await expect(page.getByTestId(ID.sew)).toBeEnabled();
  const n0 = await dbg(page, (api) => api.view()!.players.reduce((a, p) => a + p.placed.length, 0));
  await page.getByTestId(ID.sew).click();
  await expect.poll(() => dbg(page, (api) => api.view()!.players.reduce((a, p) => a + p.placed.length, 0))).toBe(n0 + 1);
  expect(await dbg(page, (api) => api.view()!.pending)).toBe(0);
});
