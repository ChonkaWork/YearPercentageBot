// The free stove from the Title toggle: at the end of a round the chooser shows «+n» on the legal cells; a tap and the confirm set the tile;
// a cell that is not legal gives whyBadCell.
import { expect, test } from '@playwright/test';
import { autoUntil, dbg, ID, startLocalFromTitle } from './helpers';
import { UK } from '../src/content/uk';

test('free stove: the chooser, a legal cell, a refused cell', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await startLocalFromTitle(page, 'greedy', { free: true, query: 'debug&botdelay=0&seed=11' });
  expect(await dbg(page, (api) => api.view()!.free)).toBe(true);
  // play until a shelf of mine waits for a column (a shelf with one legal column is set without asking)
  await autoUntil(page, "(v) => v.phase === 'wall' && v.toPlace[v.you] !== null");
  const req = (await dbg(page, (api) => api.view()!.toPlace[api.view()!.you]))!;
  const chooser = page.getByTestId('place-chooser');
  await expect(chooser).toBeVisible({ timeout: 20_000 });
  await expect(chooser).toContainText('+');
  await expect(chooser.getByTestId(ID.confirm)).toHaveCount(0);
  // a cell that is not legal
  const row = req.row;
  const bad = [0, 1, 2, 3, 4].find((c) => !req.cols.includes(c))!;
  if (bad !== undefined) {
    await chooser.getByTestId(ID.cell(row, bad)).tap();
    await expect(page.getByTestId('toast')).toContainText(UK.whyBadCell);
  }
  // a legal cell, changed once, then confirmed
  await chooser.getByTestId(ID.cell(row, req.cols[0])).tap();
  await expect(chooser.getByTestId(ID.confirm)).toBeVisible();
  await chooser.getByTestId(ID.cell(row, req.cols[req.cols.length - 1])).tap();
  await chooser.getByTestId(ID.confirm).tap();
  const col = req.cols[req.cols.length - 1];
  await expect.poll(() => dbg(page, (api, a) => { const v = api.view()!; return v.players[v.you].wall[a.row][a.col]; }, { row, col }), { timeout: 10_000 }).toBe(req.color);
  await ctx.close();
});
