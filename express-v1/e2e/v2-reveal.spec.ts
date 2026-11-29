import { expect, test } from '@playwright/test';
import { UK2 } from '../src/content2/uk2';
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
  // record every value the own total shows while the reveal runs
  await page.evaluate(() => {
    const w = window as unknown as { __tot: string[] };
    w.__tot = [];
    new MutationObserver((ms) => {
      for (const m of ms) {
        const t = m.target as HTMLElement;
        if (t.getAttribute?.('data-testid') !== 'ledger-total-own') continue;
        const v = t.getAttribute('data-value') ?? '';
        if (v !== '' && w.__tot[w.__tot.length - 1] !== v) w.__tot.push(v);
      }
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-value'] });
  });
  await page.getByTestId('btn-ready').click();

  await expect(page.getByTestId('results2-screen')).toHaveAttribute('data-mode', 'reveal', { timeout: 20_000 });
  for (const cat of CATS) await expect(page.getByTestId(`ledger-${cat}-own`)).toHaveAttribute('data-value', '');
  await expect(page.getByTestId('ledger-castle-own')).toContainText('?');

  // sample the stage while it runs: titles, the own total and the step counter
  const titles: string[] = [];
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
    if (!tapped && r.step >= 1) {
      const before = r.step;
      await page.getByTestId('reveal-stage').click({ position: { x: 20, y: 20 } });
      await expect.poll(async () => (await dbg2(page, (api) => api.reveal())).step).toBeGreaterThanOrEqual(before);
      tapped = true;
    }
    await page.waitForTimeout(150);
  }
  expect((await dbg2(page, (api) => api.reveal())).done).toBe(true);
    const order = [UK2.revCastle, UK2.revNetworks, UK2.revRoad, UK2.revRail, UK2.revRibbons, UK2.revQuests, UK2.revLoose, UK2.revTotal];
  const idx = titles.map((t) => order.findIndex((o) => t.includes(o))).filter((i) => i >= 0);
  expect([...new Set(idx)], titles.join(' | ')).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);   // all eight categories, in order
  expect(idx).toEqual([...idx].sort((x, y) => x - y));
  const seen = await page.evaluate(() => (window as unknown as { __tot: string[] }).__tot);
  expect(new Set(seen).size).toBeGreaterThanOrEqual(5);   // the own total changes at least five times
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
  await page.getByTestId('btn-resume').click();
  await expect(page.getByTestId('results2-screen')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('results2-screen')).toHaveAttribute('data-mode', 'results');
  await expect(page.getByTestId('btn-replay')).toBeVisible();
  await expect(page.getByTestId('ledger-total-own')).toHaveAttribute('data-value', String(final![0].total));
});
