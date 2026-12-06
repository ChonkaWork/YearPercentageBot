// Title, Lobby, how-to and the gallery «Сонник».
import { expect, test } from '@playwright/test';
import { MANNER_IDS, MOTIF_IDS, PALETTE_IDS } from '../src/content/features';
import { UK } from '../src/content/uk';
import { dbg, ID, openPhone } from './helpers';

test('Title: the first visit opens the how-to by itself, once; every control the plan lists is there', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto('/?debug');
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await expect(page.getByTestId('howto-sheet')).toBeVisible();
  await expect(page.locator('[data-testid=howto-sheet] .how-block')).toHaveCount(UK.how.length);
  await expect(page.locator('[data-testid=howto-sheet] .how-pic svg').first()).toBeVisible();
  await page.getByTestId('howto-sheet-close').click();
  await expect(page.getByTestId('howto-sheet')).toBeHidden();
  for (const id of ['name-input', ID.create, ID.codeInput, ID.join, 'btn-solo-kind', 'btn-solo-sly', 'btn-hotseat', 'btn-howto', 'btn-gallery']) await expect(page.getByTestId(id)).toBeVisible();
  expect(await page.getByTestId('name-input').inputValue()).toBe(UK.defaultName);
  await expect(page.getByTestId('btn-resume')).toHaveCount(0);
  await page.getByTestId('btn-howto').click();
  await expect(page.getByTestId('howto-sheet')).toBeVisible();
  await page.getByTestId('howto-sheet-close').click();
  await page.waitForTimeout(300); // the sheet's history entry is popped
  await page.reload();
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await expect(page.getByTestId('howto-sheet')).toBeHidden();
  await ctx.close();
});

test('Lobby: the code in big digits, both seats, joining by typing the code', async ({ browser }) => {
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
  await expect(b.page.getByTestId(ID.room(code))).toContainText('Оля');
  await b.page.getByTestId(ID.codeInput).fill(code.toLowerCase());
  await b.page.getByTestId(ID.join).click();
  await expect(a.page.getByTestId(ID.game)).toBeVisible();
  await expect(b.page.getByTestId(ID.game)).toBeVisible();
  expect(await dbg(b.page, (api) => api.state().names)).toEqual(['Оля', 'Андрій']);
  await a.close(); await b.close();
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

test('Title: a wrong code says so in words; ?room= prefills the code; the name is kept', async ({ browser }) => {
  const a = await openPhone(browser, 'Оля', 'debug&room=ab12');
  await expect(a.page.getByTestId(ID.codeInput)).toHaveValue('AB12');
  await a.page.getByTestId(ID.codeInput).fill('ZZZZ');
  await a.page.getByTestId(ID.join).click();
  await expect(a.page.getByTestId('title-error')).toHaveText(UK.errors.no_room);
  await a.page.getByTestId('name-input').fill('Ярослава Мудра, велика княгиня');
  await expect(a.page.getByTestId('name-input')).toHaveValue('Ярослава Мудра, ');
  await a.page.getByTestId('name-input').fill('Марко');
  await a.page.getByTestId(ID.codeInput).click();
  expect(await a.page.evaluate(() => localStorage.getItem('seance.name'))).toBe('Марко');
  await a.close();
});

test('the how-to opens from the game (btn-help) and shows the live example', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля', 'debug&hotseat&seed=3');
  await expect(page.locator(`[data-testid=${ID.game}], [data-testid=curtain]`).first()).toBeVisible();
  if (await page.getByTestId('curtain').isVisible()) await page.getByTestId('btn-curtain').click();
  await page.getByTestId('btn-help').click();
  await expect(page.getByTestId('howto-sheet')).toBeVisible();
  await expect(page.locator('[data-testid=howto-sheet] .how-block')).toHaveCount(UK.how.length);
  await page.getByTestId('howto-sheet-close').click();
  await expect(page.getByTestId('howto-sheet')).toBeHidden();
  await close();
});

test('gallery «Сонник»: every fragment with its name, a random dream that changes, no game state', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля', 'gallery');
  await expect(page.getByTestId('gallery-screen')).toBeVisible();
  await expect(page.getByText(UK.galleryTitle, { exact: true })).toBeVisible();
  await expect(page.locator('[data-testid=gallery-motifs] .frag')).toHaveCount(MOTIF_IDS.length);
  await expect(page.locator('[data-testid=gallery-palettes] .frag')).toHaveCount(PALETTE_IDS.length);
  await expect(page.locator('[data-testid=gallery-manners] .frag')).toHaveCount(MANNER_IDS.length);
  const seen = new Set<string>();
  for (let i = 0; i < 4; i++) {
    seen.add((await page.getByTestId('gallery-dream').getAttribute('data-id'))!);
    await page.getByTestId('btn-gallery-random').click();
  }
  expect(seen.size).toBe(4);
  await expect(page.getByTestId('gallery-caption')).toContainText(' · ');
  // from the Title and back
  await page.goto('/?debug');
  await page.getByTestId('btn-gallery').click();
  await expect(page.getByTestId('gallery-screen')).toBeVisible();
  expect(page.url()).toContain('gallery');
  await page.getByTestId('btn-gallery-back').click();
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await close();
});
