// The link drops, a page is reloaded, the laptop is restarted (docs/PLAN.md 4.9, 11.3).
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { bothBack, dbg, ID, intoIntro, playBoth, ready, seatTwo, startOwnHub, view } from './helpers';

const PORT = Number(process.env.E2E_PORT ?? 4305) + 1;   // a hub of this spec's own

/** The banner has its own room: it covers no button. */
async function bannerCoversNothing(page: Page): Promise<void> {
  const covered = await page.evaluate(() => {
    const b = document.querySelector('[data-testid=net-banner]')!.getBoundingClientRect();
    return Array.from(document.querySelectorAll('button')).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom;
    }).map((el) => el.getAttribute('data-testid') ?? el.textContent);
  });
  expect(covered).toEqual([]);
}

test('a cut link, a reload and a hub restart, in the setup and in the night', async ({ browser }) => {
  const data = mkdtempSync(join(tmpdir(), 'museum-reconnect-'));
  let hub = await startOwnHub({ port: PORT, data, seed: 7 });
  try {
    const { a, b, errors, close } = await seatTwo(browser, { base: hub.base, viewport: { width: 360, height: 640 } });
    for (const p of [a, b]) await dbg(p, (api) => api.ui.motion(false));

    await dbg(a, (api) => api.net.cut(3000));
    await expect(a.getByTestId(ID.banner)).toBeVisible();
    await expect(a.getByTestId(ID.ready)).toBeDisabled();
    await bannerCoversNothing(a);
    await expect(b.getByTestId('toast')).toContainText('Оля зникає зі зв\'язку');
    await bothBack(a, b);
    await expect(a.getByTestId(ID.banner)).toHaveCount(0);
    await expect(a.getByTestId(ID.ready)).toBeEnabled();

    await intoIntro(a, b, 'easy');
    await a.getByTestId(ID.start).click();
    await a.reload();
    await ready(a);
    await expect(a.getByTestId(ID.intro)).toBeVisible();
    await expect(a.getByTestId(ID.start)).toBeDisabled();    // the hub remembers that this phone has pressed it
    await bothBack(a, b);
    await dbg(a, (api) => api.ui.motion(false));
    await b.getByTestId(ID.start).click();
    for (const p of [a, b]) await expect(p.getByTestId(ID.table)).toBeVisible();

    await playBoth(a, b, 8);
    const before = [await view(a), await view(b)];
    await hub.stop();
    for (const p of [a, b]) await expect(p.getByTestId(ID.banner)).toBeVisible();
    hub = await startOwnHub({ port: PORT, data });
    await bothBack(a, b);
    for (const p of [a, b]) await expect(p.getByTestId(ID.banner)).toHaveCount(0);
    expect([await view(a), await view(b)]).toEqual(before);
    await playBoth(a, b, 4);
    expect(errors.flat()).toEqual([]);
    await close();
  } finally {
    await hub.stop();
    rmSync(data, { recursive: true, force: true });
  }
});
