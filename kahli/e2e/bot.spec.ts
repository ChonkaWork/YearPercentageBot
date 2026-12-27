// A local game against each bot, on each stove, started from the Title by a tap; autoPlay() to the result; the reveal can be skipped.
import { expect, test } from '@playwright/test';
import { dbg, ID, skipReveal, startLocalFromTitle } from './helpers';

for (const level of ['greedy', 'strong'] as const) {
  for (const free of [false, true]) {
    test(`bot ${level}, ${free ? 'free' : 'painted'} stove: to the result`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
      const page = await ctx.newPage();
      await startLocalFromTitle(page, level, { free, query: 'debug&botdelay=0&seed=3' });
      expect(await dbg(page, (api) => api.view()!.free)).toBe(free);
      const n = await dbg(page, (api) => api.autoPlay('greedy'));
      expect(n).toBeGreaterThan(20);
      await expect(page.getByTestId(ID.result)).toBeVisible();
      await skipReveal(page);
      await expect(page.getByTestId(ID.toTitle)).toBeVisible();
      await ctx.close();
    });
  }
}
