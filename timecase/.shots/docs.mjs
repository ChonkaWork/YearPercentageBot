import { chromium, devices } from '@playwright/test';
const OUT = process.env.OUT; const BASE = 'http://localhost:5374';
const ids = (process.argv[2] ?? '').split(',').filter(Boolean);
const dev = process.env.DEV === 'pixel7' ? { ...devices['Pixel 7'], deviceScaleFactor: 1 } : { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 };
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await browser.newContext(dev);
await ctx.addInitScript(() => { try { localStorage.setItem('timecase.docHint', '1'); } catch {} });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('console error:', m.text()); });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
for (const id of ids) {
  await page.goto(`${BASE}/src/ui/doc/dev/docs.html?id=${id}&flags=${process.env.FLAGS ?? ''}`);
  await page.waitForSelector('[data-testid=doc-page]');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/doc-${process.env.DEV === 'pixel7' ? 'p7-' : ''}${id}.png` });
  if (process.env.SEL) {
    const [z] = (process.env.ZOOM ?? '4').split(',').map(Number);
    await page.evaluate(([sel, z]) => {
      const el = document.querySelector(sel); const pg = document.querySelector('[data-testid=doc-page]').getBoundingClientRect(); const r = el.getBoundingClientRect();
      const sc = window.__timecase.ui.doc().scale;
      window.__timecase.ui.zoomTo(z, (r.left + r.width / 2 - pg.left) / sc, (r.top + r.height / 2 - pg.top) / sc);
    }, [process.env.SEL, z]);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/zoom-${id}${process.env.TAG ?? ''}.png` });
  } else if (process.env.ZOOM) {
    const [s, x, y] = process.env.ZOOM.split(',').map(Number);
    await page.evaluate(([s, x, y]) => window.__timecase.ui.zoomTo(s, x, y), [s, x, y]);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/zoom-${id}.png` });
  }
}
await browser.close();
