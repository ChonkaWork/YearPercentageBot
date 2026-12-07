// Layout on a small phone (360x640) and on a Pixel 7: no sideways scroll, every tappable thing at least 44x44; reduced motion stops every animation.
import { expect, test, type Page } from '@playwright/test';
import { bigEnough, closeZoom, dbg, dismissRole, ID, noSideScroll, openFresh, skipReveal, toResult, wrongPickHot } from './helpers';

const checkAll = async (page: Page): Promise<void> => { await noSideScroll(page); await bigEnough(page); };
const running = (page: Page): Promise<string[]> => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').map((a) => ((a as CSSAnimation).animationName ?? a.constructor.name) + ' on ' + ((a.effect as KeyframeEffect | null)?.target as Element | null)?.className));

/** Hot seat: the phone in the hands of `who`. */
const hold = (page: Page, who: 'ghost' | 'medium'): Promise<void> => dbg(page, (api, w) => { const v = api.view()!; api.local.seat((w === 'ghost' ? v.ghost : 1 - v.ghost) as 0 | 1); }, who);

for (const tag of ['@small', '@portrait']) {
  test(`${tag} Title, how-to, Lobby, the leave sheet and the gallery fit the screen`, async ({ browser }) => {
    const { page, close } = await openFresh(browser);
    await expect(page.getByTestId(ID.title)).toBeVisible();
    await checkAll(page);
    await page.evaluate(() => { document.querySelector('.screen')!.scrollTop = 99999; });
    await checkAll(page);
    await page.getByTestId('btn-howto').click();
    await expect(page.getByTestId('howto-sheet')).toBeVisible();
    await page.waitForTimeout(300);
    await checkAll(page);
    // the pictures of the how-to stay inside the sheet, at every scroll position
    for (const y of [0, 400, 800, 99999]) {
      await page.evaluate((top) => { document.querySelector('.sheet-body')!.scrollTop = top; }, y);
      await noSideScroll(page);
      const widest = await page.evaluate(() => Math.max(...Array.from(document.querySelectorAll('[data-testid=howto-sheet] *')).filter((e) => e.tagName.toLowerCase() === 'svg' || !e.closest('svg')).map((e) => e.getBoundingClientRect().right)));
      expect(widest).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
    }
    await page.getByTestId('howto-sheet-close').click();
    await page.getByTestId(ID.create).click();
    await expect(page.getByTestId(ID.lobby)).toBeVisible();
    await checkAll(page);
    await page.getByTestId('btn-leave').click();
    await expect(page.getByTestId('leave-sheet')).toBeVisible();
    await checkAll(page);
    await page.getByTestId('leave-sheet-yes').click();
    // leaving the room returns to the Title; wait for it, so the next navigation does not abort a running one
    await expect(page.getByTestId('title-screen')).toBeVisible();
    await page.waitForTimeout(400);   // a closing sheet pops its history entry asynchronously; a navigation started meanwhile is aborted
    await page.goto('/?gallery');
    await expect(page.getByTestId('gallery-screen')).toBeVisible();
    for (const y of [0, 500, 99999]) { await page.evaluate((top) => { document.querySelector('.screen')!.scrollTop = top; }, y); await checkAll(page); }
    await close();
  });

  test(`${tag} the night: ghost idle and composing, the curtain, the medium guessing with five dreams, zoom, album, how-to; no scroll at 360x560`, async ({ browser }) => {
    const { page, close } = await openFresh(browser, 'debug&hotseat&seed=3');
    await expect(page.locator(`[data-testid=${ID.game}], [data-testid=curtain]`).first()).toBeVisible();
    const sizes = tag === '@small' ? [[360, 560], [360, 640]] : [[412, 915]];
    for (const [w, h] of sizes) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(150);
      // the ghost, idle
      await hold(page, 'ghost');
      await expect(page.getByTestId(ID.game)).toHaveAttribute('data-role', 'ghost');
      await dismissRole(page);
      await checkAll(page);
      const fits = async (label: string): Promise<void> => {
        const r = await page.evaluate(() => { const g = document.querySelector('[data-testid=game-screen]')!; return [g.scrollHeight <= g.clientHeight + 1, document.documentElement.scrollHeight <= innerHeight + 1]; });
        expect(r, `${label} ${w}x${h}`).toEqual([true, true]);
        const bar = (await page.getByTestId('action-bar').boundingBox())!;
        expect(bar.y + bar.height, `${label} ${w}x${h} action bar`).toBeLessThanOrEqual(h + 0.5);
      };
      await fits('ghost idle');
      // composing with a preview
      await dbg(page, (api) => { const hnd = api.view()!.hand!; api.ui.compose({ motif: hnd.motifs[0], palette: hnd.palettes[0], manner: hnd.manners[0] }); });
      await expect(page.getByTestId('btn-send')).toBeEnabled();
      await checkAll(page);
      await fits('ghost composing');
      await page.getByTestId('btn-send').click();
      await expect(page.getByTestId('send-confirm')).toBeVisible();
      await page.waitForTimeout(300);
      await checkAll(page);
      await page.getByTestId('send-confirm-no').click();
      await dbg(page, (api) => api.ui.compose({}));
      // the memory zoom of the ghost
      await dbg(page, (api) => api.ui.zoom({ memory: 1 }));
      await expect(page.getByTestId('zoom')).toBeVisible();
      await checkAll(page);
      await dbg(page, (api) => api.ui.zoom(null));
      // four wrong rounds of dreams, then the fifth dream is sent and the medium guesses with five dreams
      for (let i = 0; i < 5; i++) {
        await hold(page, 'ghost');
        await dbg(page, (api) => api.auto());
        if (i < 4) { await wrongPickHot(page); await skipReveal(page); }
      }
      await hold(page, 'medium');
      await expect(page.getByTestId(ID.game)).toHaveAttribute('data-role', 'medium');
      await skipReveal(page);
      await closeZoom(page);
      await expect(page.getByTestId(ID.dream(5))).toBeVisible();
      await checkAll(page);
      await fits('medium guessing');
      await page.getByTestId(ID.memory(5)).click();
      await checkAll(page);
      await dbg(page, (api) => api.ui.zoom({ dream: 4 }));
      await expect(page.getByTestId('zoom')).toBeVisible();
      await page.waitForTimeout(250);
      await checkAll(page);
      await dbg(page, (api) => api.ui.zoom({ memory: 5 }));
      await page.waitForTimeout(250);
      await checkAll(page);
      await closeZoom(page);
      await page.getByTestId('btn-album').click();
      await expect(page.getByTestId('album-sheet')).toBeVisible();
      await page.waitForTimeout(300);
      await checkAll(page);
      await page.getByTestId('album-sheet-close').click();
      await page.getByTestId('btn-help').click();
      await expect(page.getByTestId('howto-sheet')).toBeVisible();
      await page.waitForTimeout(300);
      await checkAll(page);
      await page.getByTestId('howto-sheet-close').click();
      // the curtain: the ghost has sent, the phone is still in the ghost's hands
      if (w === sizes[sizes.length - 1][0] && h === sizes[sizes.length - 1][1]) break;
      await dbg(page, (api) => api.autoPlay());
      await toResult(page);
      await page.getByTestId(ID.again).click();
    }
    // the curtain
    await hold(page, 'ghost');
    await expect(page.getByTestId('curtain')).toBeVisible();
    await checkAll(page);
    await close();
  });

  test(`${tag} Result and the finale: both fit, both buttons stay on screen`, async ({ browser }) => {
    const { page, close } = await openFresh(browser, 'debug&solo=kind&botdelay=0&seed=5', 'Ярослава Мудра, велика');
    await expect(page.getByTestId(ID.game)).toBeVisible();
    await dbg(page, (api) => api.autoPlay());
    await expect.poll(async () => { await skipReveal(page); return page.getByTestId('finale').isVisible(); }, { timeout: 15_000, intervals: [100] }).toBe(true);
    for (const t of [800, 1500, 1500, 2500]) { await page.waitForTimeout(t); if (!(await page.getByTestId('finale').isVisible())) break; await checkAll(page); }
    await toResult(page);
    await checkAll(page);
    for (const y of [0, 400, 99999]) {
      await page.evaluate((top) => { document.querySelector('.result-scroll')!.scrollTop = top; }, y);
      await checkAll(page);
      for (const id of [ID.again, ID.toTitle]) {
        const box = (await page.getByTestId(id).boundingBox())!;
        expect(box.y + box.height, id).toBeLessThanOrEqual(await page.evaluate(() => innerHeight));
      }
    }
    await close();
  });
}

