// Two phones through the real hub (room 1111): a whole game with real taps for the first moves, then a reconnect.
import { expect, test } from '@playwright/test';
import { dbg, ID, playBoth, seatTwo } from './helpers';

test('two phones: seat through the room list, same circle, play to the result, rematch', async ({ browser }) => {
  const { a, b, code, close } = await seatTwo(browser);
  expect(code).toBe('1111');
  const ca = await dbg(a, (api) => api.view()!.circle.join());
  const cb = await dbg(b, (api) => api.view()!.circle.join());
  expect(ca).toBe(cb);
  expect(await dbg(a, (api) => api.view()!.you)).not.toBe(await dbg(b, (api) => api.view()!.you));

  await playBoth(a, b, 2);
  await expect(a.getByTestId(ID.result)).toBeVisible();
  await expect(b.getByTestId(ID.result)).toBeVisible();
  await dbg(a, (api) => api.reveal.skip());
  await dbg(b, (api) => api.reveal.skip());
  await expect(a.getByTestId('final-table')).toBeVisible();
  const ta = await a.getByTestId('total-0').textContent();
  expect(await b.getByTestId('total-0').textContent()).toBe(ta);
  expect(await a.getByTestId('winner-banner').textContent()).toBeTruthy();

  await a.getByTestId(ID.again).click();
  await expect(a.getByTestId(ID.again)).toHaveText('Чекаємо на відповідь…');
  await expect(b.getByTestId('again-partner')).toBeVisible();
  await b.getByTestId(ID.again).click();
  await expect(a.getByTestId(ID.game)).toBeVisible();
  await expect(b.getByTestId(ID.game)).toBeVisible();
  expect(await dbg(a, (api) => api.view()!.game)).toBe(1);
  await close();
});

test('reconnect: a cut shows the banner and keeps the state; a reload keeps the seat; a placement survives', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser);
  // let whoever is to move make a move or two so that there is history
  for (let i = 0; i < 3; i++) for (const p of [a, b]) if (await dbg(p, (api) => api.view()!.yourTurn)) await dbg(p, (api) => api.auto('greedy'));
  const mover = (await dbg(a, (api) => api.view()!.yourTurn)) ? a : b;
  const other = mover === a ? b : a;
  const piece = await dbg(mover, (api) => api.view()!.offers.find((o) => o.affordable && o.fits)?.piece ?? null);
  if (piece) {
    await mover.getByTestId(ID.card(piece)).click();
    await expect(mover.getByTestId('ghost')).toHaveCount(1);
  }
  const before = await dbg(mover, (api) => JSON.stringify(api.view()));
  await dbg(mover, (api) => api.net.cut(2500));
  await expect(mover.getByTestId(ID.banner)).toBeVisible();
  await expect(mover.getByTestId(ID.banner)).toBeHidden({ timeout: 15_000 });
  expect(await dbg(mover, (api) => JSON.stringify(api.view()))).toBe(before);
  if (piece) await expect(mover.getByTestId('ghost')).toHaveCount(1);

  // reload: same seat, same game
  const seat = await dbg(other, (api) => api.view()!.you);
  await other.reload();
  await expect(other.getByTestId(ID.game)).toBeVisible();
  expect(await dbg(other, (api) => api.view()!.you)).toBe(seat);
  await close();
});
