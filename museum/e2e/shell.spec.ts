// The screens around the table together with the table and its playback (docs/PLAN.md 4.9, 6, 8.4): toasts, the banner of a
// cut link, the moment after the intro, the help and the ways out, the result after a won night.
import { expect, test, type Page } from '@playwright/test';
import { bothBack, dbg, ID, intoIntro, openPhone, seatTwo, seq, view } from './helpers';
import { localNight, setScene, still, uid } from './table';

const SMALL = { width: 360, height: 640 };

/**
 * From now on every toast is recorded with what it lies over, once it has slid into its place: any button, the meters of the
 * halls, the danger stage.
 */
async function watchToasts(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { toasts: Record<string, string[]> };
    w.toasts = {};
    const since = new Map<Element, number>();
    setInterval(() => {
      for (const t of Array.from(document.querySelectorAll('[data-testid=toast]'))) {
        if (!since.has(t)) since.set(t, performance.now());
        if (performance.now() - since.get(t)! < 500) continue;
        const a = t.getBoundingClientRect();
        const over = Array.from(document.querySelectorAll('button, [data-testid^=mess-], [data-testid=danger-stage], .hall-head'))
          .filter((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && !t.contains(el) && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1; })
          .map((el) => el.getAttribute('data-testid') ?? el.getAttribute('class')!);
        w.toasts[t.textContent!] = [...new Set([...(w.toasts[t.textContent!] ?? []), ...over])];
      }
    }, 60);
  });
}
const toasts = (page: Page): Promise<Record<string, string[]>> => page.evaluate(() => (window as unknown as { toasts: Record<string, string[]> }).toasts);
/** Waits until a toast with these words has stood in its place, and says what it covered. */
async function covered(page: Page, words: RegExp): Promise<string[]> {
  await expect.poll(async () => Object.keys(await toasts(page)).some((k) => words.test(k)), { timeout: 30_000 }).toBe(true);
  return Object.entries(await toasts(page)).find(([k]) => words.test(k))![1];
}

test('dawn, the deep night and a hall in danger are said over the top bar; my turn hops and buzzes instead', async ({ browser }) => {
  const { page, errors, close } = await localNight(browser, { query: 'botdelay=200', viewport: SMALL });
  await still(page);
  await page.evaluate(() => {
    const w = window as unknown as { buzz: number[] };
    w.buzz = [];
    navigator.vibrate = (p) => { w.buzz.push(Number(p)); return true; };
  });
  await watchToasts(page);
  // the partner's turn; with its end comes turn 43 (dawn), the events have run out, and the boar threatens a full hall
  await setScene(page, { turn: 1, turnNo: 42, events: [], awake: { nature: ['boar', 0] }, mess: [6, 1, 1], hands: [[], []] });
  for (const words of [/Глибока ніч/, /Скоро світанок/, /тут уже небезпечно/]) expect(await covered(page, words), `${words}`).toEqual([]);
  expect(Object.keys(await toasts(page))).not.toContain('Твій хід');
  await expect(page.getByTestId('turn-chip')).toHaveText('Твій хід');
  await expect(page.getByTestId('turn-chip')).toHaveCSS('animation-name', 'chip-hop');
  expect(await page.evaluate(() => (window as unknown as { buzz: number[] }).buzz)).toContain(30);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.getByTestId('turn-chip')).toHaveCSS('animation-name', 'none');
  expect(errors).toEqual([]);
  await close();
});