test('reduced motion: no running animation on the Title, the game or the result; the finale is not played', async ({ browser }) => {
  const { page, close } = await openFresh(browser, 'debug', 'Оля', { reducedMotion: 'reduce' });
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await page.waitForTimeout(400);
  expect(await running(page)).toEqual([]);
  await page.goto('/?debug&solo=kind&botdelay=0&seed=5');
  await page.waitForFunction(() => '__seance' in window && !!(window as unknown as { __seance: { view(): unknown } }).__seance.view());
  await dismissRole(page);
  await page.waitForTimeout(300);
  expect(await running(page)).toEqual([]);
  await dbg(page, (api) => api.autoPlay());
  await expect(page.getByTestId(ID.result)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('finale')).toHaveCount(0);
  await page.waitForTimeout(400);
  expect(await running(page)).toEqual([]);
  await close();
});

test('the finale of a night is skippable and the finale itself keeps to nine seconds', async ({ browser }) => {
  const { page, close } = await openFresh(browser, 'debug&solo=kind&botdelay=0&seed=5');
  await dbg(page, (api) => api.autoPlay());
  await expect.poll(async () => { await skipReveal(page); return page.getByTestId('finale').isVisible(); }, { timeout: 15_000, intervals: [100] }).toBe(true);
  const t0 = Date.now();
  await expect(page.getByTestId(ID.result)).toBeVisible({ timeout: 11_000 });
  expect(Date.now() - t0).toBeLessThan(10_500);
  await close();
});
