import { expect, test } from '@playwright/test';
import { agr, collectErrors, freshStart, startFirstRace, tap, waitForRacePhase, waitForScreen } from './helpers';

test('solo: campaign to results with the autopilot', async ({ page }) => {
  const errors = collectErrors(page);
  await freshStart(page);
  await startFirstRace(page);

  // the countdown appears
  await expect(page.getByTestId('hud-banner')).toHaveText(/^[321]$/, { timeout: 8_000 });
  await waitForRacePhase(page, 'racing');
  await agr(page, 'agr.autopilot(true)');
  await agr(page, 'agr.timeScale(8)');

  await waitForScreen(page, 'results-screen', 55_000);
  const place = Number(await page.getByTestId('result-place').getAttribute('data-place'));
  expect(place).toBeGreaterThanOrEqual(1);
  expect(place).toBeLessThanOrEqual(8);
  const stars = Number(await page.getByTestId('result-stars').getAttribute('data-stars'));
  expect(stars).toBeGreaterThanOrEqual(0);
  expect(stars).toBeLessThanOrEqual(3);

  const profile = await agr<{ results: Record<string, { stars: number; bestPlace: number } | undefined> }>(page, 'agr.state().profile');
  expect(profile.results['saltglass-1']).toBeTruthy();
  expect(profile.results['saltglass-1']!.bestPlace).toBe(place);

  await tap(page, 'btn-results-campaign');
  await waitForScreen(page, 'campaign-screen');
  expect(errors).toEqual([]);
});

test('solo: a top-5 finish unlocks the next track', async ({ page }) => {
  await freshStart(page);
  await startFirstRace(page);
  await waitForRacePhase(page, 'racing');
  await agr(page, 'agr.finishNow(1)');
  await waitForScreen(page, 'results-screen');
  expect(await page.getByTestId('result-stars').getAttribute('data-stars')).toBe('3');
  await expect(page.getByTestId('btn-next')).toBeEnabled();
  const unlocked = await agr<boolean>(page, 'agr.state().profile.results["saltglass-1"].stars >= 1');
  expect(unlocked).toBe(true);
  await tap(page, 'btn-next');
  await waitForScreen(page, 'race-screen');
  const track = await agr<string>(page, 'agr.state().race.trackId');
  expect(track).toBe('saltglass-2');
});

test('solo: pause freezes the race, resume continues, quit leaves', async ({ page }) => {
  await freshStart(page);
  await startFirstRace(page);
  await waitForRacePhase(page, 'racing', 20_000);
  await tap(page, 'btn-pause');
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  const t0 = await agr<number>(page, 'agr.state().race.tick');
  await page.waitForTimeout(500);
  const t1 = await agr<number>(page, 'agr.state().race.tick');
  expect(t1).toBe(t0);
  await tap(page, 'btn-resume');
  await expect(page.getByTestId('pause-menu')).toBeHidden();
  await page.waitForTimeout(400);
  expect(await agr<number>(page, 'agr.state().race.tick')).toBeGreaterThan(t1);
  await tap(page, 'btn-pause');
  await tap(page, 'btn-quit');
  await waitForScreen(page, 'campaign-screen');
});
