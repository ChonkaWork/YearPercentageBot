// The recruit tap table (docs/PLAN.md 3.3) by taps only, on a phone, against the engine through the recruit-full fixture (20 coins).
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { view } from './solo-helpers';

const coins = (p: Page): Promise<number> => view(p, (v) => v.me.coins);
const boardIds = (p: Page): Promise<string[]> => view(p, (v) => v.me.board.map((u) => u.id));

test('recruit by taps @small', async ({ page }) => {
  await page.goto('/?debug&fixture=recruit-full&coins=20');
  await expect(page.getByTestId('game-screen')).toBeVisible();

  // sell: inspect the last employee, «Звільнити», confirm
  const c0 = await coins(page);
  await page.getByTestId('board-6').tap();
  await expect(page.getByTestId('inspect-sheet')).toBeVisible();
  await page.getByTestId('btn-sell').tap();
  await expect(page.getByTestId('confirm')).toBeVisible();
  await page.getByTestId('confirm-yes').tap();
  await expect.poll(() => boardIds(page).then((b) => b.length)).toBe(6);
  expect(await coins(page)).toBe(c0 + 1);

  // hire from the inspect sheet
  const c1 = await coins(page);
  await page.getByTestId('market-4').tap();
  await expect(page.getByTestId('inspect-sheet')).toBeVisible();
  await page.getByTestId('btn-buy').tap();
  await expect.poll(() => boardIds(page).then((b) => b.length)).toBe(7);
  expect(await coins(page)).toBe(c1 - 3);
  expect((await boardIds(page))[6]).toBe('mose');

  // move with the sheet buttons
  await page.getByTestId('board-6').tap();
  await page.getByTestId('btn-move-left').tap();
  await expect.poll(() => boardIds(page).then((b) => b[5])).toBe('mose');
  await page.getByTestId('inspect-sheet-close').tap();

  // buy a deck card: it goes on top of the deck
  const c2 = await coins(page);
  await page.getByTestId('card-1').tap();
  await expect(page.getByTestId('inspect-sheet')).toBeVisible();
  await page.getByTestId('btn-buy-card').tap();
  await expect.poll(() => coins(page)).toBe(c2 - 3);
  expect(await view(page, (v) => v.me.deck.includes('party'))).toBe(true);

  // play a trick on an employee
  const atk = await view(page, (v) => v.me.board[2].atk);
  await page.getByTestId('hand-0').tap();
  await expect(page.getByTestId('target-banner')).toBeVisible();
  await page.getByTestId('board-2').tap();
  await expect.poll(() => view(page, (v) => v.me.board[2].atk)).toBe(atk + 4);
  await expect(page.getByTestId('target-banner')).toBeHidden();

  // a trick can be cancelled
  await page.getByTestId('hand-0').tap();
  await page.getByTestId('btn-hand-cancel').tap();
  await expect(page.getByTestId('target-banner')).toBeHidden();

  // shred the spam
  const spam = await view(page, (v) => v.me.played.indexOf('spam'));
  const c3 = await coins(page);
  await page.getByTestId('btn-shred').tap();
  await expect(page.getByTestId('shred-sheet')).toBeVisible();
  await page.getByTestId(`shred-played-${spam}`).tap();
  await expect.poll(() => view(page, (v) => v.me.shredded)).toBe(true);
  expect(await coins(page)).toBe(c3 - 1);

  // refresh and freeze
  const c4 = await coins(page);
  await page.getByTestId('btn-refresh').tap();
  await expect.poll(() => coins(page)).toBe(c4 - 1);
  await page.getByTestId('btn-freeze').tap();
  await expect.poll(() => view(page, (v) => v.me.frozen)).toBe(true);
  await expect(page.getByTestId('market')).toHaveClass(/frozen/);
  await page.getByTestId('btn-freeze').tap();
  await expect.poll(() => view(page, (v) => v.me.frozen)).toBe(false);

  // floor up
  await page.getByTestId('btn-up').tap();
  await expect.poll(() => view(page, (v) => v.me.floor)).toBe(5);

  // the deck and the opponent sheets open and close
  await page.getByTestId('btn-deck').tap();
  await expect(page.getByTestId('deck-sheet')).toBeVisible();
  await page.getByTestId('deck-sheet-close').tap();
  await page.getByTestId('opp-chip').tap();
  await expect(page.getByTestId('opp-sheet')).toBeVisible();
  await page.getByTestId('opp-sheet-close').tap();

  // ready with a trick still in the hand asks first, with coins left asks too
  await page.getByTestId('btn-ready').tap();
  await expect(page.getByTestId('confirm-ready')).toBeVisible();
  await page.getByTestId('confirm-ready-no').tap();
  await expect(page.getByTestId('confirm-ready')).toBeHidden();
  await page.getByTestId('btn-ready').tap();
  await page.getByTestId('confirm-ready-yes').tap();
  await expect.poll(() => view(page, (v) => v.me.ready)).toBe(true);
  await expect(page.getByTestId('ready-wait')).toBeVisible();
  await page.getByTestId('btn-ready').tap();
  await expect.poll(() => view(page, (v) => v.me.ready)).toBe(false);
});

test('drag reorders the board @small', async ({ page }) => {
  await page.goto('/?debug&fixture=recruit-full');
  await expect(page.getByTestId('game-screen')).toBeVisible();
  const before = await boardIds(page);
  const a = (await page.getByTestId('board-0').boundingBox())!;
  const t = (await page.getByTestId('board-3').boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(250);
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => boardIds(page)).toEqual([...before.slice(1, 4), before[0], ...before.slice(4)]);
  // a plain tap still opens the sheet
  await page.getByTestId('board-0').tap();
  await expect(page.getByTestId('inspect-sheet')).toBeVisible();
});

test('a market employee dragged onto the board is hired in place @small', async ({ page }) => {
  await page.goto('/?debug&fixture=recruit-full&coins=20');
  await expect(page.getByTestId('game-screen')).toBeVisible();
  // make room: sell the last one through the debug API of the fixture session
  await page.getByTestId('board-6').tap();
  await page.getByTestId('btn-sell').tap();
  await page.getByTestId('confirm-yes').tap();
  await expect.poll(() => boardIds(page).then((b) => b.length)).toBe(6);
  const m = (await page.getByTestId('market-4').boundingBox())!;
  const t = (await page.getByTestId('board-1').boundingBox())!;
  await page.mouse.move(m.x + m.width / 2, m.y + m.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(250);
  await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => boardIds(page).then((b) => b.length)).toBe(7);
  await expect.poll(() => boardIds(page).then((b) => b[1])).toBe('mose');
});
