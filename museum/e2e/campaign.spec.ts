// The campaign belongs to the hub (docs/PLAN.md 7.3, 11.3): a night won on one evening is open on the next, on any phone.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { dbg, ID, intoIntro, seatTwo, startOwnHub } from './helpers';

const PORT = Number(process.env.E2E_PORT ?? 4305) + 2;   // a hub of this spec's own

test('night 1 won, the hub restarted, two new phones find night 2 open', async ({ browser }) => {
  const data = mkdtempSync(join(tmpdir(), 'museum-campaign-'));
  let hub = await startOwnHub({ port: PORT, data, seed: 7 });
  try {
    const first = await seatTwo(browser, { base: hub.base });
    for (const p of [first.a, first.b]) await dbg(p, (api) => api.ui.motion(false));
    // before the win night 2 is closed, and a tap says why
    await first.a.getByTestId('night-2').click();
    await expect(first.a.getByTestId('toast')).toHaveText('Спершу виграйте ніч 1.');
    expect(await dbg(first.a, (api) => api.view()!.setup.night)).toBe(1);
    await intoIntro(first.a, first.b, 'easy');
    await first.a.getByTestId(ID.start).click();
    await first.b.getByTestId(ID.start).click();
    await Promise.all([first.a, first.b].map((p) => dbg(p, (api) => api.autoPlay('end'))));
    for (const p of [first.a, first.b]) {
      await expect(p.getByTestId(ID.result)).toBeVisible();
      await expect(p.getByTestId('unlocked')).toContainText('Відкрито ніч 2');
    }
    expect(first.errors.flat()).toEqual([]);
    await first.close();

    await hub.stop();
    hub = await startOwnHub({ port: PORT, data });
    const next = await seatTwo(browser, { base: hub.base, names: ['Ганна', 'Юрко'] });
    for (const p of [next.a, next.b]) await expect(p.getByTestId('night-2')).not.toHaveClass(/locked/);
    await expect(next.a.getByTestId('night-3')).toHaveClass(/locked/);
    await next.a.getByTestId('night-2').click();
    for (const p of [next.a, next.b]) await expect(p.getByTestId('night-2')).toHaveAttribute('aria-pressed', 'true');
    // the title of a phone shows the nights won on this phone only, not the hub's
    expect(next.errors.flat()).toEqual([]);
    await next.close();
  } finally {
    await hub.stop();
    rmSync(data, { recursive: true, force: true });
  }
});
