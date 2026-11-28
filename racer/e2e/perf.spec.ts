import { expect, test } from '@playwright/test';
import { agr, collectErrors, freshStart, startFirstRace, waitForRacePhase } from './helpers';

test('perf: 20 s autopilot race at real speed', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await freshStart(page);
  await startFirstRace(page);
  await waitForRacePhase(page, 'racing', 20_000);
  await agr(page, 'agr.autopilot(true)');
  await page.waitForTimeout(5000);
  const gc = async (): Promise<void> => {
    await page.evaluate(() => (window as unknown as { gc?: () => void }).gc?.());
  };
  await gc();
  const p5 = await agr<{ frames: number; heapMB: number | null }>(page, 'agr.perf()');
  await page.waitForTimeout(15_000);
  await gc();
  const p20 = await agr<{ frames: number; maxFrameMs: number; avgFrameMs: number; heapMB: number | null; drawCalls: number }>(page, 'agr.perf()');
  expect(p20.frames).toBeGreaterThan(p5.frames + 300);
  expect(Number.isFinite(p20.maxFrameMs)).toBe(true);
  expect(Number.isFinite(p20.avgFrameMs)).toBe(true);
  if (p5.heapMB !== null && p20.heapMB !== null) expect(p20.heapMB - p5.heapMB).toBeLessThan(12);
  expect(p20.drawCalls).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
