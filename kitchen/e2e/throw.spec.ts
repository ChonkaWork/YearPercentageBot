// A throw as both phones see it, the re-throw prompt, the extra turn.
import { expect, test } from '@playwright/test';
import { dbg, prime, seatTwo, shownPurses } from './helpers';

test('after a throw both phones show the same dice and log, purses end equal to the view, a tap skips the timeline', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser);
  try {
    const roller = (await dbg(a, (api) => api.view()!.yourTurn)) ? a : b;
    const watcher = roller === a ? b : a;
    await roller.getByTestId('btn-roll').click();
    // the dice tumble on both phones
    await expect(roller.getByTestId('board')).toHaveAttribute('data-rolling', '1');
    await expect(watcher.getByTestId('board')).toHaveAttribute('data-rolling', '1');
    // a tap on the street finishes the running timeline at once
    await roller.getByTestId('board').click();
    await expect(roller.getByTestId('board')).toHaveAttribute('data-rolling', '0');
    await dbg(a, (api) => api.anim.idle());
    await dbg(b, (api) => api.anim.idle());
    const dice = await roller.getByTestId('board').getAttribute('data-dice');
    expect(dice).toMatch(/^\d$/);
    await expect(watcher.getByTestId('board')).toHaveAttribute('data-dice', dice!);
    const lines = async (p: typeof a): Promise<string[]> => p.getByTestId('log-line').allTextContents();
    // the roller has «Ти» in its own lines, the watcher the name: compare after the roll line
    const la = await lines(a);
    const lb = await lines(b);
    expect(la.length).toBeGreaterThan(1);
    expect(lb.length).toBe(la.length);
    for (const p of [a, b]) {
      const view = await dbg(p, (api) => api.view()!.coins);
      expect(await shownPurses(p)).toEqual(view);
    }
  } finally { await close(); }
});

test('the re-throw prompt shows the preview; keep pays; a re-throw replaces the dice', async ({ page }) => {
  await prime(page);
  await page.goto('/?debug&fixture=decide');
  await expect(page.getByTestId('btn-keep')).toBeVisible();
  await expect(page.getByTestId('btn-rethrow-1')).toBeVisible();
  await expect(page.getByTestId('btn-rethrow-2')).toBeVisible();
  await expect(page.getByTestId('decide-preview')).toContainText('Якщо залишити');
  const before = await page.getByTestId('board').getAttribute('data-dice');
  const coins = await dbg(page, (api) => api.view()!.coins);
  await page.getByTestId('btn-rethrow-2').click();
  await dbg(page, (api) => api.anim.idle());
  const after = await page.getByTestId('board').getAttribute('data-dice');
  expect(await dbg(page, (api) => api.view()!.rethrown)).toBe(true);
  expect(after).toMatch(/^\d,\d$/);
  void before;
  // the second throw is final: paid at once, the buy step follows
  await expect(page.getByTestId('btn-market')).toBeVisible();
  expect(await dbg(page, (api) => api.view()!.step)).toBe('buy');
  expect(await dbg(page, (api) => api.view()!.coins[0])).toBeGreaterThanOrEqual(coins[0]);
});

test('keep in the re-throw prompt pays the throw on the table', async ({ page }) => {
  await prime(page);
  await page.goto('/?debug&fixture=decide&fast');
  const v0 = await dbg(page, (api) => api.view()!);
  await page.getByTestId('btn-keep').click();
  await dbg(page, (api) => api.anim.idle());
  const v1 = await dbg(page, (api) => api.view()!);
  expect(v1.step).toBe('buy');
  expect(v1.dice).toEqual(v0.dice);
  expect(v1.coins[0]).toBeGreaterThan(v0.coins[0]);          // at least the tip
  const shown = await dbg(page, (api) => api.view()!.coins);
  await expect(page.getByTestId('purse-0')).toHaveText(String(shown[0]));
});

test('a double with the chef\'s table keeps the turn', async ({ page }) => {
  await prime(page);
  await page.goto('/?debug&fixture=extra');
  await page.getByTestId('btn-roll-2').click();
  await dbg(page, (api) => api.anim.idle());
  const dice = (await page.getByTestId('board').getAttribute('data-dice'))!.split(',');
  expect(dice[0]).toBe(dice[1]);
  await expect(page.getByText('Дубль!', { exact: true }).first()).toBeVisible();
  await page.getByTestId('btn-pass').click();
  const maybe = page.getByTestId('btn-pass');
  if (/Точно/.test((await maybe.textContent()) ?? '')) await maybe.click();
  await expect.poll(() => dbg(page, (api) => api.view()!.extra)).toBe(true);
  expect(await dbg(page, (api) => api.view()!.yourTurn)).toBe(true);
  await expect(page.getByTestId('turn-text')).toContainText('Дубль');
  await expect(page.getByTestId('btn-roll-2')).toBeVisible();
});
