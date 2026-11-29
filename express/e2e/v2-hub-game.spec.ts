import { expect, test } from '@playwright/test';
import { createNightRoom, dbg2, joinFromList, playBoth2, playBothToSealed, twoPlayers2 } from './helpers2';

test('night hub game: B (switch on «Пасажири») joins from the list, 7 rounds, sealed, both ready, reveals run, mirrored ledgers, rematch gives a new map', async ({ browser }) => {
  test.setTimeout(170_000);
  const { a, b, close } = await twoPlayers2(browser, { rulesB: 'pax' });
  try {
    await expect(b.getByTestId('rules-pax')).toHaveAttribute('aria-pressed', 'true');
    const code = await createNightRoom(a);
    await b.getByTestId('btn-together').click();
    await expect(b.getByTestId('lobby-screen')).toBeVisible();
    await expect(b.getByTestId(`room-rules-${code}`)).toContainText('Нічний');
    await b.getByTestId(`room-item-${code}`).click();
    await expect(a.getByTestId('game2-screen')).toBeVisible();
    await expect(b.getByTestId('game2-screen')).toBeVisible();
    await expect(a.getByTestId('game2-screen')).toContainText('Борис');
    await expect(b.getByTestId('game2-screen')).toContainText('Аня');
    expect(await dbg2(b, (api) => api.state().rules)).toBe('night');
    const layout0 = await dbg2(a, (api) => JSON.stringify(api.state().game?.layout));
    expect(await dbg2(b, (api) => JSON.stringify(api.state().game?.layout))).toBe(layout0);   // one map for both
    expect(JSON.parse(layout0 as string).exits).toHaveLength(12);                              // the fixed layout of twelve exits
    const seed0 = await dbg2(a, (api) => api.state().game?.seed);

    await playBothToSealed(a, b);
    await expect(a.getByTestId('sealed-overlay')).toBeVisible();
    await expect(b.getByTestId('sealed-overlay')).toBeVisible();

    await a.getByTestId('btn-ready').click();
    await expect(b.getByTestId('ready-opp')).toHaveAttribute('data-ready', '1');
    await expect(b.getByTestId('sealed-overlay')).toBeVisible();
    expect(await dbg2(b, (api) => api.state().game?.phase)).toBe('sealed');
    await b.getByTestId('btn-ready').click();

    // both reveals run on their own (not fast) and finish
    await expect(a.getByTestId('results2-screen')).toBeVisible({ timeout: 20_000 });
    await expect(b.getByTestId('results2-screen')).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => dbg2(a, (api) => api.reveal().done), { timeout: 100_000 }).toBe(true);
    await expect.poll(() => dbg2(b, (api) => api.reveal().done), { timeout: 100_000 }).toBe(true);
    await expect(a.getByTestId('winner2')).toBeVisible();

    // ledgers mirror each other and equal the engine's totals
    const final = await dbg2(a, (api) => api.state().game?.final);
    expect(final).toEqual(await dbg2(b, (api) => api.state().game?.final));
    for (const cat of ['networks', 'rail', 'road', 'centre', 'errors', 'total']) {
      const av = await a.getByTestId(`ledger-${cat}-own`).getAttribute('data-value');
      const bv = await b.getByTestId(`ledger-${cat}-opp`).getAttribute('data-value');
      expect(av, cat).toBe(bv);
      expect(await a.getByTestId(`ledger-${cat}-opp`).getAttribute('data-value')).toBe(await b.getByTestId(`ledger-${cat}-own`).getAttribute('data-value'));
    }
    await expect(a.getByTestId('ledger-total-own')).toHaveAttribute('data-value', String(final![0].total));
    await expect(b.getByTestId('ledger-total-own')).toHaveAttribute('data-value', String(final![1].total));

    // rematch needs both; the new game has the same fixed layout and another seed (other dice)
    await a.getByTestId('btn-rematch2').click();
    await expect(a.getByTestId('btn-rematch2')).toBeDisabled();
    await b.getByTestId('btn-rematch2').click();
    await expect(a.getByTestId('game2-screen')).toBeVisible();
    await expect(b.getByTestId('game2-screen')).toBeVisible();
    await expect.poll(() => dbg2(a, (api) => api.state().game?.round)).toBe(1);
    expect(await dbg2(a, (api) => JSON.stringify(api.state().game?.layout))).toBe(layout0);
    expect(await dbg2(a, (api) => api.state().game?.seed)).not.toBe(seed0);
    expect(await dbg2(b, (api) => api.state().game?.seed)).not.toBe(seed0);
  } finally { await close(); }
});

// a quicker second check that the helpers drive a whole game with no pauses on `playBoth2`
test('night hub game: playBoth2 reaches the results through the sealed overlay', async ({ browser }) => {
  test.setTimeout(170_000);
  const { a, b, close } = await twoPlayers2(browser);
  try {
    const code = await createNightRoom(a);
    await joinFromList(b, code);
    await expect(a.getByTestId('game2-screen')).toBeVisible();
    await dbg2(a, (api) => api.fast(true));
    await dbg2(b, (api) => api.fast(true));
    await playBoth2(a, b);
    await expect(a.getByTestId('results2-screen')).toBeVisible({ timeout: 20_000 });
    await expect(b.getByTestId('results2-screen')).toBeVisible({ timeout: 20_000 });
  } finally { await close(); }
});
