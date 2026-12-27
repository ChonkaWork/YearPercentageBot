// The end of a round: the overlay's captions carry the arithmetic of the log entries; skip works; a reload in the next round does not replay.
import { expect, test } from '@playwright/test';
import { dbg, ID, startLocalFromTitle } from './helpers';

test('tiling captions carry the arithmetic, skip works, a reload does not replay', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await startLocalFromTitle(page, 'greedy', { query: 'debug&botdelay=0&seed=9' });
  // collect every caption the overlay shows
  await page.evaluate(() => {
    const w = window as unknown as { __caps: string[] };
    w.__caps = [];
    new MutationObserver(() => { const c = document.querySelector('[data-testid="tiling-caption"]'); if (c?.textContent && !w.__caps.includes(c.textContent)) w.__caps.push(c.textContent); }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  // play until the round ends
  const round0 = await dbg(page, (api) => api.view()!.round);
  for (let i = 0; i < 200; i++) {
    if (await page.getByTestId('tiling-overlay').isVisible()) break;
    await dbg(page, (api) => api.auto('greedy'));
    await page.waitForTimeout(30);
  }
  await expect(page.getByTestId('tiling-overlay')).toBeVisible();
  await expect(page.getByTestId('tiling-caption')).toBeVisible();
  // let a few steps play, then read the log of the round that ended
  await page.waitForTimeout(5000);
  const caps = await page.evaluate(() => (window as unknown as { __caps: string[] }).__caps);
  const log = await dbg(page, (api, r) => api.view()!.log.filter((e) => e.round === r && e.k === 'tile'), round0);
  expect(log.length).toBeGreaterThan(0);
  const first = log[0] as { points: number; h: number; v: number };
  expect(caps.some((c) => c.includes(`+${first.points}`)), `no caption with +${first.points} in ${JSON.stringify(caps)}`).toBe(true);
  for (const e of log as { points: number; h: number; v: number }[]) {
    // the arithmetic of the entry appears in some caption: «h поспіль … v поспіль … = +n», or the row / column alone, or «+1»
    const want = e.h > 1 && e.v > 1 ? `${e.h} + ${e.v} = +${e.points}` : `+${e.points}`;
    if (caps.some((c) => c.includes(want))) continue;
    // the playback may still be running: wait for the rest
    await expect.poll(async () => (await page.evaluate(() => (window as unknown as { __caps: string[] }).__caps)).some((c) => c.includes(want)), { timeout: 20_000 }).toBe(true);
  }
  // skip
  if (await page.getByTestId(ID.skip).isVisible()) await page.getByTestId(ID.skip).tap();
  await expect(page.getByTestId('tiling-overlay')).toHaveCount(0, { timeout: 10_000 });
  // reload in the next round, through the Title's «Повернутися до гри»: the overlay does not come back
  await page.goto('/?debug&botdelay=0');
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await page.getByTestId('btn-resume').tap();
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await page.waitForTimeout(1800);
  await expect(page.getByTestId('tiling-overlay')).toHaveCount(0);
  await ctx.close();
});
