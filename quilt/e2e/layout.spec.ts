// Phone layout at 360x640 (@small) and on a Pixel 7 (@portrait): no sideways scroll, targets of 44 px, the game screen fits.
import { expect, test, type Page } from '@playwright/test';
import { dbg, ID, prime } from './helpers';

async function noSideScroll(page: Page): Promise<void> {
  const w = page.viewportSize()!.width;
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(w);
}

async function targets(page: Page): Promise<void> {
  const small = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll('button, [role="button"], input'))) {
      const r = (el as HTMLElement).getBoundingClientRect();
      const st = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || st.visibility === 'hidden' || st.display === 'none') continue;
      if (r.width < 43.5 || r.height < 43.5) out.push(`${(el as HTMLElement).dataset.testid ?? el.tagName} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return out;
  });
  expect(small, 'targets under 44 px').toEqual([]);
}

async function noVerticalScroll(page: Page): Promise<void> {
  const o = await page.evaluate(() => { const g = document.querySelector('[data-testid="game-screen"]') as HTMLElement; return { s: g.scrollHeight, c: g.clientHeight }; });
  expect(o.s, 'game screen scrolls').toBeLessThanOrEqual(o.c);
}

async function inView(page: Page, id: string): Promise<void> {
  const b = (await page.getByTestId(id).boundingBox())!;
  const vp = page.viewportSize()!;
  expect(b, id).not.toBeNull();
  expect(b.x).toBeGreaterThanOrEqual(-0.5);
  expect(b.y).toBeGreaterThanOrEqual(-0.5);
  expect(b.x + b.width).toBeLessThanOrEqual(vp.width + 0.5);
  expect(b.y + b.height).toBeLessThanOrEqual(vp.height + 0.5);
}

for (const tag of ['@small', '@portrait']) {
  test.describe(`layout ${tag}`, () => {
    test(`title and how-to ${tag}`, async ({ page }) => {
      await prime(page);
      await page.goto('/?debug');
      await expect(page.getByTestId(ID.title)).toBeVisible();
      await noSideScroll(page);
      await targets(page);
      await page.getByTestId('btn-howto').click();
      await expect(page.getByTestId('howto-sheet')).toBeVisible();
      await noSideScroll(page);
      await targets(page);
    });

    test(`game: idle, placing, bonus patch, their quilt ${tag}`, async ({ page }) => {
      await prime(page);
      await page.goto('/?hotseat&debug&seed=5');
      await expect(page.getByTestId(ID.game)).toBeVisible();
      await noSideScroll(page); await targets(page); await noVerticalScroll(page);
      await inView(page, ID.pass); await inView(page, 'quilt'); await inView(page, 'market');
      const q = (await page.getByTestId('quilt').boundingBox())!;
      expect(Math.round(q.width)).toBe(Math.round(q.height));

      const piece = await dbg(page, (api) => api.view()!.offers.find((o) => o.affordable && o.fits)!.piece);
      await page.getByTestId(ID.card(piece)).click();
      await expect(page.getByTestId('ghost')).toHaveCount(1);
      await noSideScroll(page); await targets(page); await noVerticalScroll(page);
      for (const id of [ID.rotate, ID.flip, ID.cancel, ID.sew, 'preview']) await inView(page, id);
      await page.getByTestId(ID.cancel).click();

      await page.getByTestId('btn-their-quilt').click();
      await expect(page.getByTestId('their-quilt-sheet')).toBeVisible();
      await noSideScroll(page); await targets(page);
      await page.getByTestId('their-quilt-sheet-close').click();

      let pending = 0;
      for (let i = 0; i < 40 && pending === 0; i++) { await dbg(page, (api) => api.send({ t: 'pass' })); pending = await dbg(page, (api) => api.view()!.pending); }
      expect(pending).toBeGreaterThan(0);
      await noSideScroll(page); await targets(page); await noVerticalScroll(page); await inView(page, ID.sew);
    });

    test(`result ${tag}`, async ({ page }) => {
      await prime(page);
      await page.goto('/?debug&seed=3&botdelay=0&bot=greedy');
      await expect(page.getByTestId(ID.game)).toBeVisible();
      await dbg(page, (api) => api.autoPlay('greedy'));
      await expect(page.getByTestId(ID.result)).toBeVisible();
      await noSideScroll(page);
      await dbg(page, (api) => api.reveal.skip());
      await expect(page.getByTestId('final-table')).toBeVisible();
      await noSideScroll(page); await targets(page);
    });
  });
}

test('game screen has no vertical scroll at 360x560 @small', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 560 });
  await prime(page);
  await page.goto('/?hotseat&debug&seed=5');
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await noVerticalScroll(page); await noSideScroll(page); await targets(page);
  await inView(page, ID.pass);
  const piece = await dbg(page, (api) => api.view()!.offers.find((o) => o.affordable && o.fits)!.piece);
  await page.getByTestId(ID.card(piece)).click();
  await noVerticalScroll(page);
  for (const id of [ID.rotate, ID.sew, 'preview']) await inView(page, id);
});
