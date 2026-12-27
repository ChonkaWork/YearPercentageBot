// Step 0 smoke (PLAN 15): the hub, the sessions and the shell, through the bare screens and the debug API.
// The own hub runs on E2E_PORT + 1 so that it can be stopped and started again.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { bothBack, dbg, ID, phase, playBoth, prime, ready, seatTwo, startOwnHub, view } from './helpers';

const PORT = Number(process.env.E2E_PORT ?? 4315);

test.describe.configure({ mode: 'parallel' });

test('two phones play a whole game through a hub restart and a reload, then a rematch', async ({ browser }) => {
  const data = mkdtempSync(join(tmpdir(), 'tribe-e2e-'));
  let hub = await startOwnHub({ port: PORT + 1, data, seed: 11 });
  try {
    const { a, b, close } = await seatTwo(browser, { base: hub.base });
    let restarted = false;
    let reloaded = false;
    const moves = await playBoth(a, b, {
      between: async (n) => {
        if (n === 9) {
          const before = [await view(a), await view(b)];
          await hub.stop();
          await expect(a.getByTestId(ID.banner)).toBeVisible();
          hub = await startOwnHub({ port: PORT + 1, data });   // no seed: nothing may depend on it after a restore
          await bothBack(a, b);
          expect([await view(a), await view(b)]).toEqual(before);
          restarted = true;
        }
        if (n === 18) {
          const before = await view(b);
          await b.reload();
          await ready(b);
          await expect(b.getByTestId(ID.game)).toBeVisible();
          await bothBack(a, b);
          expect(await view(b)).toEqual(before);
          reloaded = true;
        }
      },
    });
    expect(restarted && reloaded).toBe(true);
    expect(moves).toBeGreaterThan(30);
    await expect(a.getByTestId(ID.result)).toBeVisible();
    await expect(b.getByTestId(ID.result)).toBeVisible();
    expect(await dbg(a, (api) => api.view()!.result)).toEqual(await dbg(b, (api) => api.view()!.result));
    for (const p of [a, b]) await dbg(p, (api) => api.reveal.skip());   // the reveal stands before the table of the result
    await a.getByTestId(ID.again).click();
    await expect(a.getByTestId(ID.again)).toBeDisabled();
    await b.getByTestId(ID.again).click();
    for (const p of [a, b]) {
      await expect(p.getByTestId(ID.game)).toBeVisible();
      expect(await dbg(p, (api) => api.view()!.game)).toBe(1);
    }
    await close();
  } finally {
    await hub.stop();
    rmSync(data, { recursive: true, force: true });
  }
});

/** Some decisions, a reload, the very same view, and on to the end. */
async function reloadAndFinish(page: Page): Promise<void> {
  for (let i = 0; i < 6; i++) await dbg(page, (api) => api.auto('greedy'));
  const before = await view(page);
  expect(before!.phase).toBe('play');
  await page.reload();
  await ready(page);
  await expect(page.getByTestId(ID.game)).toBeVisible();
  expect(await view(page)).toEqual(before);
  expect(await dbg(page, (api) => api.autoPlay('greedy'))).toBeGreaterThan(10);
  expect(await phase(page)).toBe('done');
  await expect(page.getByTestId(ID.result)).toBeVisible();
}

for (const q of ['bot=greedy', 'bot=strong', 'hotseat']) {
  test(`?${q} starts a local game that survives a reload and that autoPlay() finishes`, async ({ page }) => {
    await prime(page);
    await page.goto(`/?debug&${q}&botdelay=0&seed=5`);
    await expect(page.getByTestId(ID.game)).toBeVisible();
    await ready(page);
    await reloadAndFinish(page);
  });
}

test('a bot game from the Title thinks with its pause and is resumed from the Title', async ({ page }) => {
  await prime(page);
  await page.goto('/?debug&seed=5');
  await page.getByTestId('btn-bot-strong').click();
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await ready(page);
  const mine = (): Promise<boolean> => dbg(page, (api) => api.view()!.yourTurn);
  await expect.poll(mine).toBe(true);
  await dbg(page, (api) => api.send(api.legal().find((i) => i.t !== 'flip')!));
  await expect.poll(mine).toBe(true);   // the bot has answered after its pause
  const before = await view(page);
  await page.reload();
  await page.getByTestId(ID.resume).click();
  await expect(page.getByTestId(ID.game)).toBeVisible();
  expect(await view(page)).toEqual(before);
  await page.getByTestId('btn-help').click();
  await page.getByTestId('btn-leave').click();
  await page.getByTestId('leave-confirm-yes').click();
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await expect(page.getByTestId(ID.resume)).toBeVisible();
});

// Only for the bare game screen of step 0, whose moves are buttons `legal-<n>`: it skips itself once WS-A has replaced it.
test('a whole hot-seat game can be clicked to the result', async ({ page }) => {
  await prime(page);
  await page.goto('/?seed=3');
  await page.getByTestId('btn-hotseat').click();
  await expect(page.getByTestId(ID.game)).toBeVisible();
  test.skip((await page.getByTestId(/^legal-/).count()) === 0, 'the game screen is no longer the bare one');
  for (let i = 0; i < 300 && !(await page.getByTestId(ID.result).isVisible()); i++) {
    // the last button is a move with its job when there is one; the first would be the extra look
    await page.getByTestId(/^legal-/).last().click();
  }
  await expect(page.getByTestId('result-headline')).toBeVisible();
  await page.getByTestId(ID.again).click();   // one tap restarts
  await expect(page.getByTestId(ID.game)).toBeVisible();
});

test('the gallery stands behind ?debug&gallery only', async ({ page }) => {
  await prime(page);
  await page.goto('/?debug&gallery');
  await expect(page.getByTestId('gallery')).toBeVisible();
  await page.goto('/?gallery');
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await expect(page.getByTestId('gallery')).toHaveCount(0);
});
