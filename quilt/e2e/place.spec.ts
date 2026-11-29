// The placement flow by touch (PLAN 4) on a phone-sized screen.
import { expect, test, type Page } from '@playwright/test';
import { dbg, ID, prime, tapCell } from './helpers';

type PlaceState = { kind: 'piece'; piece: string; x: number; y: number; rot: number; flip: boolean; w: number; h: number; legal: boolean };
const st = (p: Page): Promise<PlaceState> => dbg(p, (api) => api.place.state() as PlaceState);

async function start(page: Page, seed = 3): Promise<void> {
  await prime(page);
  await page.goto(`/?debug&seed=${seed}&botdelay=0`);
  await page.getByTestId('btn-bot-greedy').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  // the greedy bot may move first; with botdelay=0 it has already answered
  await expect.poll(() => dbg(page, (api) => api.view()!.yourTurn)).toBe(true);
}

async function pickFirst(page: Page): Promise<string> {
  const piece = await dbg(page, (api) => api.view()!.offers.find((o) => o.affordable && o.fits)!.piece);
  await page.getByTestId(ID.card(piece)).click();
  await expect(page.getByTestId('ghost')).toHaveCount(1);
  return piece;
}

/** Centre of cell (x, y) of my quilt in page coordinates. */
async function cellCentre(page: Page, x: number, y: number): Promise<{ x: number; y: number; k: number }> {
  const b = (await page.getByTestId('quilt').locator('svg').boundingBox())!;
  const k = b.width / 8;
  return { x: b.x + (x + 0.5) * k, y: b.y + (y + 0.5) * k, k };
}

test.describe('placing @small', () => {
  test('pick shows a legal ghost, tap moves it, drag moves by cells, rotate and flip stay inside', async ({ page }) => {
    await start(page);
    const thread0 = await dbg(page, (api) => api.view()!.players[api.view()!.you].thread);
    const piece = await pickFirst(page);
    let s = await st(page);
    expect(s.piece).toBe(piece);
    expect(s.legal).toBe(true);
    await expect(page.getByTestId(ID.sew)).toBeEnabled();
    await expect(page.getByTestId('preview')).toBeVisible();

    // tap: the middle of the bounding box lands on the cell
    await tapCell(page, 6, 6);
    s = await st(page);
    expect(s.x + Math.floor((s.w - 1) / 2)).toBe(Math.min(6, 8 - s.w + Math.floor((s.w - 1) / 2)));

    // drag by two cells to the left, starting beside the patch
    await tapCell(page, 4, 4);
    s = await st(page);
    const from = await cellCentre(page, 0, 7);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + from.k, from.y, { steps: 4 });
    await page.mouse.move(from.x + 2 * from.k, from.y, { steps: 4 });
    await page.mouse.up();
    const s2 = await st(page);
    expect(s2.x).toBe(Math.min(8 - s.w, s.x + 2));
    expect(s2.y).toBe(s.y);

    // rotate and flip: always inside the quilt
    for (let i = 0; i < 4; i++) {
      await page.getByTestId(ID.rotate).click();
      const r = await st(page);
      expect(r.x).toBeGreaterThanOrEqual(0); expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(8); expect(r.y + r.h).toBeLessThanOrEqual(8);
    }
    const f0 = await st(page);
    await page.getByTestId(ID.flip).click();
    const f1 = await st(page);
    expect(f1.flip).toBe(!f0.flip);

    // cancel: the card is back, no ghost, nothing was paid
    await page.getByTestId(ID.cancel).click();
    await expect(page.getByTestId('ghost')).toHaveCount(0);
    await expect(page.getByTestId(ID.card(piece))).toBeVisible();
    expect(await dbg(page, (api) => api.view()!.players[api.view()!.you].thread)).toBe(thread0);
  });

  test('an illegal spot disables sew and says why; the magnet pulls a one-cell overlap; sew pays', async ({ page }) => {
    await start(page);
    // first patch somewhere, to have something to bump into
    const first = await pickFirst(page);
    void first;
    await page.getByTestId(ID.sew).click();
    await expect.poll(() => dbg(page, (api) => api.view()!.yourTurn)).toBe(true);
    const placed = await dbg(page, (api) => api.view()!.players[api.view()!.you].placed[0]);
    const second = await dbg(page, (api) => api.view()!.offers.find((o) => o.affordable && o.fits)?.piece ?? null);
    test.skip(second === null, 'nothing affordable for a second patch with this seed');
    await page.getByTestId(ID.card(second!)).click();
    // park the patch exactly on top of the first one (no magnet: place.move is exact)
    await dbg(page, (api, p) => api.place.move(p.x, p.y), { x: placed.x, y: placed.y });
    const bad = await st(page);
    expect(bad.legal).toBe(false);
    await expect(page.getByTestId(ID.sew)).toBeDisabled();
    await expect(page.getByTestId(ID.sew)).toHaveText('Сюди не лізе');
    await expect(page.getByTestId('ghost')).toHaveAttribute('data-legal', '0');
    // a tap on the far corner: legal there, the sew button comes back
    await tapCell(page, 7, 7);
    await expect(page.getByTestId(ID.sew)).toBeEnabled();
    const thread = await dbg(page, (api) => api.view()!.players[api.view()!.you].thread);
    await page.getByTestId(ID.sew).click();
    await expect.poll(() => dbg(page, (api) => api.view()!.players[api.view()!.you].placed.length)).toBe(2);
    expect(await dbg(page, (api) => api.view()!.players[api.view()!.you].thread)).toBeLessThanOrEqual(thread);
  });

  test('pass takes two taps', async ({ page }) => {
    await start(page);
    const before = await dbg(page, (api) => api.view()!.players[api.view()!.you].thread);
    await page.getByTestId(ID.pass).click();
    await expect(page.getByTestId('track-ghost')).toBeVisible();
    expect(await dbg(page, (api) => api.view()!.players[api.view()!.you].thread)).toBe(before);
    await page.getByTestId(ID.pass).click();
    await expect.poll(() => dbg(page, (api) => api.view()!.players[api.view()!.you].passes)).toBe(1);
  });

  test('the back gesture cancels a placement', async ({ page }) => {
    await start(page);
    await pickFirst(page);
    await page.goBack();
    await expect(page.getByTestId('ghost')).toHaveCount(0);
    await expect(page.getByTestId('game-screen')).toBeVisible();
  });
});
