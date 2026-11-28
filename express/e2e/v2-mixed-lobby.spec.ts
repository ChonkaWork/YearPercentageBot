import { expect, test } from '@playwright/test';
import { dbg, open, playByTaps, settleWillow } from './helpers';
import { createNightRoom, dbg2, joinFromList, open2 } from './helpers2';

test('mixed lobby: a pax room and a night room open at once, a third client sees both badges, each join lands on the right screen', async ({ browser }) => {
  test.setTimeout(150_000);
  const ctxs = await Promise.all([1, 2, 3, 4, 5].map(() => browser.newContext({ viewport: { width: 1280, height: 800 } })));
  const [pa, pb, na, nb, third] = await Promise.all(ctxs.map((c) => c.newPage()));
  try {
    await open(pa, 'debug', { name: 'Пакс-А' });
    await open(pb, 'debug', { name: 'Пакс-Б' });
    await open2(na, 'debug', { name: 'Ніч-А' });
    await open2(nb, 'debug', { name: 'Ніч-Б' });
    await open2(third, 'debug', { name: 'Третій' }, null);

    // a pax room (the v1 flow, ruleset switch on «Пасажири»)
    await pa.getByTestId('btn-together').click();
    await pa.getByTestId('rules-pax').click();
    await pa.getByTestId('btn-create').click();
    const paxCode = ((await pa.getByTestId('room-code').textContent()) ?? '').trim();
    const nightCode = await createNightRoom(na);
    expect(paxCode).not.toBe(nightCode);

    await third.getByTestId('btn-together').click();
    await expect(third.getByTestId(`room-rules-${paxCode}`)).toBeVisible();
    await expect(third.getByTestId(`room-rules-${nightCode}`)).toBeVisible();
    await expect(third.getByTestId(`room-rules-${paxCode}`)).toContainText('Пасажири');
    await expect(third.getByTestId(`room-rules-${nightCode}`)).toContainText('Нічний');

    // joining each lands on its own screen, whatever the joiner's switch says
    await pb.getByTestId('btn-together').click();
    await pb.getByTestId(`room-item-${paxCode}`).click();
    await expect(pa.getByTestId('game-screen')).toBeVisible();
    await expect(pb.getByTestId('game-screen')).toBeVisible();
    await joinFromList(nb, nightCode);
    await expect(na.getByTestId('game2-screen')).toBeVisible();
    await expect(nb.getByTestId('game2-screen')).toBeVisible();
    await expect(pa.getByTestId('game2-screen')).toHaveCount(0);

    // the pax game plays one round with the v1 helpers; the night game one round with the night helpers
    await settleWillow(pa, pb);
    await playByTaps(pa);
    await dbg(pb, (api) => api.playRound());
    await expect.poll(() => dbg(pa, (api) => api.state().game?.round), { timeout: 20_000 }).toBe(2);
    await Promise.all([dbg2(na, (api) => api.playRound()), dbg2(nb, (api) => api.playRound())]);
    await expect.poll(() => dbg2(na, (api) => api.state().game?.round), { timeout: 20_000 }).toBe(2);
  } finally { await Promise.all(ctxs.map((c) => c.close())); }
});
