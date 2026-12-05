// The charm draft: the second player picks first, a card opens on a tap, a taken card is marked, the waiting player can read but not take.
import { expect, test } from '@playwright/test';
import { dbg, ID, seatTwo } from './helpers';

test('the charm draft: order, open cards, taken marks, no button while waiting', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser, { charms: true, query: 'debug&flat' });
  try {
    const [first, second] = (await dbg(a, (api) => api.view()!.yourTurn)) ? [a, b] : [b, a];
    const offer = await dbg(first, (api) => api.view()!.offer);
    expect(offer).toHaveLength(3);
    await expect(first.getByTestId('pick-sub')).toHaveText('Обери собі чари');
    await expect(second.getByTestId('pick-sub')).toContainText('обирає чари');
    for (const id of offer) await expect(first.getByTestId(`card-${id}`)).toBeVisible();
    // nothing is taken until a tap on «Беру»; a card opens on a tap and shows the rule
    await expect(first.getByTestId(ID.pick1(offer[0]))).toHaveCount(0);
    await first.getByTestId(`card-${offer[0]}`).locator('button').first().click();
    await expect(first.getByTestId(`card-${offer[0]}`)).toContainText('Раз за гру');
    // the waiting player can read a card but has no button
    await second.getByTestId(`card-${offer[1]}`).locator('button').first().click();
    await expect(second.getByTestId(`card-${offer[1]}`)).toContainText('Раз за гру');
    await expect(second.getByTestId(ID.pick1(offer[1]))).toHaveCount(0);
    await first.getByTestId(ID.pick1(offer[0])).click();
    // the second player now sees the taken one marked and picks from the rest
    await expect(second.getByTestId(`card-${offer[0]}`)).toHaveClass(/taken/);
    await expect(second.getByTestId(`card-${offer[0]}`)).toContainText('бере');
    await expect(second.getByTestId('pick-sub')).toHaveText('Обери собі чари');
    await second.getByTestId(`card-${offer[2]}`).locator('button').first().click();
    await second.getByTestId(ID.pick1(offer[2])).click();
    await expect(a.getByTestId(ID.game)).toBeVisible();
    await expect(b.getByTestId(ID.game)).toBeVisible();
    const powers = await dbg(a, (api) => api.view()!.powers);
    expect(new Set(powers).size).toBe(2);
  } finally { await close(); }
});
