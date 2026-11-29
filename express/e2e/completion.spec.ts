import { expect, test } from '@playwright/test';
import { dbg, open, playUntilCompletion } from './helpers';

const QUERY = 'debug&seed=7&pair=p03';   // a pair where the strong bot connects a pair of houses early (round 3); re-pick it when the map set changes

test.describe('completion moment', () => {
  test('a delivery plays a run: the train moves, rides on as an ambient train, whistle and chuffs sound', async ({ page }) => {
    test.setTimeout(150_000);
    await open(page, QUERY);
    await page.getByTestId('btn-solo').click();   // a gesture, so that audio unlocks and the log fills
    await expect(page.getByTestId('game-screen')).toBeVisible();
    await playUntilCompletion(page, 'pair');

    const log = await dbg(page, (api) => api.completions());
    const mine = log.find((c) => c.seat === 0 && c.kind === 'pair');
    expect(mine?.played).toBe('run');

    // a train of mine is running and its position changes
    const own = (): Promise<{ mode: string; x: number; y: number } | undefined> =>
      dbg(page, (api) => api.trains().find((t) => t.board === 'own'));
    await expect.poll(async () => (await own())?.mode).toBe('run');
    // the first ~600 ms are the departure (standing); the position must change afterwards while the run goes on
    const a = await own();
    await expect.poll(async () => {
      const b = await own();
      return b && a ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
    }, { timeout: 5_000 }).toBeGreaterThan(5);

    // afterwards it rides as an ambient train
    await expect.poll(async () => (await own())?.mode, { timeout: 15_000 }).toBe('ambient');

    const names = (await dbg(page, (api) => api.audioLog())).map((e) => e.name);
    const start = names.indexOf('chuff:start');
    expect(start).toBeGreaterThanOrEqual(0);
    const whistle = names.indexOf('whistle', start);
    expect(whistle).toBeGreaterThan(start);
    expect(names.indexOf('chuff:stop', start)).toBeGreaterThan(start);
  });

  test('with "train stays at the station" the train is parked after the run', async ({ page }) => {
    test.setTimeout(150_000);
    await open(page, QUERY, { trainAfter: 'parked' });
    await page.getByTestId('btn-solo').click();
    await playUntilCompletion(page, 'pair');
    await expect.poll(() => dbg(page, (api) => api.trains().find((t) => t.board === 'own')?.mode), { timeout: 20_000 }).toBe('parked');
  });

  test('with reduced motion the route is highlighted and no train moves', async ({ page }) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, QUERY);
    await page.getByTestId('btn-solo').click();
    await playUntilCompletion(page, 'pair');
    const log = await dbg(page, (api) => api.completions());
    expect(log.find((c) => c.seat === 0 && c.kind === 'pair')?.played).toBe('highlight');
    const trains = await dbg(page, (api) => api.trains().filter((t) => t.board === 'own'));
    expect(trains.every((t) => t.mode !== 'run' && t.mode !== 'ambient')).toBe(true);
  });
});
