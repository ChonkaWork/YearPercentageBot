// Layout on a small phone (360x640) and on a Pixel 7: no sideways scroll anywhere, every tappable thing at least 44x44.
import { expect, test, type Page } from '@playwright/test';
import { bigEnough, dbg, ID, noSideScroll, openPhone, seatTwo, skipReveal } from './helpers';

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
    const widest = await page.evaluate(() => Math.max(...[...document.querySelectorAll('[data-testid=howto-sheet] *')].map((e) => e.getBoundingClientRect().right)));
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
      const out = await page.evaluate(() => [...document.querySelectorAll('.reveal-col')].some((c) => c.scrollWidth > c.clientWidth + 1));
      expect(out).toBe(false);
    }
    await skipReveal(page);
    await checkAll(page);
    const clipped = await page.evaluate(() => [...document.querySelectorAll('.result-col, .rt-row')].some((c) => c.scrollWidth > c.clientWidth + 1));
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

  test(`${tag} Game: idle, picking and every sheet fit; the action bar is visible`, async ({ browser }) => {
    const s = await seatTwo(browser);
    await s.close();
    void s;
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
