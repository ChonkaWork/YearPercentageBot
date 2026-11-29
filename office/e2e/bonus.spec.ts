// «Премія місяця»: the reward sheet cannot be dismissed, the pick lands on the board (docs/PLAN.md 3.3).
// The line is found with the sim of the manager bot: seed 1 against the assistant reaches a triple in round 8.
import { expect, test } from '@playwright/test';
import { dbg } from './helpers';
import { startSolo, view } from './solo-helpers';

test('a triple shows the reward sheet and the pick lands on the board @small', async ({ page }) => {
  test.setTimeout(90_000);
  await startSolo(page, 'assistant', 1);
  for (let i = 0; i < 400; i++) {
    const state = await dbg(page, async (api) => {
      const v = api.view();
      if (!v) return 'none';
      if (v.me.bonus) return 'bonus';
      if (v.battle) { api.battle.skip(); await api.send({ t: 'seen' }); return 'battle'; }
      if (v.phase === 'done') return 'done';
      if (v.me.ready) return 'wait';
      await api.bot.step('manager');
      return 'step';
    });
    if (state === 'bonus') break;
    if (state === 'done') throw new Error('the game ended without a triple');
    if (state === 'wait') await page.waitForTimeout(30);
  }
  await expect(page.getByTestId('bonus-sheet')).toBeVisible();
  const before = await view(page, (v) => ({ n: v.me.board.length, options: v.me.bonus }));
  expect(before.options).toHaveLength(3);
  // cannot be dismissed
  await page.getByTestId('bonus-sheet-back').click({ position: { x: 5, y: 5 } });
  await expect(page.getByTestId('bonus-sheet')).toBeVisible();
  await expect(page.getByTestId('btn-ready')).toBeDisabled();
  await page.getByTestId('bonus-1').tap();
  await expect(page.getByTestId('bonus-detail')).toContainText(/./);
  await page.getByTestId('btn-bonus-pick').tap();
  await expect(page.getByTestId('bonus-sheet')).toBeHidden();
  const after = await view(page, (v) => ({ ids: v.me.board.map((u) => u.id), gold: v.me.board.filter((u) => u.gold).length }));
  expect(after.gold).toBeGreaterThan(0);
  expect(after.ids).toContain(before.options![1]);
});
