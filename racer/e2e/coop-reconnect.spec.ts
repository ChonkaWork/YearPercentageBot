import { expect, test, type Page } from '@playwright/test';
import { agr, openPair, pairUp, startCoop, waitForScreen } from './helpers';

/** Record the partner link state every 40 ms so a short "weak" window cannot be missed. */
async function logLink(p: Page): Promise<void> {
  await p.evaluate(() => {
    const w = window as unknown as { __agr: { state(): { net: { link: string | null } } }; __links: string[] };
    w.__links = [];
    setInterval(() => {
      const l = w.__agr.state().net.link;
      if (l && w.__links[w.__links.length - 1] !== l) w.__links.push(l);
    }, 40);
  });
}

async function fast(a: Page, b: Page, scale = 4): Promise<void> {
  for (const p of [a, b]) {
    await agr(p, 'agr.autopilot(true)');
    await agr(p, `agr.timeScale(${scale})`);
  }
}

test.describe('co-op reconnect', () => {
  test.setTimeout(240_000);

  test('a 2 s Wi-Fi blip: weak, then recovered, no split', async ({ browser }) => {
    const pair = await openPair(browser);
    const { a, b } = pair;
    try {
      await pairUp(a, b);
      await startCoop(a, b);
      await fast(a, b, 2);
      await logLink(b);
      const before = await agr<{ peer: string | null; reconnects: number }>(b, 'agr.state().net');
      await b.waitForTimeout(1500);
      await agr(b, 'agr.net.cut(2000)');
      await expect.poll(() => b.evaluate(() => (window as unknown as { __links: string[] }).__links.join(',')), { timeout: 15_000 }).toContain('weak');
      await expect.poll(() => agr<string>(b, 'agr.state().net.link'), { timeout: 20_000 }).toBe('ok');
      const after = await agr<{ peer: string | null; reconnects: number }>(b, 'agr.state().net');
      expect(after.peer).toBe(before.peer);
      expect(after.reconnects).toBeGreaterThan(before.reconnects);
      await waitForScreen(a, 'results-screen', 150_000);
      await waitForScreen(b, 'results-screen', 150_000);
      expect(await agr<string>(a, 'agr.state().outcome.mode')).toBe('coop');
      expect(await agr<string>(b, 'agr.state().outcome.mode')).toBe('coop');
    } finally {
      await pair.close();
    }
  });

  test('a 9 s cut: both split, finish coop-split and meet again in the lobby', async ({ browser }) => {
    const pair = await openPair(browser);
    const { a, b } = pair;
    try {
      await pairUp(a, b);
      await startCoop(a, b);
      await fast(a, b, 2);
      await b.waitForTimeout(1500);
      await agr(b, 'agr.net.cut(9000)');
      await waitForScreen(a, 'results-screen', 150_000);
      await waitForScreen(b, 'results-screen', 150_000);
      expect(await agr<string>(a, 'agr.state().outcome.mode')).toBe('coop-split');
      expect(await agr<string>(b, 'agr.state().outcome.mode')).toBe('coop-split');
      // host continues; the guest comes back as a new guest of the same room
      await a.getByTestId('btn-continue').click();
      await waitForScreen(a, 'room-screen');
      await waitForScreen(b, 'room-screen', 30_000);
      await expect(a.getByTestId('player-partner').locator('.player-nick')).toBeVisible({ timeout: 20_000 });
      await expect(b.getByTestId('player-partner').locator('.player-nick')).toBeVisible({ timeout: 20_000 });
      expect(await agr<string>(a, 'agr.state().net.code')).toBe(await agr<string>(b, 'agr.state().net.code'));
    } finally {
      await pair.close();
    }
  });
});
