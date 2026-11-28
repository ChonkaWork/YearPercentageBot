import { expect, test } from '@playwright/test';
import { agr, freshStart, tap, waitForScreen } from './helpers';

test('local (BroadcastChannel) adapter pairs two tabs and reaches the countdown', async ({ browser }) => {
  test.setTimeout(90_000);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    const a = await ctx.newPage();
    const b = await ctx.newPage();
    await freshStart(a, 'a&net=local');
    await freshStart(b, 'b&net=local');
    expect(await agr<string>(a, 'agr.state().net.transport')).toBe('local');
    await tap(a, 'btn-multiplayer');
    await tap(a, 'btn-create');
    await waitForScreen(a, 'room-screen');
    const code = (await a.getByTestId('room-code').getAttribute('data-code')) ?? '';
    await tap(b, 'btn-multiplayer');
    await b.getByTestId('code-input').fill(code);
    await tap(b, 'btn-join');
    await waitForScreen(b, 'room-screen');
    await expect(a.getByTestId('player-partner').locator('.player-nick')).toBeVisible({ timeout: 10_000 });
    await tap(b, 'btn-ready');
    await expect(a.getByTestId('btn-start-coop')).toBeEnabled({ timeout: 10_000 });
    await tap(a, 'btn-start-coop');
    for (const p of [a, b]) {
      await expect.poll(() => agr<string>(p, 'agr.state().net.phase'), { timeout: 20_000 }).toMatch(/^(count|race)$/);
      await waitForScreen(p, 'race-screen');
    }
  } finally {
    await ctx.close();
  }
});
