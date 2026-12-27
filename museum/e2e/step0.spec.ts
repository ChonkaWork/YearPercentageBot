// Step 0 (docs/PLAN.md 12): the hub, the sessions and the shell, through the screens and the debug API. The own hub runs
// on E2E_PORT + 1 so that it can be stopped and started again.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { lampOf } from '../src/content/nights';
import { bothBack, dbg, ID, intoIntro, phase, playBoth, prime, ready, seatTwo, seq, startOwnHub, view } from './helpers';

const PORT = Number(process.env.E2E_PORT ?? 4305);

test('two phones win a night through a hub restart and a reload, and the campaign survives the next restart', async ({ browser }) => {
  const data = mkdtempSync(join(tmpdir(), 'museum-e2e-'));
  let hub = await startOwnHub({ port: PORT + 1, data, seed: 7 });
  try {
    const { a, b, errors, close } = await seatTwo(browser, { base: hub.base });
    await intoIntro(a, b, 'easy');

    // nothing moves until both have pressed «Заступаємо»
    await a.getByTestId(ID.start).click();
    await expect(a.getByTestId(ID.start)).toBeDisabled();
    await a.waitForTimeout(500);
    for (const p of [a, b]) expect(await view(p)).toMatchObject({ phase: 'intro', turnNo: 0, seq: 1 });
    await b.getByTestId(ID.start).click();
    for (const p of [a, b]) await expect(p.getByTestId(ID.table)).toBeVisible();

    await playBoth(a, b, 15);
    const before = [await view(a), await view(b)];
    await hub.stop();
    for (const p of [a, b]) await expect(p.getByTestId(ID.banner)).toBeVisible();
    hub = await startOwnHub({ port: PORT + 1, data });   // no seed: nothing may depend on it after a restore
    await bothBack(a, b);
    expect([await view(a), await view(b)]).toEqual(before);

    await playBoth(a, b, 10);
    const mid = await view(b);
    await b.reload();
    await ready(b);
    await expect(b.getByTestId(ID.table)).toBeVisible();
    await bothBack(a, b);
    expect(await view(b)).toEqual(mid);

    const moves = await Promise.all([a, b].map((p) => dbg(p, (api) => api.autoPlay('end'))));
    expect(moves[0] + moves[1]).toBeGreaterThan(20);
    for (const p of [a, b]) {
      await expect(p.getByTestId(ID.result)).toBeVisible();
      expect(await phase(p)).toBe('won');
    }
    expect(await seq(a)).toBe(await seq(b));
    expect((await view(a))!.last).toEqual((await view(b))!.last);

    // one phone goes on, the other keeps its result
    await a.getByTestId(ID.again).click();
    await expect(a.getByTestId(ID.setup)).toBeVisible();
    await expect(b.getByTestId(ID.result)).toBeVisible();
    await b.getByTestId(ID.again).click();
    await expect(b.getByTestId(ID.setup)).toBeVisible();

    await hub.stop();
    hub = await startOwnHub({ port: PORT + 1, data });
    await bothBack(a, b);
    for (const p of [a, b]) expect(lampOf((await view(p))!.campaign, 1)).toBeGreaterThan(0);
    await a.getByTestId('night-2').click();
    for (const p of [a, b]) await expect.poll(() => dbg(p, (api) => api.view()!.setup.night)).toBe(2);
    expect(errors.flat()).toEqual([]);
    await close();
  } finally {
    await hub.stop();
    rmSync(data, { recursive: true, force: true });
  }
});

/** Some decisions, a reload, the very same view, and on to the end of the night. */
async function reloadAndFinish(page: Page): Promise<void> {
  await dbg(page, (api) => api.auto());   // ready
  await expect(page.getByTestId(ID.intro)).toBeVisible();
  await dbg(page, (api) => api.auto());   // start
  await expect(page.getByTestId(ID.table)).toBeVisible();
  for (let i = 0; i < 8; i++) await dbg(page, (api) => api.auto());
  const before = await view(page);
  expect(before!.phase).toBe('play');
  await page.reload();
  await ready(page);
  await expect(page.getByTestId(ID.table)).toBeVisible();
  expect(await view(page)).toEqual(before);
  expect(await dbg(page, (api) => api.autoPlay())).toBeGreaterThan(10);
  expect(['won', 'lost']).toContain(await phase(page));
  await expect(page.getByTestId(ID.result)).toBeVisible();
}

for (const q of ['bot', 'hotseat']) {
  test(`?${q} starts a local game that survives a reload and that autoPlay() finishes`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await prime(page);
    await page.goto(`/?debug&${q}&botdelay=0&seed=5`);
    await ready(page);
    await expect(page.getByTestId(ID.setup)).toBeVisible();
    await reloadAndFinish(page);
    expect(errors).toEqual([]);
  });
}

test('a night with the partner from the Title is resumed from the Title, and the partner thinks with its pause', async ({ page }) => {
  await prime(page);
  await page.goto('/?debug&seed=5');
  await ready(page);
  await page.getByTestId('btn-bot').click();
  await page.getByTestId(ID.ready).click();
  await page.getByTestId(ID.start).click();
  await expect(page.getByTestId(ID.table)).toBeVisible();
  const mine = (): Promise<boolean> => dbg(page, (api) => api.view()!.yourTurn);
  await expect.poll(mine, { timeout: 30_000 }).toBe(true);
  await dbg(page, (api) => api.send({ t: 'playAll' }));
  const before = await view(page);
  await page.reload();
  await page.getByTestId(ID.resume).click();
  await expect(page.getByTestId(ID.table)).toBeVisible();
  expect(await view(page)).toEqual(before);
  await dbg(page, (api) => api.send({ t: 'end' }));
  const after = (await seq(page))!;
  await expect.poll(async () => (await seq(page))! > after).toBe(true);   // the partner moves after its pause
  await page.getByTestId('btn-help').click();
  const held = await seq(page);
  await page.waitForTimeout(2000);
  expect(await seq(page)).toBe(held);                                     // and waits while a sheet is open
  await page.getByTestId('btn-leave').click();
  await page.getByTestId('btn-yes').click();
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await expect(page.getByTestId(ID.resume)).toBeVisible();
});

// Only for the bare table of step 0, whose moves are buttons `legal-<n>`: it skips itself once WS-A has replaced it.
test('a whole night on one phone can be clicked to the result', async ({ page }) => {
  await prime(page);
  await page.goto('/?seed=3');
  await page.getByTestId('btn-hotseat').click();
  await page.getByTestId('level-easy').click();
  await page.getByTestId(ID.ready).click();
  await page.getByTestId(ID.start).click();
  await expect(page.getByTestId(ID.table)).toBeVisible();
  test.skip((await page.getByTestId(/^legal-/).count()) === 0, 'the table is no longer the bare one');
  for (let i = 0; i < 500 && !(await page.getByTestId(ID.result).isVisible()); i++) {
    // the first button that goes forward: plain cards, a choice, strength, a purchase, at last the end of the turn
    await page.getByTestId(/^legal-/).filter({ hasNotText: 'take ' }).first().click();
  }
  await expect(page.getByTestId('result-title')).toBeVisible();
  await page.getByTestId(ID.again).click();
  await expect(page.getByTestId(ID.setup)).toBeVisible();
});

test('the gallery stands behind ?debug&gallery only', async ({ page }) => {
  await prime(page);
  await page.goto('/?debug&gallery');
  await expect(page.getByTestId('gallery')).toBeVisible();
  await page.goto('/?gallery');
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await expect(page.getByTestId('gallery')).toHaveCount(0);
});
