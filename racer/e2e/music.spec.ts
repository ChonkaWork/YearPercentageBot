import { expect, test } from '@playwright/test';
import { freshStart, startFirstRace } from './helpers';

test('menu music is requested and served as audio/mpeg', async ({ page }) => {
  const menu = page.waitForResponse((r) => r.url().includes('music/menu.mp3'));
  await freshStart(page);
  await page.getByTestId('title-screen').click();
  const res = await menu;
  expect([200, 206]).toContain(res.status());
  expect(res.headers()['content-type']).toBe('audio/mpeg');
});

test('starting a solo race requests the region track', async ({ page }) => {
  await freshStart(page);
  await page.getByTestId('title-screen').click();
  const region = page.waitForResponse((r) => /music\/saltglass\.mp3/.test(r.url()));
  await startFirstRace(page);
  const res = await region;
  expect([200, 206]).toContain(res.status());
});

test('hub honours byte ranges', async ({ request }) => {
  const r = await request.get('/music/menu.mp3', { headers: { Range: 'bytes=0-99' } });
  expect(r.status()).toBe(206);
  expect((await r.body()).length).toBe(100);
  expect(r.headers()['accept-ranges']).toBe('bytes');
});
