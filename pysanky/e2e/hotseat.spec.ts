// One phone, two masters: the blind pysanka lies face down for everybody; the owner peeks by holding.
import { expect, test } from '@playwright/test';
import { chooseIntent } from '../src/ai/bot';
import { CONTENT } from '../src/engine/engine';
import { UK } from '../src/content/uk';
import { dbg, ID, openPhone, skipReveal } from './helpers';

test('hot seat: blind draw, a card back for both seats, hold to peek, a quick tap opens the face-down card', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля', 'debug&botdelay=0');
  await page.evaluate(() => { localStorage.removeItem('pysanky.peek'); });
  await page.getByTestId('btn-hotseat').click();
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await expect(page.getByTestId('hotseat-banner')).toBeVisible();
  expect(await dbg(page, (api) => api.state().mode)).toBe('hotseat');
  const owner = await dbg(page, (api) => api.view()!.you);
  const other = owner === 0 ? 1 : 0;

  // the mover draws blind from stack 1 with real taps
  await page.getByTestId(ID.deck(1)).click();
  await page.getByTestId(ID.draw).click();
  await expect(page.getByTestId('deck-sheet')).toBeHidden();
  // the toast does not name the card in hot seat
  await expect(page.getByTestId('toast').first()).toHaveText(UK.hotseatDrawn);
  const drawn = await dbg(page, (api, o) => { api.local.seat(o as 0 | 1); return api.view()!.players[o as 0 | 1].reserved[0].card!; }, owner);
  await dbg(page, (api, o) => api.local.seat(o === 0 ? 1 : 0), owner);

  // now the other master looks: the basket of the first one is a card back
  await expect(page.getByTestId('hotseat-banner')).toContainText(UK.hotseatNames[other]);
  await page.getByTestId('opp-strip').click();
  await expect(page.getByTestId('opp-res-0')).toBeVisible();
  expect(await page.getByTestId('opp-sheet').innerHTML()).not.toContain(drawn);
  await page.getByTestId('opp-sheet-close').click();

  // the other master takes dye; the first looks into their own basket: still a back
  await page.getByTestId(ID.bank('yellow')).click();
  await page.getByTestId(ID.bank('red')).click();
  await page.getByTestId(ID.take).click();
  await expect(page.getByTestId('hotseat-banner')).toContainText(UK.hotseatNames[owner]);
  await page.getByTestId('basket').click();
  await expect(page.getByTestId('basket-sheet')).toBeVisible();
  const slot = page.getByTestId('basket-hidden-0');
  await expect(slot).toBeVisible();
  await expect(slot.locator('.card.back')).toBeVisible();
  await expect(slot.getByTestId(`card-${drawn}`)).toHaveCount(0);
  // press and hold shows the face, and only while held
  await page.waitForTimeout(400); // the sheet slides up for 200 ms
  await slot.hover();
  await page.mouse.down();
  await expect(slot.getByTestId(`card-${drawn}`)).toBeVisible();
  await page.waitForTimeout(400); // a hold, not a tap
  await page.mouse.up();
  await expect(slot.getByTestId(`card-${drawn}`)).toHaveCount(0);
  await expect(slot.locator('.card.back')).toBeVisible();
  // a quick tap opens the sheet of the face-down card: its hold area and the buy button
  await slot.click();
  await expect(page.getByTestId('card-sheet')).toBeVisible();
  await expect(page.getByTestId('peek-area')).toBeVisible();
  await expect(page.getByTestId(ID.buy)).toBeVisible();
  await page.getByTestId('card-sheet-close').click();
  await close();
});

test('hot seat: btn-buy on a face-down pysanka paints it', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля', 'debug&hotseat');
  await expect(page.getByTestId(ID.game)).toBeVisible();
  // play with the bot's choices; the first turn of the first master draws blind; stop when that card is about to be bought
  let card: string | null = null;
  let blindOwner = -1;
  for (let i = 0; i < 300 && !card; i++) {
    const v = await dbg(page, (api) => api.view()!);
    if (v.phase === 'done') break;
    const me = v.players[v.you];
    const blind = me.reserved.filter((r) => r.blind);
    let intent = chooseIntent(CONTENT, v, 'greedy');
    if (blindOwner < 0 && me.reserved.length === 0 && v.pending === 0) { intent = { t: 'draw', tier: 1 }; blindOwner = v.you; }
    if (intent.t === 'buy') {
      const bid = intent.card;
      if (blind.some((r) => r.card === bid) && v.you === blindOwner) { card = bid; break; }
    }
    await dbg(page, (api, it) => api.send(it), intent);
  }
  expect(card, 'the blind pysanka became affordable').toBeTruthy();
  await page.getByTestId('basket').click();
  await expect(page.getByTestId('basket-sheet')).toBeVisible();
  await page.getByTestId('basket-hidden-0').click();
  await expect(page.getByTestId('card-sheet')).toBeVisible();
  await expect(page.getByTestId(ID.buy)).toBeEnabled();
  await page.getByTestId(ID.buy).click();
  await expect.poll(() => dbg(page, (api, c) => api.view()!.players[0].cards.concat(api.view()!.players[1].cards).includes(c as string), card)).toBe(true);
  await close();
});

test('hot seat: a whole game ends in the reveal and one tap restarts', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля', 'debug&hotseat');
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await dbg(page, (api) => api.autoPlay());
  await expect(page.getByTestId(ID.result)).toBeVisible();
  await skipReveal(page);
  // nobody is «you» in hot seat: the winner is named
  await expect(page.getByTestId('winner-banner')).not.toHaveText(UK.revealWinnerYou);
  await page.getByTestId(ID.again).click();
  await expect(page.getByTestId(ID.game)).toBeVisible();
  expect(await dbg(page, (api) => api.view()!.game)).toBe(1);
  await close();
});
