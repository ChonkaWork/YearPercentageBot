// Layout on a small phone (360x640) and on a Pixel 7: no sideways scroll anywhere, every tappable thing at least 44x44.
import { expect, test, type Page } from '@playwright/test';
import { bigEnough, dbg, ID, noSideScroll, openPhone, skipReveal } from './helpers';

const checkAll = async (page: Page): Promise<void> => { await noSideScroll(page); await bigEnough(page); };

for (const tag of ['@small', '@portrait']) {
  test(`${tag} Title, Lobby, how-to and the sheet of leaving fit the screen`, async ({ browser }) => {
    // the project's own device is the browser's default viewport: reuse the project's context options
    const s = await openFresh(browser);
    const { page } = s;
    await expect(page.getByTestId(ID.title)).toBeVisible();
    await checkAll(page);
    // scrolled to the very bottom too
    await page.evaluate(() => { document.querySelector('.screen')!.scrollTop = 99999; });
    await checkAll(page);
    await page.getByTestId('btn-howto').click();
    await expect(page.getByTestId('howto-sheet')).toBeVisible();
    await checkAll(page);
    const widest = await page.evaluate(() => Math.max(...Array.from(document.querySelectorAll('[data-testid=howto-sheet] *')).map((e) => e.getBoundingClientRect().right)));
    expect(widest).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
    await page.getByTestId('howto-sheet-close').click();
    await page.getByTestId(ID.create).click();
    await expect(page.getByTestId(ID.lobby)).toBeVisible();
    await checkAll(page);
    await page.getByTestId('btn-leave').click();
    await expect(page.getByTestId('leave-sheet')).toBeVisible();
    await checkAll(page);
    await s.close();
  });

  test(`${tag} Result (the reveal and the table) fits, and a long name does not break it`, async ({ browser }) => {
    const s = await openFresh(browser, 'Ярослава Мудра, ', 'debug&bot=strong&botdelay=0');
    const { page } = s;
    await expect(page.getByTestId(ID.game)).toBeVisible();
    await dbg(page, (api) => api.autoPlay('strong'));
    await expect(page.getByTestId('reveal')).toBeVisible();
    for (const step of ['step-cards', 'step-patrons', 'step-total']) {
      await expect(page.locator(`.reveal.${step}`)).toBeVisible({ timeout: 12_000 });
      await checkAll(page);
      // nothing sticks out of its column
      const out = await page.evaluate(() => Array.from(document.querySelectorAll('.reveal-col')).some((c) => c.scrollWidth > c.clientWidth + 1));
      expect(out).toBe(false);
    }
    await skipReveal(page);
    await checkAll(page);
    const clipped = await page.evaluate(() => Array.from(document.querySelectorAll('.result-col, .rt-row')).some((c) => c.scrollWidth > c.clientWidth + 1));
    expect(clipped).toBe(false);
    await s.close();
  });

  test(`${tag} Result: both buttons stay on the screen`, async ({ browser }) => {
    const s = await openFresh(browser, 'Оля', 'debug&bot=greedy&botdelay=0');
    const { page } = s;
    await expect(page.getByTestId(ID.game)).toBeVisible();
    await dbg(page, (api) => api.autoPlay());
    await skipReveal(page);
    await checkAll(page);
    // the buttons stay on screen whatever the table above them needs
    for (const id of [ID.again, ID.toTitle]) {
      const box = (await page.getByTestId(id).boundingBox())!;
      expect(box.y + box.height, id).toBeLessThanOrEqual(await page.evaluate(() => innerHeight));
    }
    await s.close();
  });

  test(`${tag} Game: idle, picking and every sheet fit; the action bar is visible; no card text is clipped`, async ({ browser }) => {
    const s = await openFresh(browser, 'Оля', 'debug&bot=greedy&botdelay=0&seed=4');
    const { page } = s;
    await expect(page.getByTestId(ID.game)).toBeVisible();
    const sizes = tag === '@small' ? [[360, 560], [360, 640]] : [[412, 915]];
    for (const [w, h] of sizes) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(150);
      await checkAll(page);
      // the game screen never scrolls and the action bar is fully on the screen
      const noScroll = await page.evaluate(() => { const g = document.querySelector('[data-testid=game-screen]')!; return [g.scrollHeight <= g.clientHeight + 1, document.documentElement.scrollHeight <= innerHeight + 1]; });
      expect(noScroll, `${w}x${h}`).toEqual([true, true]);
      const bar = (await page.getByTestId('action-bar').boundingBox())!;
      expect(bar.y + bar.height, `${w}x${h} action bar`).toBeLessThanOrEqual(h + 0.5);
      const clipped = await page.evaluate(() => Array.from(document.querySelectorAll('.card')).filter((c) => c.scrollWidth > c.clientWidth + 1).length);
      expect(clipped, 'cards with clipped content').toBe(0);
    }
    // picking
    await page.getByTestId(ID.bank('yellow')).click();
    await page.getByTestId(ID.bank('red')).click();
    await expect(page.getByTestId(ID.take)).toBeVisible();
    await checkAll(page);
    await page.getByTestId(ID.clear).click();
    // every sheet
    const v = await dbg(page, (api) => api.view()!);
    const card = v.rows[0].find((c) => c)!;
    const sheets: [string, unknown, string][] = [
      ['card', { card }, 'card-sheet'], ['deck', { deck: 2 }, 'deck-sheet'], ['patron', { patron: v.patrons[0] }, 'patron-sheet'],
      ['basket', 'basket', 'basket-sheet'], ['opp', 'opp', 'opp-sheet'], ['log', 'log', 'log-sheet'], ['howto', 'howto', 'howto-sheet'],
    ];
    for (const [name, what, id] of sheets) {
      await dbg(page, (api, w) => api.ui.open(w as never), what);
      await expect(page.getByTestId(id), name).toBeVisible();
      await page.waitForTimeout(350);
      await noSideScroll(page);
      await bigEnough(page);
      if (name === 'howto') await page.getByTestId('howto-sheet-close').click(); else await dbg(page, (api) => api.ui.open(null));
      await expect(page.getByTestId(id)).toBeHidden();
    }
    await s.close();
  });
}

/** A fresh phone with the project's device settings (not the 412x915 default of `openPhone`). */
async function openFresh(browser: import('@playwright/test').Browser, name = 'Оля', query = 'debug'): Promise<{ page: Page; close(): Promise<void> }> {
  void openPhone;
  const info = test.info().project.use;
  const ctx = await browser.newContext({ ...info, viewport: info.viewport ?? undefined });
  const page = await ctx.newPage();
  await page.addInitScript((n) => { try { localStorage.setItem('pysanky.name', n); localStorage.setItem('pysanky.howto', '1'); localStorage.setItem('pysanky.peek', '1'); } catch { /* none */ } }, name);
  await page.goto(`/?${query}`);
  await page.waitForFunction(() => '__pysanky' in window);
  return { page, close: () => ctx.close() };
}
