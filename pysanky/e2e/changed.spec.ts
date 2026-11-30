// «What changed» after the other master's turn: the ring on the refilled slot and the sentence in the action bar, until the first tap.
import { expect, test, type Page } from '@playwright/test';
import { chooseIntent } from '../src/ai/bot';
import { CONTENT } from '../src/engine/engine';
import { dbg, ID, myTurn, seatTwo } from './helpers';

test('after the other phone paints from the row: a ring on the refilled slot, the sentence, gone on the first tap', async ({ browser }) => {
  const s = await seatTwo(browser);
  const pages = [s.a, s.b];
  let watcher: Page | null = null;
  for (let i = 0; i < 120 && !watcher; i++) {
    const mover = (await myTurn(s.a)) ? s.a : (await myTurn(s.b)) ? s.b : null;
    if (!mover) { await s.a.waitForTimeout(50); continue; }
    const v = await dbg(mover, (api) => api.view()!);
    const intent = chooseIntent(CONTENT, v, 'greedy');
    const fromRow = intent.t === 'buy' && v.rows.some((r) => r.includes(intent.card));
    await dbg(mover, (api, it) => api.send(it), intent);
    if (fromRow) watcher = pages.find((p) => p !== mover)!;
    else await expect.poll(() => myTurn(pages.find((p) => p !== mover)!)).toBe(true);
  }
  expect(watcher, 'somebody painted from the row').toBeTruthy();
  const w = watcher!;
  await expect.poll(() => myTurn(w)).toBe(true);
  await expect(w.getByTestId('bar-changed')).toBeVisible();
  await expect(w.locator('.slot.changed').first()).toBeVisible();
  await w.getByTestId(ID.bank('green')).click();
  await expect(w.locator('.slot.changed')).toHaveCount(0);
  await expect(w.getByTestId('bar-changed')).toHaveCount(0);
  await s.close();
});
