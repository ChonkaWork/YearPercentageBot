// Two phones, the whole evening: real taps for the first turns, then the bots' moves to the end, the reveal and a rematch.
import { expect, test, type Page } from '@playwright/test';
import { chooseIntent } from '../src/ai/bot';
import { priceOf } from '../src/engine/cost';
import { CONTENT } from '../src/engine/engine';
import { cardOf } from '../src/content/cards';
import { UK, fmt } from '../src/content/uk';
import type { GameView } from '../src/shared/types';
import { dbg, ID, myTurn, playBoth, rematch, seatTwo, skipReveal, tapCardAction, tapTake } from './helpers';

const viewOf = (p: Page): Promise<GameView> => dbg(p, (api) => api.view()!);
const turnPage = async (a: Page, b: Page): Promise<{ me: Page; other: Page }> => {
  await expect.poll(async () => (await myTurn(a)) || (await myTurn(b))).toBe(true);
  return (await myTurn(a)) ? { me: a, other: b } : { me: b, other: a };
};
/** A move is over when the other page has the turn. */
const settled = (other: Page): Promise<void> => expect.poll(() => myTurn(other)).toBe(true);

test('two phones: taps for take, pair, card sheet, reserve, blind draw, buy; then auto to the result, reveal, rematch', async ({ browser }) => {
  const s = await seatTwo(browser);
  const { a, b } = s;

  // both see the same table
  const [va, vb] = await Promise.all([viewOf(a), viewOf(b)]);
  expect(va.rows).toEqual(vb.rows);
  expect(va.bank).toEqual(vb.bank);
  expect(va.patrons).toEqual(vb.patrons);
  expect(va.patrons).toHaveLength(3);
  for (const p of va.patrons) await expect(a.getByTestId(`patron-${p}`)).toBeVisible();
  for (const [t, row] of va.rows.entries()) row.forEach(async (id) => { if (id) await expect(b.getByTestId(ID.slot(t + 1, row.indexOf(id)))).toBeVisible(); });

  // 1. a take of three: pick, see the button, confirm
  let t = await turnPage(a, b);
  await t.me.getByTestId(ID.bank('yellow')).click();
  await t.me.getByTestId(ID.bank('red')).click();
  await t.me.getByTestId(ID.bank('green')).click();
  await expect(t.me.getByTestId(ID.take)).toContainText('3');
  await t.me.getByTestId(ID.take).click();
  await settled(t.other);
  expect((await viewOf(t.me)).players[(await viewOf(t.me)).you].tokens).toMatchObject({ yellow: 1, red: 1, green: 1 });
  await expect(t.other.getByTestId('bar-changed')).toBeVisible();

  // 2. a pair of blue (the bank still has five)
  t = await turnPage(a, b);
  await tapTake(t.me, ['blue', 'blue']);
  await settled(t.other);
  expect((await viewOf(t.me)).bank.blue).toBe(3);

  // 3. a card sheet: the bill; then a reserve from the sheet (with wax)
  t = await turnPage(a, b);
  const v3 = await viewOf(t.me);
  const target = v3.rows[0].find((id) => id)!;
  await t.me.getByTestId(ID.card(target)).first().click();
  await expect(t.me.getByTestId('card-sheet')).toBeVisible();
  await expect(t.me.getByTestId('bill')).toContainText(UK.cardCost);
  await expect(t.me.getByTestId(ID.buy)).toBeDisabled();
  await t.me.getByTestId(ID.reserve).click();
  await expect(t.me.getByTestId('card-sheet')).toBeHidden();
  await settled(t.other);
  const after3 = await viewOf(t.me);
  expect(after3.players[after3.you].reserved.map((r) => r.card)).toEqual([target]);
  expect(after3.players[after3.you].tokens.wax).toBe(1);

  // 4. a blind draw from the stack sheet; the other phone sees only a card back
  t = await turnPage(a, b);
  await t.me.getByTestId(ID.deck(2)).click();
  await expect(t.me.getByTestId('deck-sheet')).toBeVisible();
  await t.me.getByTestId(ID.draw).click();
  await settled(t.other);
  const drawer = t.me;
  const watcher = t.other;
  const drawn = (await viewOf(drawer)).players[(await viewOf(drawer)).you].reserved[0].card!;
  await watcher.getByTestId('opp-strip').click();
  await expect(watcher.getByTestId('opp-sheet')).toBeVisible();
  await expect(watcher.getByTestId('opp-res-0')).toContainText(fmt(UK.oppHidden, { name: (await viewOf(drawer)).you === 0 ? 'Оля' : 'Андрій' }));
  expect(await watcher.getByTestId('opp-sheet').innerHTML()).not.toContain(drawn);
  await watcher.getByTestId('opp-sheet-close').click();
  await expect(watcher.getByTestId('opp-sheet')).toBeHidden();

  // 5. play on with the greedy bot's choices until somebody buys: the buys are done with taps, everything else through the API
  let bought = false;
  for (let i = 0; i < 80 && !bought; i++) {
    t = await turnPage(a, b);
    const v = await viewOf(t.me);
    const intent = chooseIntent(CONTENT, v, 'greedy');
    if (intent.t === 'buy') {
      const inBasket = v.players[v.you].reserved.some((r) => r.card === intent.card);
      if (inBasket) {
        await t.me.getByTestId('basket').click();
        await expect(t.me.getByTestId('basket-sheet')).toBeVisible();
        await t.me.getByTestId('basket-sheet').getByTestId(ID.card(intent.card)).first().click();
        await expect(t.me.getByTestId('card-sheet')).toBeVisible();
        await t.me.getByTestId(ID.buy).click();
      } else await tapCardAction(t.me, intent.card, 'buy');
      // the bill the sheet showed is the price the engine charged
      const price = priceOf(cardOf(intent.card), v.players[v.you].discounts, v.players[v.you].tokens);
      await expect.poll(async () => (await viewOf(t.me)).players[v.you].cards.includes(intent.card)).toBe(true);
      const w = await viewOf(t.me);
      const spent = Object.values(price.pay).reduce((x, y) => x + y, 0);
      expect(v.players[v.you].tokenCount - w.players[v.you].tokenCount).toBe(spent);
      bought = true;
    } else {
      await dbg(t.me, (api, i) => api.send(i), intent);
    }
    if (!bought) await settled(t.other);
  }
  expect(bought).toBe(true);

  // 6. the rest with auto(); same totals and winner on both phones
  await playBoth(a, b);
  await expect(a.getByTestId(ID.result)).toBeVisible();
  await expect(b.getByTestId(ID.result)).toBeVisible();
  const [ra, rb] = await Promise.all([a, b].map((p) => dbg(p, (api) => api.view()!.result)));
  expect(ra).toEqual(rb);
  // one phone skips the reveal, the other lets it play out
  await expect(a.getByTestId('reveal')).toBeVisible();
  await skipReveal(a);
  await expect(b.getByTestId(ID.again)).toBeVisible({ timeout: 20_000 });
  await expect(a.getByTestId('total-0')).toHaveText(String(ra!.scores[0].points));
  await expect(b.getByTestId('total-1')).toHaveText(String(ra!.scores[1].points));
  const names = ['Оля', 'Андрій'];
  const banner = await a.getByTestId('winner-banner').textContent();
  if (ra!.decidedBy === 'second') expect(banner).toBe(fmt(UK.revealTie, { name: names[ra!.winner!] }));
  else expect([UK.revealWinnerYou, fmt(UK.revealWinner, { name: names[ra!.winner!] })]).toContain(banner);

  // 7. «Ще один ярмарок» on both: game 1, the loser moves first
  await a.getByTestId(ID.again).click();
  await expect(a.getByTestId(ID.again)).toHaveText(UK.btnAgainWait);
  await expect(b.getByTestId('again-partner')).toBeVisible();
  await b.getByTestId(ID.again).click();
  await expect(a.getByTestId(ID.game)).toBeVisible();
  await expect(b.getByTestId(ID.game)).toBeVisible();
  const g1 = await viewOf(a);
  expect(g1.game).toBe(1);
  expect(g1.first).toBe(ra!.winner === 0 ? 1 : 0);
  await s.close();
});

test('a second game on the same phones: the rematch helper works and the game is playable again', async ({ browser }) => {
  const s = await seatTwo(browser);
  await playBoth(s.a, s.b);
  await rematch(s.a, s.b);
  await expect(s.a.getByTestId(ID.game)).toBeVisible();
  await expect(s.b.getByTestId(ID.game)).toBeVisible();
  await s.close();
});
