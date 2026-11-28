import { expect, test, type Page } from '@playwright/test';
import { agr, collectErrors, openPair, pairUp, startCoop } from './helpers';

interface Last {
  from: 'partner' | 'me';
  kind: number;
  n: number;
}

const last = (p: Page): Promise<Last | null> => agr<Last | null>(p, 'agr.state().net.lastReaction');

test.describe('co-op reactions and horn over the LAN hub', () => {
  test.setTimeout(120_000);

  test('race: chip menu sends a reaction, H honks; the lobby row shows on the partner card', async ({ browser }) => {
    const pair = await openPair(browser);
    const { a, b } = pair;
    const errors = [...collectErrors(a), ...collectErrors(b)];
    try {
      await pairUp(a, b, 'list');

      // lobby first: A sends a thumbs up, B's partner card shows the bubble
      await a.getByTestId('room-react-3').click();
      await expect(b.getByTestId('player-partner-bubble')).toBeVisible({ timeout: 2000 });
      await expect(b.getByTestId('player-partner-bubble')).toHaveAttribute('data-kind', '3');
      await expect(a.getByTestId('player-me-bubble')).toHaveAttribute('data-kind', '3'); // the sender sees it too
      expect((await last(b))?.from).toBe('partner');
      expect((await last(b))?.kind).toBe(3);
      expect((await last(a))?.from).toBe('me');
      // rate limit: an immediate second tap is ignored (no new reaction on B)
      const before = await agr<number>(b, 'agr.state().net.reactionsReceived');
      await a.getByTestId('room-react-1').click();
      await a.waitForTimeout(500);
      expect(await agr<number>(b, 'agr.state().net.reactionsReceived')).toBe(before);

      await startCoop(a, b);
      await a.waitForTimeout(1300);

      // race: tap the partner chip, the row opens; one tap sends a fire and closes it
      await expect(a.getByTestId('hud-partner')).toBeVisible();
      await a.getByTestId('hud-partner').click();
      await expect(a.getByTestId('react-row')).toBeVisible();
      expect(await a.getByTestId('react-row').locator('button').count()).toBe(5);
      const box = await a.getByTestId('react-2').boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
      const nBefore = (await last(b))?.n ?? 0;
      await a.getByTestId('react-2').click();
      await expect(a.getByTestId('react-row')).toHaveCount(0);
      await expect
        .poll(async () => ((await last(b))?.n ?? 0) > nBefore && (await last(b))?.kind === 2 && (await last(b))?.from === 'partner', { timeout: 2000 })
        .toBe(true);
      expect((await last(a))?.kind).toBe(2);

      // the row also closes on its own after 3 s
      await a.waitForTimeout(1300);
      await a.getByTestId('hud-partner').click();
      await expect(a.getByTestId('react-row')).toBeVisible();
      await expect(a.getByTestId('react-row')).toHaveCount(0, { timeout: 4500 });

      // keyboard: H honks
      await a.waitForTimeout(1300);
      const n2 = (await last(b))?.n ?? 0;
      await a.keyboard.press('KeyH');
      await expect
        .poll(async () => ((await last(b))?.n ?? 0) > n2 && (await last(b))?.kind === 0 && (await last(b))?.from === 'partner', { timeout: 2000 })
        .toBe(true);
      expect(errors.filter((e) => !/WebSocket|net::ERR/.test(e))).toEqual([]);
    } finally {
      await pair.close();
    }
  });

  test('co-op unlocks everything: region 6 track for the host, skylance for the guest, on fresh profiles', async ({ browser }) => {
    const pair = await openPair(browser);
    const { a, b } = pair;
    try {
      await pairUp(a, b, 'code');
      // host: region 6 is open on a fresh profile
      await a.getByTestId('region-afterglow').click();
      await expect(a.getByTestId('track-afterglow-3')).toBeEnabled();
      await a.getByTestId('track-afterglow-3').click();
      await expect.poll(() => agr<string | null>(b, 'agr.state().net.phase')).toBe('lobby');
      // guest: the garage says skylance is locked, the room does not
      expect(await agr<string>(b, 'agr.state().profile.carId')).toBe('ember');
      await b.getByTestId('btn-coop-car').click();
      await b.getByTestId('coop-car-skylance').click();
      await b.getByTestId('coop-paint-9').click();
      await b.getByTestId('btn-car-done').click();
      await expect(a.getByTestId('player-partner')).toContainText('Skylance', { timeout: 5000 });
      // the solo garage choice is untouched
      expect(await agr<string>(b, 'agr.state().profile.carId')).toBe('ember');
      expect(await agr<number>(b, 'agr.state().profile.paint')).toBe(0);
      await startCoop(a, b);
      for (const p of [a, b]) {
        const race = await agr<{ trackId: string; cars: { kind: number; carId: string; paint: number; name: string }[] }>(p, 'agr.state().race');
        expect(race.trackId).toBe('afterglow-3');
        const sky = race.cars.filter((c) => c.carId === 'skylance');
        expect(sky.length).toBeGreaterThanOrEqual(1);
        expect(sky.some((c) => c.paint === 9)).toBe(true);
      }
    } finally {
      await pair.close();
    }
  });
});
