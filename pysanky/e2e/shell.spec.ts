// Title, Lobby and the how-to sheet: the screens around the table.
import { expect, test } from '@playwright/test';
import { UK } from '../src/content/uk';
import { dbg, ID, openPhone } from './helpers';

test('Title: first visit opens the how-to by itself, once; everything the plan lists is there', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto('/?debug');
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await expect(page.getByTestId('howto-sheet')).toBeVisible();
  // eight cards, each with a picture made of real pieces
  await expect(page.locator('[data-testid=howto-sheet] .how-card')).toHaveCount(UK.how.length);
  await expect(page.locator('[data-testid=howto-sheet] .how-pic svg').first()).toBeVisible();
  await page.getByTestId('howto-sheet-close').click();
  await expect(page.getByTestId('howto-sheet')).toBeHidden();
  for (const id of ['name-input', ID.create, ID.codeInput, ID.join, 'btn-bot-greedy', 'btn-bot-strong', 'btn-hotseat', 'btn-howto']) {
    await expect(page.getByTestId(id)).toBeVisible();
  }
  expect(await page.getByTestId('name-input').inputValue()).toBe(UK.defaultName);
  await expect(page.getByTestId('btn-resume')).toHaveCount(0);
  // the how-to button opens it again; the first-run flag keeps it from popping up on a reload
  await page.getByTestId('btn-howto').click();
  await expect(page.getByTestId('howto-sheet')).toBeVisible();
  await page.getByTestId('howto-sheet-close').click();
  await page.reload();
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await expect(page.getByTestId('howto-sheet')).toBeHidden();
  await ctx.close();
});

test('Lobby: the code in big digits, both seats, and joining by typing the code', async ({ browser }) => {
  const a = await openPhone(browser, 'Оля');
  const b = await openPhone(browser, 'Андрій');
  await expect(a.page.getByTestId(ID.create)).toBeEnabled();
  await a.page.getByTestId(ID.create).click();
  await expect(a.page.getByTestId(ID.lobby)).toBeVisible();
  const code = ((await a.page.getByTestId(ID.roomCode).textContent()) ?? '').trim();
  expect(code).toMatch(/^[A-Z0-9]{4}$/);
  await expect(a.page.getByTestId('seat-0')).toContainText('Оля');
  await expect(a.page.getByTestId('seat-0')).toContainText(UK.seatYou);
  await expect(a.page.getByTestId('seat-1')).toContainText(UK.seatEmpty);
  await expect(a.page.getByText(UK.lobbyWaiting)).toBeVisible();
  // the open room shows up on the other phone, with the host's name
  await expect(b.page.getByTestId(ID.room(code))).toContainText('Оля');
  await b.page.getByTestId(ID.codeInput).fill(code.toLowerCase());
  await b.page.getByTestId(ID.join).click();
  await expect(a.page.getByTestId(ID.game)).toBeVisible();
  await expect(b.page.getByTestId(ID.game)).toBeVisible();
  expect(await dbg(b.page, (api) => api.state().names)).toEqual(['Оля', 'Андрій']);
  await a.close();
  await b.close();
});

test('Lobby: leaving asks first; «Ні» stays, «Так» goes back to the Title', async ({ browser }) => {
  const a = await openPhone(browser, 'Оля');
  await expect(a.page.getByTestId(ID.create)).toBeEnabled();
  await a.page.getByTestId(ID.create).click();
  await expect(a.page.getByTestId(ID.lobby)).toBeVisible();
  await a.page.getByTestId('btn-leave').click();
  await expect(a.page.getByTestId('leave-sheet')).toBeVisible();
  await a.page.getByTestId('leave-sheet-no').click();
  await expect(a.page.getByTestId(ID.lobby)).toBeVisible();
  await a.page.getByTestId('btn-leave').click();
  await a.page.getByTestId('leave-sheet-yes').click();
  await expect(a.page.getByTestId(ID.title)).toBeVisible();
  await a.close();
});

test('Title: a wrong code says so, in words', async ({ browser }) => {
  const a = await openPhone(browser, 'Оля');
  await expect(a.page.getByTestId(ID.join)).toBeDisabled();
  await a.page.getByTestId(ID.codeInput).fill('ZZZZ');
  await expect(a.page.getByTestId(ID.join)).toBeEnabled();
  await a.page.getByTestId(ID.join).click();
  await expect(a.page.getByTestId('title-error')).toHaveText(UK.errors.no_room);
  await a.close();
});

test('Title: ?room= prefills the code; the name is kept for next time', async ({ browser }) => {
  const a = await openPhone(browser, 'Оля', 'debug&room=ab12');
  await expect(a.page.getByTestId(ID.codeInput)).toHaveValue('AB12');
  await a.page.getByTestId('name-input').fill('Ярослава Мудра, велика княгиня');
  await expect(a.page.getByTestId('name-input')).toHaveValue('Ярослава Мудра, ');
  await a.page.getByTestId('name-input').fill('Марко');
  await a.page.getByTestId(ID.codeInput).click();
  expect(await a.page.evaluate(() => localStorage.getItem('pysanky.name'))).toBe('Марко');
  await a.close();
});
