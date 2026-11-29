// The final reveal on both phones (PLAN 3.4, 10.3).
import { expect, test } from '@playwright/test';
import { dbg, playBoth, seatTwo, startGame } from './helpers';

test('the reveal runs on both phones, skip works, a reload in done shows the table at once', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser);
  try {
    await startGame(a, b);
    await playBoth(a, b);
    await expect(a.getByTestId('result-screen')).toBeVisible();
    await expect(b.getByTestId('result-screen')).toBeVisible();

    // the reveal is under way on both pages: the step index grows
    const s1 = await dbg(a, (api) => api.reveal.step());
    await expect.poll(() => dbg(a, (api) => api.reveal.step())).toBeGreaterThan(s1);
    await expect.poll(() => dbg(b, (api) => api.reveal.step())).toBeGreaterThanOrEqual(0);
    await expect(a.getByTestId('reveal-caption')).not.toHaveText('');

    // finish on b by skipping, on a by waiting
    await dbg(b, (api) => api.reveal.skip());
    await expect(b.getByTestId('final-table')).toBeVisible();
    await expect(a.getByTestId('final-table')).toBeVisible({ timeout: 40_000 });

    const totals = await dbg(a, (api) => api.view()!.result!.totals);
    for (const p of [a, b]) {
      await expect(p.getByTestId('total-0')).toBeVisible();
    }
    const seatA = await dbg(a, (api) => api.view()!.seat);
    await expect(a.getByTestId(`total-0`)).toHaveText(String(totals[seatA]));

    // a reload in done: the final table straight away
    await b.reload();
    await expect(b.getByTestId('final-table')).toBeVisible();
    expect(await dbg(b, (api) => api.reveal.step())).toBeGreaterThanOrEqual(0);
    const steps = await dbg(b, (api) => api.view()!.result!.steps.length);
    expect(await dbg(b, (api) => api.reveal.step())).toBe(steps);
  } finally { await close(); }
});
