// Every screen, sheet and help tab on a small and on an ordinary phone (docs/PLAN.md 11.3): no side scroll, buttons of at
// least 44x44, no text cut off, the main button always on the screen and nothing hidden under it, and the table on the screen
// as a whole, also with a full hand and long names.
import { expect, test, type Page } from '@playwright/test';
import type { Scene } from '../src/engine/testkit';
import { dbg, ID, intoIntro, openPhone, prime, ready, seatTwo } from './helpers';
import { localNight, setScene, still } from './table';

const LONG = 'Олександра-Марія';
const sizes = (tag: string) => (tag === '@small' ? [{ width: 360, height: 640 }, { width: 360, height: 560 }] : [{ width: 412, height: 839 }]);

/** What is wrong on the screen right now; an empty list when nothing is. */
const faults = (page: Page): Promise<string[]> => page.evaluate(() => {
  const out: string[] = [];
  const name = (el: Element): string => el.getAttribute('data-testid') ?? `${el.tagName}.${el.getAttribute('class')} «${el.textContent?.slice(0, 30)}»`;
  const root = document.querySelector('.pass') ?? document.querySelector('.sheet-root:last-of-type') ?? document.querySelector('main')!;
  if (document.documentElement.scrollWidth > innerWidth) out.push('the page scrolls sideways');
  for (const s of Array.from(root.querySelectorAll('.shell-scroll, .sheet-body'))) if (s.scrollWidth > s.clientWidth + 1) out.push(`${name(s)} scrolls sideways`);
  for (const el of Array.from(root.querySelectorAll('button, input'))) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && (r.width < 43.5 || r.height < 43.5)) out.push(`${name(el)} is ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('*'))) {
    if (el.closest('svg, .sr') || !Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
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

/** The table takes the screen and no more: nothing to scroll, nothing outside it, and no words spilling out of their box. */
const tableFaults = async (page: Page): Promise<string[]> => [...await faults(page), ...await page.evaluate(() => {
  const out: string[] = [];
  const name = (el: Element): string => el.getAttribute('data-testid') ?? `${el.tagName}.${el.getAttribute('class')} «${el.textContent?.slice(0, 30)}»`;
  if (document.documentElement.scrollHeight > innerHeight) out.push('the page scrolls down');
  const table = document.querySelector('main.table')!;
  if (table.scrollHeight > table.clientHeight + 1) out.push(`the table is ${table.scrollHeight - table.clientHeight}px too high`);
  for (const el of Array.from(table.querySelectorAll('button'))) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && (r.bottom > innerHeight + 0.5 || r.top < -0.5)) out.push(`${name(el)} is off the screen`);
  }
  const words = (el: Element): DOMRect[] => Array.from(el.childNodes).filter((n) => n.nodeType === 3 && n.textContent!.trim())
    .flatMap((n) => { const range = document.createRange(); range.selectNodeContents(n); return Array.from(range.getClientRects()); });
  for (const box of Array.from(table.querySelectorAll('.card, .ex-card, .act, .half, .hint, .stage, .chip, .count, .roam, .bubble'))) {
    const b = box.getBoundingClientRect();
    if (b.width === 0 || box.closest('.low.staged .store, .low.staged .people')) continue;
    for (const el of [box, ...Array.from(box.querySelectorAll('*'))]) {
      if (el.closest('svg, .sr')) continue;
      if (words(el).some((r) => r.width > 0 && (r.left < b.left - 1.5 || r.right > b.right + 1.5 || r.top < b.top - 2 || r.bottom > b.bottom + 2))) out.push(`words of ${name(el)} spill out of ${name(box)}`);
    }
  }
  // in an overlapped hand the next card covers none of the words
  const hand = Array.from(table.querySelectorAll('[data-testid=hand] > button'));
  for (let i = 0; i + 1 < hand.length; i++) {
    // a chosen card stands in front, in its full width
    if (hand[i].classList.contains('chosen') || hand[i + 1].classList.contains('chosen')) continue;
    const edge = hand[i + 1].getBoundingClientRect().left;
    for (const el of Array.from(hand[i].querySelectorAll('*'))) {
      if (!el.closest('svg') && words(el).some((r) => r.right > edge + 1.5)) out.push(`words of ${name(el)} on ${name(hand[i])} are under the next card`);
    }
  }
  return out;
})];

async function checkTable(page: Page, where: string): Promise<void> {
  for (const size of sizes(test.info().title.includes('@small') ? '@small' : '@portrait')) {
    await page.setViewportSize(size);
    await expect.poll(() => tableFaults(page), { message: `${where} at ${size.width}x${size.height}`, timeout: 5000 }).toEqual([]);
  }
}

const FULL: Scene = {
  night: 6, level: 'hard', mess: [8, 5, 7], turnNo: 41, roam: ['home', 9],
  awake: { nature: ['bear', 5], antiq: ['portrait', 6], home: ['featherbed', 3] }, pool: { coins: 12, str: 9 },
  aides: [['cat', 'piggy', 'record'], ['cat', 'piggy', 'record']], pep: [1, 2],
  open: ['coffee', 'sandwich', 'ledger', 'cat'],
};

for (const tag of ['@small', '@portrait']) {
  test(`the table with a full hand, its sheets and the museum's part ${tag}`, async ({ browser }) => {
    test.setTimeout(150_000);
    const { page, errors, close } = await localNight(browser, { name: LONG, query: 'botdelay=0', night: 6, scene: { ...FULL, hands: [['rag', 'knife', 'coffee', 'sandwich', 'ledger', 'dustpan', 'vacuum'], ['mop', 'change', 'tea', 'radio', 'note']] } });
    await still(page);
    await checkTable(page, '7 cards');
    for (const [c, where] of [['rag', 'a card that asks for a hall'], ['knife', 'a card with «або»']]) {
      const u = await dbg(page, (api, id) => api.view()!.players[0].hand.find((x) => x.c === id)!.u, c);
      await dbg(page, (api, n) => api.ui.choose(`card-${n}`), u);
      await checkTable(page, where);
      await dbg(page, (api) => api.ui.choose(null));
    }
    await dbg(page, (api) => api.ui.choose('store-0'));
    await checkTable(page, 'a purchase');
    await dbg(page, (api) => api.ui.choose(null));
    const sheets: [string, Parameters<Parameters<typeof dbg>[1]>[1]][] = [
      ['exhibit-sheet', { k: 'exhibit', at: 'nature' }], ['card-sheet', { k: 'card', c: 'ledger' }], ['hall-sheet', { k: 'hall', hall: 'antiq' }],
      ['person-sheet', { k: 'person', seat: 0 }], ['person-sheet', { k: 'person', seat: 1 }], ['log-sheet', { k: 'log' }],
    ];
    for (const [id, sheet] of sheets) {
      await dbg(page, (api, o) => api.ui.open(o as never), sheet);
      await expect(page.getByTestId(id)).toBeVisible();
      await check(page, `${id} ${JSON.stringify(sheet)}`);
      await dbg(page, (api) => api.ui.open(null));
    }
    await setScene(page, { ...FULL, hands: [['rag', 'knife', 'coffee', 'sandwich', 'ledger', 'dustpan', 'vacuum', 'torch'], []] });
    await still(page);
    await checkTable(page, '8 cards');
    // the museum's part, with the longest of its sentences, up to the lost night
    await setScene(page, { ...FULL, hands: [[], []], events: ['draft'], mess: [8, 8, 8] });
    await still(page);
    await dbg(page, (api) => api.ui.motion(true));
    await dbg(page, (api) => api.send({ t: 'end' }));
    await expect(page.getByTestId('danger-stage')).toBeVisible();
    for (let i = 0; i < 30; i++) {
      if (await page.getByTestId('btn-see').isVisible()) break;
      expect(await faults(page), `stage ${i}`).toEqual([]);
      await page.waitForTimeout(400);
    }
    await expect(page.getByTestId('btn-see')).toBeVisible({ timeout: 30_000 });
    await checkTable(page, 'a lost night');
    expect(errors).toEqual([]);
    await close();
  });

  test(`the table with 16-character names, and one phone's cover and sheet ${tag}`, async ({ browser }) => {
    const first = sizes(tag)[0];
    const two = await seatTwo(browser, { names: [LONG, 'Щебетунка-Довга1'], viewport: first });
    await intoIntro(two.a, two.b, 'easy');
    await two.a.getByTestId(ID.start).click();
    await two.b.getByTestId(ID.start).click();
    for (const p of [two.a, two.b]) {
      await expect(p.getByTestId(ID.table)).toBeVisible();
      await expect(p.getByTestId('btn-skip')).toHaveCount(0, { timeout: 40_000 });
      await checkTable(p, 'two phones');
    }
    expect(two.errors.flat()).toEqual([]);
    await two.close();

    const { page, errors, close } = await localNight(browser, { mode: 'hotseat', night: 2, viewport: first });
    await expect(page.getByTestId('hotseat-pass')).toBeVisible();
    await check(page, 'the cover');
    await page.getByTestId('btn-pass').click();
    await expect(page.getByTestId('btn-mate-hand')).toBeVisible({ timeout: 40_000 });
    await checkTable(page, 'one phone');
    await page.getByTestId('btn-mate-hand').click();
    await expect(page.getByTestId('mate-hand-sheet')).toBeVisible();
    await check(page, 'the partner\'s cards');
    await page.locator('[data-testid^=mate-card-]').first().click();
    await check(page, 'the partner\'s card chosen');
    expect(errors).toEqual([]);
    await close();
  });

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
    // the code is by chance: the widest letters it can have must fit too
    for (const code of ['WWWW', 'MMMM']) {
      await page.getByTestId(ID.roomCode).evaluate((el, text) => { el.textContent = text; }, code);
      await check(page, `lobby with the code ${code}`);
      const card = (await page.getByTestId(ID.roomCode).evaluate((el) => [el.getBoundingClientRect().width, el.scrollWidth, el.parentElement!.clientWidth]));
      expect(card[1], `${code} is wider than its card`).toBeLessThanOrEqual(card[2]);
    }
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
