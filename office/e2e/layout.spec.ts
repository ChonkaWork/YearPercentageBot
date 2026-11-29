// Layout checks on the fixtures (docs/PLAN.md 11.3): no horizontal scroll, the ready button on screen, no overlapping tiles, text of at least 11 px.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const FIXTURES: { name: string; screen: string; ready?: boolean; rows?: string }[] = [
  { name: 'recruit-early', screen: 'game-screen', ready: true, rows: '[data-testid=board-row]' },
  { name: 'recruit-full', screen: 'game-screen', ready: true, rows: '[data-testid=board-row]' },
  { name: 'bonus', screen: 'bonus-sheet' },
  { name: 'battle-mid', screen: 'battle-screen', rows: '[data-testid=battle-row-me], [data-testid=battle-row-opp]' },
  { name: 'battle-end', screen: 'battle-screen', rows: '[data-testid=battle-row-me], [data-testid=battle-row-opp]' },
  { name: 'result', screen: 'result-screen' },
];

async function checks(page: Page, f: (typeof FIXTURES)[number]): Promise<void> {
  const vp = page.viewportSize()!;
  const scrollW = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth));
  expect(scrollW, 'no horizontal scroll').toBeLessThanOrEqual(vp.width);
  if (f.ready) {
    const box = (await page.getByTestId('btn-ready').boundingBox())!;
    expect(box.y + box.height, 'ready button inside the viewport').toBeLessThanOrEqual(vp.height);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
  }
  if (f.rows) {
    const overlaps = await page.evaluate((sel) => {
      const out: string[] = [];
      document.querySelectorAll(sel).forEach((row) => {
        const rects = Array.from(row.querySelectorAll('.tile:not(.empty)')).map((t) => t.getBoundingClientRect());
        for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i], b = rects[j];
          const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (w > 1 && h > 1) out.push(`${i}/${j}`);
        }
      });
      return out;
    }, f.rows);
    expect(overlaps, 'board tiles overlap').toEqual([]);
  }
  const small = await page.evaluate(() => {
    const bad: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = (n.textContent ?? '').trim();
      const el = n.parentElement;
      if (!text || !el) continue;
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || st.visibility === 'hidden' || st.display === 'none') continue;
      if (parseFloat(st.fontSize) < 11) bad.push(`${text.slice(0, 20)} ${st.fontSize}`);
    }
    return bad;
  });
  expect(small, 'text under 11 px').toEqual([]);
  const tiny = await page.evaluate(() => {
    const bad: string[] = [];
    document.querySelectorAll('.btn, .iconbtn, .shredbtn, .oppchip, .spd').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if (r.height < 43.5 || r.width < 43.5) bad.push(`${(el.textContent ?? '').trim().slice(0, 16) || el.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
    });
    return bad;
  });
  expect(tiny, 'touch targets under 44 px').toEqual([]);
}

for (const f of FIXTURES) {
  test(`layout ${f.name} @small @portrait`, async ({ page }) => {
    await page.goto(`/?debug&fixture=${f.name}`);
    await expect(page.getByTestId(f.screen)).toBeVisible();
    await page.waitForTimeout(400);
    await checks(page, f);
  });
}

test('layout title and setup @small @portrait', async ({ page }) => {
  await page.goto('/?debug');
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await checks(page, { name: 'title', screen: 'title-screen' });
  await page.goto('/?debug&fixture=setup');
  await expect(page.getByTestId('setup-screen')).toBeVisible();
  await checks(page, { name: 'setup', screen: 'setup-screen' });
});
