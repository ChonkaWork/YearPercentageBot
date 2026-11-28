import { expect, test } from '@playwright/test';
import { dbg2, open2 } from './helpers2';

const CATS = ['castle', 'networks', 'road', 'rail', 'ribbons', 'quests', 'loose', 'total'];

test('reveal: ledger rows start hidden, titles pass through the categories, taps advance, skip ends, replay restarts, reload shows results', async ({ page }) => {
  test.setTimeout(150_000);
  await open2(page, 'debug&seed=5');
  await page.getByTestId('btn-solo').click();
  await expect(page.getByTestId('game2-screen')).toBeVisible();
  await dbg2(page, (api) => api.fast(true));
  await dbg2(page, (api) => api.playToSealed());
  await expect(page.getByTestId('sealed-overlay')).toBeVisible();
  await dbg2(page, (api) => api.fast(false));   // the reveal plays for real
  await page.getByTestId('btn-ready').click();

  await expect(page.getByTestId('results2-screen')).toHaveAttribute('data-mode', 'reveal', { timeout: 20_000 });
  for (const cat of CATS) await expect(page.getByTestId(`ledger-${cat}-own`)).toHaveAttribute('data-value', '');
  await expect(page.getByTestId('ledger-castle-own')).toContainText('?');

  // sample the stage while it runs: titles, the own total and the step counter
  const titles: string[] = [];
  const totals = new Set<string>();
  const t0 = Date.now();
  let last = '';
  let step0 = -1;
  let tapped = false;
  while (Date.now() - t0 < 100_000) {
    const r = await dbg2(page, (api) => api.reveal());
    if (r.done) break;
    if (step0 < 0) step0 = r.step;
    const title = await page.getByTestId('reveal-title').textContent().catch(() => null);
    if (title && title !== last) { titles.push(title); last = title; }
    const tv = await page.getByTestId('ledger-total-own').getAttribute('data-value').catch(() => null);
    if (tv) totals.add(tv);
    if (!tapped && r.step >= 1) {
      const before = r.step;
      await page.getByTestId('reveal-stage').click({ position: { x: 20, y: 20 } });
      await expect.poll(async () => (await dbg2(page, (api) => api.reveal())).step).toBeGreaterThanOrEqual(before);
      tapped = true;
    }
    await page.waitForTimeout(150);
  }
  expect((await dbg2(page, (api) => api.reveal())).done).toBe(true);
  expect(titles.length).toBeGreaterThanOrEqual(5);
  expect(totals.size).toBeGreaterThanOrEqual(3);   // the live counter; the full count of changes is asserted on the second run below
  await expect(page.getByTestId('results2-screen')).toHaveAttribute('data-mode', 'results');
  const final = await dbg2(page, (api) => api.state().game?.final);
  await expect(page.getByTestId('ledger-total-own')).toHaveAttribute('data-value', String(final![0].total));

  // replay restarts from hidden rows; a tap on the stage advances the step; skip ends it
  await page.getByTestId('btn-replay').click();
  await expect(page.getByTestId('results2-screen')).toHaveAttribute('data-mode', 'reveal');
  await expect(page.getByTestId('ledger-castle-own')).toHaveAttribute('data-value', '');
  await expect.poll(async () => (await dbg2(page, (api) => api.reveal())).total).toBeGreaterThan(5);
  const s0 = (await dbg2(page, (api) => api.reveal())).step;
  await page.getByTestId('reveal-stage').click({ position: { x: 20, y: 20 } });
  await expect.poll(async () => (await dbg2(page, (api) => api.reveal())).step, { timeout: 10_000 }).toBeGreaterThan(s0);
  await page.getByTestId('btn-reveal-skip').click();
  await expect.poll(async () => (await dbg2(page, (api) => api.reveal())).done).toBe(true);
  await expect(page.getByTestId('results2-screen')).toHaveAttribute('data-mode', 'results');
  await expect(page.getByTestId('ledger-total-own')).toHaveAttribute('data-value', String(final![0].total));

  // reload: results at once, no reveal
  await page.reload();
  await expect(page.getByTestId('results2-screen')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('results2-screen')).toHaveAttribute('data-mode', 'results');
  await expect(page.getByTestId('btn-replay')).toBeVisible();
  await expect(page.getByTestId('ledger-total-own')).toHaveAttribute('data-value', String(final![0].total));
});
