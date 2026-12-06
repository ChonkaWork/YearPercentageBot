// Layout (docs/PLAN.md 13.3): no horizontal scroll, touch targets of at least 44x44, the header and the tab bar inside the viewport,
// on every screen and every sheet. @small = 360x640, @portrait = Pixel 7.
import { expect, test, type Page } from '@playwright/test';
import { bigEnough, dbg, ID, noSideScroll, openPhone, readyBoth, stepUntil, phase } from './helpers';

async function inside(p: Page, id: string): Promise<void> {
  const [box, vp] = [await p.getByTestId(id).boundingBox(), p.viewportSize()!];
  expect(box, `${id} has a box`).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(-0.5);
  expect(box!.y).toBeGreaterThanOrEqual(-0.5);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 0.5);
  expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height + 0.5);
}

async function walk(browser: import('@playwright/test').Browser, size: { width: number; height: number }): Promise<void> {
  const pa = await openPhone(browser, 'Оля', 'debug&flat', '', size);
  const pb = await openPhone(browser, 'Андрій', 'debug&flat', '', size);
  const a = pa.page;
  const b = pb.page;
  const check = async (p: Page): Promise<void> => { await noSideScroll(p); await bigEnough(p); };
  await check(a);                                                    // title
  await a.getByTestId(ID.create).click();
  await expect(a.getByTestId(ID.lobby)).toBeVisible();
  await check(a);
  const code = ((await a.getByTestId(ID.roomCode).textContent()) ?? '').trim();
  await b.getByTestId(ID.room(code)).click();
  await expect(a.getByTestId(ID.brief)).toBeVisible();
  await check(a);
  await a.getByTestId(ID.ready).scrollIntoViewIfNeeded();
  await a.getByTestId(ID.brief).evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await check(a);
  await readyBoth(a, b);
  await expect(a.getByTestId(ID.game)).toBeVisible();

  for (const p of [a, b]) {
    for (const tab of ['scene', 'clock', 'papers', 'notebook'] as const) {
      await p.getByTestId(ID.tab(tab)).click();
      await inside(p, 'game-header');
      await inside(p, ID.tab('scene'));
      await check(p);
      if (tab === 'notebook') {
        await p.getByTestId('btn-hint').scrollIntoViewIfNeeded();
        await p.getByTestId('btn-hint').click();
        await expect(p.getByTestId('hint-confirm')).toBeVisible();
        await check(p);
        await p.getByTestId('hint-confirm-no').click();
      }
    }
    await p.getByTestId(ID.tab('scene')).click();
    await expect(p.getByTestId('sync-card')).toBeVisible();
    await inside(p, 'sync-card');
    await check(p);
  }
  await dbg(a, (api) => api.send({ t: 'hands', h: 2, m: 15 }));
  await stepUntil(a, b, async () => (await dbg(a, (api) => api.view()!.available.length)) === 0 && (await dbg(b, (api) => api.view()!.available.length)) === 0);
  for (const p of [a, b]) {
    // the scene's hotspots are all there and tappable (8 in 1936, 4 in 2026)
    await p.getByTestId(ID.tab('scene')).click();
    const spots = await dbg(p, (api) => api.view()!.spots.map((x) => x.id));
    expect(spots.length).toBe((await dbg(p, (api) => api.view()!.side)) === 'past' ? 8 : 4);
    await check(p);
  }
  await stepUntil(a, b, async () => (await phase(a)) === 'final' && (await phase(b)) === 'final');
  for (const p of [a, b]) {
    await expect(p.getByTestId(ID.final)).toBeVisible();
    await check(p);
    for (const pane of ['papers', 'notebook', 'answers']) { await p.getByTestId(`final-pane-${pane}`).click(); await check(p); }
    await p.getByTestId(ID.final).evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await check(p);
  }
  await dbg(b, (api) => api.step());
  await stepUntil(a, b, async () => (await phase(a)) === 'done' && (await phase(b)) === 'done');
  for (const p of [a, b]) {
    await expect(p.getByTestId(ID.result)).toBeVisible();
    await check(p);
    for (const y of [0, 600, 1400, 100000]) { await p.getByTestId(ID.result).evaluate((el, top) => { el.scrollTop = top; }, y); await check(p); }
  }
  await pa.close();
  await pb.close();
}

test('@small every screen and sheet at 360x640', async ({ browser }) => {
  await walk(browser, { width: 360, height: 640 });
});

test('@portrait every screen and sheet at Pixel 7', async ({ browser }) => {
  await walk(browser, { width: 412, height: 915 });
});
