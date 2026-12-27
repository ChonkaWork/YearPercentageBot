// One phone, two people: the boards swap with the turn, the banner names the mover, autoPlay() finishes it.
import { expect, test } from '@playwright/test';
import { dbg, ID, skipReveal, startLocalFromTitle } from './helpers';
import { UK, fmt } from '../src/content/uk';

test('hot seat: the phone changes hands, the banner names the mover, a whole game', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await startLocalFromTitle(page, 'hotseat');
  const v0 = (await dbg(page, (api) => api.view()!))!;
  const name0 = UK.hotseatNames[v0.turn];
  await expect(page.getByTestId('hotseat-banner')).toHaveText(fmt(UK.hotseatBanner, { name: name0 }));
  await dbg(page, (api) => api.auto('greedy'));
  await expect.poll(() => dbg(page, (api) => api.view()!.you)).toBe(1 - v0.you);
  await expect(page.getByTestId('hotseat-banner')).toHaveText(fmt(UK.hotseatBanner, { name: UK.hotseatNames[1 - v0.turn] }));
  await expect(page.getByTestId('toast')).toContainText(fmt(UK.hotseatPass, { name: UK.hotseatNames[1 - v0.turn] }));
  const n = await dbg(page, (api) => api.autoPlay('greedy'));
  expect(n).toBeGreaterThan(20);
  await expect(page.getByTestId(ID.result)).toBeVisible();
  await skipReveal(page);
  await ctx.close();
});