test('a lost partner is said on the table, also with a long name, and covers no button and no stage', async ({ browser }) => {
  const { a, b, errors, close } = await seatTwo(browser, { names: ['Олександра-Марія', 'Щебетунка-Довга1'], viewport: SMALL });
  await intoIntro(a, b, 'easy');
  await a.getByTestId(ID.start).click();
  await b.getByTestId(ID.start).click();
  await expect(a.getByTestId('btn-end')).toBeVisible({ timeout: 30_000 });
  await watchToasts(a);
  await dbg(b, (api) => api.net.cut(5000));
  expect(await covered(a, /зникає зі зв'язку/)).toEqual([]);
  expect(await covered(a, /знову тут/)).toEqual([]);
  // the partner goes away while the museum moves: the toast must not lie on the stage
  await a.getByTestId('btn-end').click();
  if (await a.getByTestId('btn-end').filter({ hasText: 'Усе одно' }).isVisible()) await a.getByTestId('btn-end').click();
  await expect(a.getByTestId('danger-stage')).toBeVisible({ timeout: 30_000 });
  await watchToasts(a);
  await dbg(b, (api) => api.net.cut(3000));
  expect(await covered(a, /зникає зі зв'язку/)).toEqual([]);
  expect(errors.flat()).toEqual([]);
  await close();
});

test('while the link is down the banner stands over the table and the table takes no input', async ({ browser }) => {
  const { a, b, errors, close } = await seatTwo(browser, { viewport: SMALL });
  await intoIntro(a, b, 'easy');
  await a.getByTestId(ID.start).click();
  await b.getByTestId(ID.start).click();
  await expect(a.getByTestId('btn-end')).toBeVisible({ timeout: 30_000 });
  const before = (await seq(a))!;
  await dbg(a, (api) => api.net.cut(6000));
  await expect(a.getByTestId(ID.banner)).toBeVisible();
  const over = await a.evaluate(() => {
    const banner = document.querySelector('[data-testid=net-banner]')!.getBoundingClientRect();
    return Array.from(document.querySelectorAll('main button, [data-testid^=mess-]')).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.left < banner.right && banner.left < r.right && r.top < banner.bottom && banner.top < r.bottom;
    }).map((el) => el.getAttribute('data-testid'));
  });
  expect(over).toEqual([]);
  for (const id of ['btn-play-all', 'btn-end']) {
    await a.getByTestId(id).click({ force: true });
    await expect(a.getByTestId('hint')).toHaveText('Зв\'язок зник. Повертаємось…');
  }
  await a.getByTestId('hand').locator('button').first().click();
  await expect(a.getByTestId('hint')).toHaveText('Зв\'язок зник. Повертаємось…');
  await bothBack(a, b);
  await expect(a.getByTestId(ID.banner)).toHaveCount(0);
  // nothing that was tapped meanwhile has happened
  expect(await seq(a)).toBe(before);
  await a.getByTestId('btn-play-all').click();
  await expect.poll(() => seq(a)).toBeGreaterThan(before);
  expect(errors.flat()).toEqual([]);
  await close();
});

test('after the intro the table stands for a moment before the museum moves', async ({ browser }) => {
  const { page, errors, close } = await openPhone(browser, 'Оля', 'debug&botdelay=0');
  await page.getByTestId('btn-bot').click();
  await page.getByTestId(ID.ready).click();
  await expect(page.getByTestId(ID.intro)).toBeVisible();
  await page.evaluate(() => {
    const w = window as unknown as { at: { table?: number; moves?: number; first?: string } };
    w.at = {};
    new MutationObserver(() => {
      const table = document.querySelector<HTMLElement>('[data-testid=table-screen]');
      if (!table) return;
      if (w.at.table === undefined) { w.at.table = performance.now(); w.at.first = table.dataset.playing; }
      if (table.dataset.playing && w.at.moves === undefined) w.at.moves = performance.now();
    }).observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  await page.getByTestId(ID.start).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { at: { moves?: number } }).at.moves), { timeout: 15_000 }).toBeTruthy();
  const at = await page.evaluate(() => (window as unknown as { at: { table: number; moves: number; first: string } }).at);
  expect(at.first, 'the table appears still').toBe('');
  // 300 ms after the snapshot; the table is drawn a moment after that, so a little less is seen here
  expect(at.moves - at.table).toBeGreaterThan(150);
  expect(errors).toEqual([]);
  await close();
});

test('help and the ways out from the table: the playback waits, the back gesture does not leave', async ({ browser }) => {
  const { page, errors, close } = await localNight(browser, { viewport: SMALL });
  await still(page);
  await setScene(page, { turn: 0, awake: { nature: ['boar', 0] }, mess: [1, 1, 1], events: ['draft'], hands: [[], []] });
  await page.getByTestId('btn-end').click();
  const stage = page.getByTestId('danger-stage');
  await expect(stage).toHaveAttribute('data-step', 'event', { timeout: 10_000 });
  await page.getByTestId('btn-help').click();
  await expect(page.getByTestId('help-sheet')).toBeVisible();
  await page.waitForTimeout(3500);
  await expect(stage).toHaveAttribute('data-step', 'event');
  await page.getByTestId('help-sheet-close').click();
  await expect(stage).toHaveCount(0, { timeout: 30_000 });

  // the back gesture at the table opens the help, and a second one closes it again
  await page.goBack();
  await expect(page.getByTestId('help-sheet')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('help-sheet')).toHaveCount(0);
  await expect(page.getByTestId(ID.table)).toBeVisible();

  await page.getByTestId('btn-help').click();
  await page.getByTestId('btn-stop').click();
  await page.getByTestId('btn-yes').click();
  await expect(page.getByTestId(ID.setup)).toBeVisible();
  await page.getByTestId(ID.ready).click();
  await page.getByTestId(ID.start).click();
  await expect(page.getByTestId(ID.table)).toBeVisible();
  await page.getByTestId('btn-help').click();
  await page.getByTestId('btn-leave').click();
  await page.getByTestId('btn-yes').click();
  await expect(page.getByTestId(ID.title)).toBeVisible();
  expect(errors).toEqual([]);
  await close();
});

test('a won night: the last step is seen, then the result, with nothing lying over it', async ({ browser }) => {
  const { page, errors, close } = await localNight(browser, { query: 'botdelay=0', viewport: SMALL });
  await still(page);
  await setScene(page, { awake: { nature: ['boar', 3] }, mess: [0, 1, 2], hands: [['mop'], []] });
  await page.evaluate(() => {
    const w = window as unknown as { at: { won?: number; result?: number } };
    w.at = {};
    new MutationObserver(() => {
      if (document.querySelector('[data-testid=table-screen][data-playing=won]')) w.at.won ??= performance.now();
      if (document.querySelector('[data-testid=result-screen]')) w.at.result ??= performance.now();
    }).observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  await page.getByTestId(`card-${await uid(page, 'mop')}`).waitFor();
  await page.getByTestId('btn-play-all').click();
  await page.getByTestId('exhibit-nature').click();
  await expect(page.getByTestId(ID.result)).toBeVisible({ timeout: 20_000 });
  const at = await page.evaluate(() => (window as unknown as { at: { won: number; result: number } }).at);
  expect(at.result - at.won).toBeGreaterThan(800);
  await expect(page.getByTestId('toast')).toHaveCount(0);
  await expect(page.getByTestId('result-title')).toHaveText('Світає. Усе за склом!');
  expect((await view(page))!.phase).toBe('won');
  expect(errors).toEqual([]);
  await close();
});
