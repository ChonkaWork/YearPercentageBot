import { expect, test } from '@playwright/test';

test('title screen boots without console errors @mobile', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));

  const health = await page.request.get('/healthz');
  expect(health.status()).toBe(200);
  expect(await health.text()).toBe('ok');

  await page.goto('/?debug');
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await expect(page.getByTestId('stage')).toBeVisible();
  // the viewport guard / meta stays valid and there is no horizontal overflow
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
  expect(errors).toEqual([]);
});

test('path traversal is rejected by the hub', async ({ request }) => {
  for (const p of ['/..%2f..%2fpackage.json', '/%2e%2e/package.json', '/..%5cpackage.json']) {
    const res = await request.get(p);
    expect([400, 404]).toContain(res.status());
  }
});
