// Solo against both bots, started by a tap on the Title; hot seat is in hotseat.spec.ts.
import { expect, test } from '@playwright/test';
import { dbg, ID, openPhone, skipReveal } from './helpers';

for (const level of ['greedy', 'strong'] as const) {
  test(`solo against the ${level} bot: from the Title to the result and a rematch`, async ({ browser }) => {
    const { page, close } = await openPhone(browser, 'Оля', 'debug&botdelay=0');
    await expect(page.getByTestId(ID.title)).toBeVisible();
    await page.getByTestId(`btn-bot-${level}`).click();
    await expect(page.getByTestId(ID.game)).toBeVisible();
    expect(await dbg(page, (api) => api.state().mode)).toBe('bot');
    expect(await dbg(page, (api) => api.state().botLevel)).toBe(level);
    const n = await dbg(page, (api, l) => api.autoPlay(l), level);
    expect(n).toBeGreaterThan(10);
    await expect(page.getByTestId(ID.result)).toBeVisible();
    // the reveal runs, and the skip button leads to the table
    await expect(page.getByTestId('reveal')).toBeVisible();
    await skipReveal(page);
    const r = await dbg(page, (api) => api.view()!.result!);
    await expect(page.getByTestId('total-0')).toHaveText(String(r.scores[0].points));
    await expect(page.getByTestId('total-1')).toHaveText(String(r.scores[1].points));
    // one tap restarts against a bot, and the loser moves first
    await page.getByTestId(ID.again).click();
    await expect(page.getByTestId(ID.game)).toBeVisible();
    expect(await dbg(page, (api) => api.view()!.game)).toBe(1);
    expect(await dbg(page, (api) => api.view()!.first)).toBe(r.winner === 0 ? 1 : 0);
    await close();
  });
}

test('?bot=strong starts at once; the debug hook skips the reveal', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля', 'debug&bot=strong&botdelay=0');
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await dbg(page, (api) => api.autoPlay('strong'));
  await expect(page.getByTestId('reveal')).toBeVisible();
  await expect(page.getByTestId('reveal-close')).toBeVisible();
  // the debug hook skips it
  await dbg(page, (api) => api.reveal.skip());
  await expect(page.getByTestId(ID.again)).toBeVisible();
  await expect(page.getByTestId('reveal')).toHaveCount(0);
  await close();
});

test('the reveal can be skipped by a tap anywhere, and reduced motion goes straight to the table', async ({ browser }) => {
  const a = await openPhone(browser, 'Оля', 'debug&bot=greedy&botdelay=0');
  await dbg(a.page, (api) => api.autoPlay());
  await expect(a.page.getByTestId('reveal')).toBeVisible();
  await a.page.getByTestId('reveal').click({ position: { x: 180, y: 300 } });
  await expect(a.page.getByTestId(ID.again)).toBeVisible();
  await a.close();

  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.addInitScript(() => { localStorage.setItem('pysanky.howto', '1'); });
  await page.goto('/?debug&bot=greedy&botdelay=0');
  await page.waitForFunction(() => '__pysanky' in window);
  await dbg(page, (api) => api.autoPlay());
  await expect(page.getByTestId(ID.again)).toBeVisible();
  await expect(page.getByTestId('reveal')).toHaveCount(0);
  await ctx.close();
});
