import { expect, test } from '@playwright/test';
import { agr, openPair, pairUp, startCoop, waitForScreen } from './helpers';

test.describe('co-op disconnect', () => {
  test.setTimeout(180_000);

  test('closing the host mid-race: the guest sees partner-lost and finishes coop-split', async ({ browser }) => {
    const pair = await openPair(browser);
    const { a, b } = pair;
    try {
      await pairUp(a, b);
      await startCoop(a, b);
      await agr(b, 'agr.autopilot(true)');
      await agr(b, 'agr.timeScale(4)');
      await b.waitForTimeout(2500);
      await a.close();
      await expect(b.getByTestId('hud-partner')).toHaveAttribute('data-link', 'lost', { timeout: 8_000 });
      await expect(b.getByTestId('toast')).toContainText(/disconnected/i);
      await waitForScreen(b, 'results-screen', 120_000);
      expect(await agr<string>(b, 'agr.state().outcome.mode')).toBe('coop-split');
    } finally {
      await pair.close();
    }
  });

  test('closing the guest in the room lobby empties the partner card', async ({ browser }) => {
    const pair = await openPair(browser);
    const { a, b } = pair;
    try {
      await pairUp(a, b);
      await b.close();
      await expect(a.getByTestId('player-partner').locator('.player-nick')).toBeHidden({ timeout: 15_000 });
      await expect(a.getByTestId('player-partner')).toContainText(/waiting/i);
    } finally {
      await pair.close();
    }
  });
});
