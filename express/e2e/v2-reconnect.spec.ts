import { expect, test } from '@playwright/test';
import { createNightRoom, dbg2, joinFromList, playBothToSealed, twoPlayers2 } from './helpers2';

test('night reconnect: a cut link heals with the state intact; a reloaded page rejoins the night room; reload in sealed returns to the overlay', async ({ browser }) => {
  test.setTimeout(170_000);
  const { a, b, close } = await twoPlayers2(browser);
  try {
    const code = await createNightRoom(a);
    await joinFromList(b, code);
    await expect(a.getByTestId('game2-screen')).toBeVisible();
    await expect(b.getByTestId('game2-screen')).toBeVisible();

    await dbg2(a, (api) => api.playRound());
    const keep = await dbg2(a, (api) => JSON.stringify(api.state().game?.players[api.state().seat].pieces));
    expect(keep.length).toBeGreaterThan(10);

    await dbg2(a, (api) => api.net.cut(4000));
    await expect(a.getByTestId('net-banner')).toBeVisible({ timeout: 8_000 });
    await expect(b.getByTestId('net-banner')).toBeVisible({ timeout: 10_000 });
    await expect(a.getByTestId('net-banner')).toBeHidden({ timeout: 20_000 });
    await expect(b.getByTestId('net-banner')).toBeHidden({ timeout: 20_000 });
    expect(await dbg2(a, (api) => JSON.stringify(api.state().game?.players[api.state().seat].pieces))).toBe(keep);
    expect(await dbg2(a, (api) => api.state().link)).toBe('online');

    // reload B: same seat, same room, still the night screen
    const seatB = await dbg2(b, (api) => api.state().seat);
    await b.reload();
    await expect(b.getByTestId('game2-screen')).toBeVisible({ timeout: 15_000 });
    await b.waitForFunction(() => '__chuh' in window && 'v2' in (window as unknown as { __chuh: object }).__chuh);
    expect(await dbg2(b, (api) => api.state().seat)).toBe(seatB);
    expect(await dbg2(b, (api) => api.state().code)).toBe(code);
    expect(await dbg2(b, (api) => api.state().rules)).toBe('night');
    await expect(b.getByTestId('game2-screen')).toContainText('Аня');

    // play to the sealed phase, reload A: back at the overlay with the same ready state
    await playBothToSealed(a, b);
    await expect(a.getByTestId('sealed-overlay')).toBeVisible();
    await b.getByTestId('btn-ready').click();
    await expect(a.getByTestId('ready-opp')).toHaveAttribute('data-ready', '1');
    await a.reload();
    await expect(a.getByTestId('sealed-overlay')).toBeVisible({ timeout: 15_000 });
    await expect(a.getByTestId('ready-opp')).toHaveAttribute('data-ready', '1');
    expect(await dbg2(a, (api) => api.state().game?.phase)).toBe('sealed');
    await a.getByTestId('btn-ready').click();
    await expect(a.getByTestId('results2-screen')).toBeVisible({ timeout: 20_000 });
    await expect(b.getByTestId('results2-screen')).toBeVisible({ timeout: 20_000 });
  } finally { await close(); }
});
