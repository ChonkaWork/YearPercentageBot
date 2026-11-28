import { expect, test } from '@playwright/test';
import { dbg, open, playBoth, settleWillow } from './helpers';

test('reconnect: a cut link shows the banner and heals; a reloaded page rejoins its seat', async ({ browser }) => {
  test.setTimeout(170_000);
  const ca = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const cb = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const a = await ca.newPage();
  const b = await cb.newPage();
  try {
    await open(a, 'debug', { name: 'Аня' });
    await open(b, 'debug', { name: 'Борис' });
    await a.getByTestId('btn-together').click();
    await a.getByTestId('btn-create').click();
    const code = ((await a.getByTestId('room-code').textContent()) ?? '').trim();
    await b.getByTestId('btn-together').click();
    await b.getByTestId(`room-item-${code}`).click();
    await expect(a.getByTestId('game-screen')).toBeVisible();
    await expect(b.getByTestId('game-screen')).toBeVisible();

    // play round 1 so that there is something to keep
    await settleWillow(a, b);
    await dbg(a, (api) => api.playRound());
    const keep = await dbg(a, (api) => JSON.stringify(api.state().game?.players[api.state().seat].board));

    // cut A's link for 4 s: the banner appears (after the 1.5 s debounce) and goes away again
    await dbg(a, (api) => api.net.cut(4000));
    await expect(a.getByTestId('net-banner')).toBeVisible({ timeout: 8_000 });
    await expect(b.getByTestId('net-banner')).toBeVisible({ timeout: 10_000 });   // "opponent disconnected"
    await expect(a.getByTestId('net-banner')).toBeHidden({ timeout: 20_000 });
    await expect(b.getByTestId('net-banner')).toBeHidden({ timeout: 20_000 });
    expect(await dbg(a, (api) => JSON.stringify(api.state().game?.players[api.state().seat].board))).toBe(keep);
    expect(await dbg(a, (api) => api.state().link)).toBe('online');

    // reload B: it comes back to the same seat on its own
    const seatB = await dbg(b, (api) => api.state().seat);
    await b.reload();
    await expect(b.getByTestId('game-screen')).toBeVisible({ timeout: 15_000 });
    await b.waitForFunction(() => '__chuh' in window);
    expect(await dbg(b, (api) => api.state().seat)).toBe(seatB);
    expect(await dbg(b, (api) => api.state().code)).toBe(code);
    await expect(b.getByTestId('game-screen')).toContainText('Аня');

    // and play goes on to the end
    await playBoth(a, b);
    await expect(a.getByTestId('results-screen')).toBeVisible({ timeout: 30_000 });
    await expect(b.getByTestId('results-screen')).toBeVisible({ timeout: 30_000 });
  } finally {
    await ca.close();
    await cb.close();
  }
});
