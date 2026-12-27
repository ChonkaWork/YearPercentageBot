// First-game hints: each at its moment, once, silenced by «Не показувати підказки», brought back by the Title switch.
import { expect, test } from '@playwright/test';
import { dbg, ID, startLocalFromTitle } from './helpers';
import { UK } from '../src/content/uk';

test('hints show once each, tipsOff silences the rest, the Title switch brings them back', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await startLocalFromTitle(page, 'greedy', { query: 'debug&botdelay=0&seed=5' });
  await dbg(page, (api) => api.ui.hints(true));
  const mine = async (): Promise<{ from: number; color: string }> => {
    const v = (await dbg(page, (api) => api.view()))!;
    const from = v.trays.findIndex((t) => t.length > 0);
    return { from, color: v.trays[from][0] };
  };

  // firstPick on the first turn
  await expect(page.getByTestId('tip-firstPick')).toBeVisible();
  await expect(page.getByTestId('tip-firstPick')).toContainText(UK.tips.firstPick.p);
  const g = await mine();
  await page.getByTestId(ID.trayGroup(g.from, g.color)).tap();       // a tap anywhere dismisses it and the pick goes on
  await expect(page.getByTestId('tip-firstPick')).toHaveCount(0);
  // chooseShelf after selecting
  await expect(page.getByTestId('tip-chooseShelf')).toBeVisible();
  await page.getByTestId('btn-tip-ok').tap();
  await expect(page.getByTestId('tip-chooseShelf')).toHaveCount(0);
  await page.getByTestId(ID.undo).tap();
  await page.getByTestId(ID.trayGroup(g.from, g.color)).tap();
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('tip-chooseShelf')).toHaveCount(0);   // never returns
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('kahli.hints')))!).seen).toEqual(expect.arrayContaining(['firstPick', 'chooseShelf']));

  // overflow: straight to the shards, then «Не показувати підказки»
  await page.getByTestId('floor').tap();
  await expect(page.getByTestId('tip-overflow')).toBeVisible();
  await page.getByTestId('btn-tips-off').tap();
  await expect(page.getByTestId('tip-overflow')).toHaveCount(0);
  await expect(page.getByTestId('toast')).toContainText(UK.tipsOffDone);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('kahli.hints')))!).off).toBe(true);
  await page.getByTestId(ID.confirm).tap();
  await page.waitForTimeout(1500);
  await expect(page.locator('[data-testid^="tip-"]')).toHaveCount(0);

  // the Title switch brings them back: leave, flip it, resume, select again
  await page.reload();
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await page.getByTestId('hints-toggle').tap();
  await expect(page.getByTestId('hints-toggle')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('btn-resume').tap();
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await dbg(page, (api) => api.ui.hints(true));
  await expect.poll(() => dbg(page, (api) => api.view()?.yourTurn)).toBe(true);
  const g2 = await mine();
  await page.getByTestId(ID.trayGroup(g2.from, g2.color)).tap();
  await expect(page.getByTestId('tip-chooseShelf')).toBeVisible();
  await context.close();
});

test('no hints under ?debug unless switched on', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await startLocalFromTitle(page, 'greedy');
  await page.waitForTimeout(1500);
  await expect(page.locator('[data-testid^="tip-"]')).toHaveCount(0);
  await context.close();
});
