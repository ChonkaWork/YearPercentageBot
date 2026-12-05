// Two phones against the real hub: room 1111, real taps for the first turns, the rest by auto(), the result, a rematch.
import { expect, test } from '@playwright/test';
import { dbg, ID, openPhone, phase, playBoth, purses, shownPurses } from './helpers';

test('two phones: create, join through the list, equal tables, first turns by taps, to the result, rematch', async ({ browser }) => {
  const pa = await openPhone(browser, 'Оля');
  const pb = await openPhone(browser, 'Андрій');
  const a = pa.page;
  const b = pb.page;
  try {
    await expect(a.getByTestId(ID.create)).toBeEnabled();
    await a.getByTestId(ID.create).click();
    await expect(a.getByTestId(ID.lobby)).toBeVisible();
    // the first free room has the home code
    await expect(a.getByTestId(ID.roomCode)).toHaveText('1111');
    await b.getByTestId(ID.room('1111')).click();
    await expect(a.getByTestId(ID.game)).toBeVisible();
    await expect(b.getByTestId(ID.game)).toBeVisible();

    // both see the same purses and rails (mirrored: my rail is their rail)
    const [va, vb] = await Promise.all([dbg(a, (api) => api.view()!), dbg(b, (api) => api.view()!)]);
    expect(va.you).not.toBe(vb.you);
    expect(va.coins).toEqual(vb.coins);
    expect(va.first).toBe(vb.first);
    expect(JSON.stringify(va)).not.toContain('seed');
    expect(await shownPurses(a)).toEqual(va.coins);
    expect(await shownPurses(b)).toEqual(vb.coins);
    expect(await a.getByTestId(`rail-${va.you}`).innerHTML()).toBe(await b.getByTestId(`rail-${va.you}`).innerHTML());
    expect(await a.getByTestId(`rail-${vb.you}`).innerHTML()).toBe(await b.getByTestId(`rail-${vb.you}`).innerHTML());

    // two turns each by real taps (the last one a pass), the rest with auto()
    await playBoth(a, b, 2);
    await expect(a.getByTestId(ID.result)).toBeVisible();
    await expect(b.getByTestId(ID.result)).toBeVisible();
    const [ra, rb] = await Promise.all([dbg(a, (api) => api.view()!.result!), dbg(b, (api) => api.view()!.result!)]);
    expect(ra.winner).toBe(rb.winner);
    expect((await purses(a))).toEqual(await purses(b));

    // a reload in the result shows the table at once (no finale replay)
    await b.reload();
    await b.waitForFunction(() => '__kitchen' in window);
    await expect(b.getByTestId('final-table')).toBeVisible();
    await expect(b.getByTestId('reveal')).toHaveCount(0);

    // a rematch: both vote, the loser starts game 2
    const winner = ra.winner;
    await a.getByTestId('btn-again').click();
    await expect(a.getByTestId('btn-again')).toContainText('Чекаємо');
    await expect(b.getByTestId('again-partner')).toBeVisible();
    await b.getByTestId('btn-again').click();
    await expect(a.getByTestId(ID.game)).toBeVisible();
    await expect(b.getByTestId(ID.game)).toBeVisible();
    const g2 = await dbg(a, (api) => ({ game: api.view()!.game, first: api.view()!.first }));
    expect(g2.game).toBe(2);
    const loser = winner === null ? (va.first === 0 ? 1 : 0) : winner === 0 ? 1 : 0;
    expect(g2.first).toBe(loser);
    expect(await phase(b)).toBe('play');
  } finally { await pa.close(); await pb.close(); }
});
