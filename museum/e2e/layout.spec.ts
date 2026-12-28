// Every screen around the table and every help tab on a small and on an ordinary phone (docs/PLAN.md 11.3): no side scroll,
// buttons of at least 44x44, no text cut off, the main button always on the screen and nothing hidden under it. The table and
// its sheets are added when they are finished.
import { expect, test, type Page } from '@playwright/test';
import type { Scene } from '../src/engine/testkit';
import { dbg, ID, openPhone, prime, ready } from './helpers';

const LONG = 'Олександра-Марія';
const sizes = (tag: string) => (tag === '@small' ? [{ width: 360, height: 640 }, { width: 360, height: 560 }] : [{ width: 412, height: 839 }]);

/** What is wrong on the screen right now; an empty list when nothing is. */
const faults = (page: Page): Promise<string[]> => page.evaluate(() => {
  const out: string[] = [];
  const name = (el: Element): string => el.getAttribute('data-testid') ?? `${el.tagName}.${el.getAttribute('class')} «${el.textContent?.slice(0, 30)}»`;
  const root = document.querySelector('.sheet-root:last-of-type') ?? document.querySelector('main')!;
  if (document.documentElement.scrollWidth > innerWidth) out.push('the page scrolls sideways');
  for (const s of Array.from(root.querySelectorAll('.shell-scroll, .sheet-body'))) if (s.scrollWidth > s.clientWidth + 1) out.push(`${name(s)} scrolls sideways`);
  for (const el of Array.from(root.querySelectorAll('button, input'))) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && (r.width < 43.5 || r.height < 43.5)) out.push(`${name(el)} is ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('*'))) {
    if (el.closest('svg') || !Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0) continue;
    if (r.right > innerWidth + 0.5 || r.left < -0.5) out.push(`${name(el)} leaves the screen`);
    const css = getComputedStyle(el);
    if (css.display !== 'inline' && (css.overflowX !== 'visible' || el.tagName === 'BUTTON') && el.scrollWidth > el.clientWidth + 1) out.push(`${name(el)} is cut at the side`);
    if (el.tagName === 'BUTTON' && el.scrollHeight > el.clientHeight + 1) out.push(`${name(el)} is cut at the bottom`);
  }
  // the small cards of the examples hold their words
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-mini]'))) if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) out.push(`the card ${el.dataset.mini} is too small for its text`);
  return out;
});

/** The pinned button is on the screen, and the end of the page can be scrolled into view above what is pinned. */
async function pinned(page: Page, id: string, where: string): Promise<void> {
  await expect(page.getByTestId(id), `${where}: ${id}`).toBeInViewport({ ratio: 1 });
  const hidden = await page.evaluate(() => {
    const scroll = document.querySelector('.shell-scroll')!;
    scroll.scrollTo(0, scroll.scrollHeight);
    const last = scroll.lastElementChild!.getBoundingClientRect();
    const foot = document.querySelector('.shell-foot')!.getBoundingClientRect();
    scroll.scrollTo(0, 0);
    return Math.max(0, Math.round(last.bottom - foot.top));
  });
  expect(hidden, `${where}: the end of the page is under the pinned button`).toBe(0);
}

async function check(page: Page, where: string, foot?: string): Promise<void> {
  for (const size of sizes(test.info().title.includes('@small') ? '@small' : '@portrait')) {
    await page.setViewportSize(size);
    expect(await faults(page), `${where} at ${size.width}x${size.height}`).toEqual([]);
    if (foot) await pinned(page, foot, `${where} at ${size.width}x${size.height}`);
  }
}

for (const tag of ['@small', '@portrait']) {
  test(`title, help from the title, lobby ${tag}`, async ({ page }) => {
    await prime(page, LONG);
    await page.goto('/?debug');
    await ready(page);
    await expect(page.getByTestId(ID.create)).toBeEnabled();
    await expect(page.getByTestId(ID.create)).toBeInViewport({ ratio: 1 });
    await check(page, 'title');
    await page.getByTestId('btn-howto').click();
    for (const tab of ['how', 'words']) {
      await page.getByTestId(`help-${tab}`).click();
      await check(page, `help ${tab}`);
    }
    await expect(page.getByTestId('help-night')).toHaveCount(0);
    await page.getByTestId('help-sheet-close').click();
    await page.getByTestId(ID.create).click();
    await expect(page.getByTestId(ID.lobby)).toBeVisible();
    await check(page, 'lobby', 'btn-leave');
    await page.getByTestId('btn-leave').click();
  });

  test(`setup, six intros, help over a night ${tag}`, async ({ browser }) => {
    const { page, errors, close } = await openPhone(browser, LONG);
    await dbg(page, (api) => api.ui.motion(false));
    for (const night of [1, 2, 3, 4, 5, 6] as const) {
      // the four caretakers in turn: on night 3 each has an example of their own
      for (const who of night === 3 ? (['stefa', 'hnat', 'maryana', 'tymko'] as const) : (['stefa'] as const)) {
        await dbg(page, (api, o) => api.local.start('bot', { night: o.night, open: true, level: o.night === 6 ? 'hard' : 'normal', who: [o.who, o.who === 'hnat' ? 'tymko' : 'hnat'] }), { night, who });
        await check(page, `setup ${night}`, ID.ready);
        await page.getByTestId(ID.ready).click();
        await expect(page.getByTestId(ID.intro)).toBeVisible();
        if (night > 1) await expect(page.getByTestId('idea-scene')).toHaveAttribute('data-who', who);
        await check(page, `intro ${night} ${who}`, ID.start);
      }
      if (night === 1 || night === 4) {
        await page.getByTestId(ID.start).click();
        await expect(page.getByTestId(ID.table)).toBeVisible();
        await dbg(page, (api) => api.ui.open({ k: 'help' }));
        for (const tab of ['how', 'words', 'night']) {
          await page.getByTestId(`help-${tab}`).click();
          await check(page, `help ${tab} on night ${night}`);
        }
        await page.getByTestId('btn-stop').click();
        await check(page, 'confirm');
        await page.getByTestId('btn-no').click();
        await dbg(page, (api) => api.ui.open(null));
        await dbg(page, (api) => api.send({ t: 'stop' }));
        await expect(page.getByTestId(ID.setup)).toBeVisible();
      }
    }
    await dbg(page, (api) => api.local.start('hotseat', { night: 4, open: true }));
    await check(page, 'setup on one phone', ID.ready);
    expect(errors).toEqual([]);
    await close();
  });

  test(`the result, won and lost ${tag}`, async ({ browser }) => {
    const { page, errors, close } = await openPhone(browser, LONG);
    const night = async (no: 1 | 6, scene: Scene): Promise<void> => {
      await dbg(page, (api, n) => api.local.start('bot', { night: n, open: true, seed: 2 }), no);
      await page.getByTestId(ID.ready).click();
      await page.getByTestId(ID.start).click();
      await dbg(page, (api) => api.ui.motion(false));
      await dbg(page, (api, o) => api.scene(o), scene);
    };
    const end = async (where: string): Promise<void> => {
      await expect(async () => {
        const see = page.getByTestId('btn-see');
        if (await see.isVisible()) await see.click();
        await expect(page.getByTestId(ID.result)).toBeVisible({ timeout: 500 });
      }).toPass();
      await check(page, where, ID.again);
    };
    await night(6, { night: 6, roam: ['nature', 21], hands: [['mop'], []] });
    const mop = await dbg(page, (api) => api.view()!.players[0].hand[0].u);
    await dbg(page, (api, card) => api.send({ t: 'play', card, pick: 0, hall: null }), mop);
    await dbg(page, (api) => api.send({ t: 'calm', at: 'roam' }));
    await end('night 6 won');
    await night(1, { turn: 0, awake: { nature: ['boar', 0] }, mess: [8, 3, 1], events: ['draft', 'draft'] });
    await dbg(page, (api) => api.send({ t: 'end' }));
    await end('lost');
    expect(errors).toEqual([]);
    await close();
  });
}
