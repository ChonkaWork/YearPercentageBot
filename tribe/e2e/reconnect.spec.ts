// Connection (PLAN 4.7): a cut shows the banner and comes back to the same state; a reload keeps the seat.
// The hub restart and the reload in the middle of a whole game are in step0.spec.ts.
import { expect, test } from '@playwright/test';
import { bothBack, dbg, ID, mustAct, ready, seatTwo, view } from './helpers';

test('a cut and a reload keep the seat and the game', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser);
  for (let i = 0; i < 4; i++) for (const p of [a, b]) if (await mustAct(p)) await dbg(p, (api) => api.auto('greedy'));
  await bothBack(a, b);
  const before = await view(a);
  await dbg(a, (api) => api.net.cut(3000));
  await expect(a.getByTestId(ID.banner)).toBeVisible();
  await expect(a.getByTestId(ID.banner)).toHaveCount(0, { timeout: 15_000 });
  await bothBack(a, b);
  expect(await view(a)).toEqual(before);
  await a.reload();
  await ready(a);
  await expect(a.getByTestId(ID.game)).toBeVisible();
  await bothBack(a, b);
  expect(await view(a)).toEqual(before);
  await close();
});
