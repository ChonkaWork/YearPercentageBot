// The result (docs/PLAN.md 4.8, 8.4, 11.3): no toast over the headline or the buttons, and each phone leaves it by itself.
import { expect, test, type Page } from '@playwright/test';
import type { Scene } from '../src/engine/testkit';
import { dbg, ID, intoIntro, openPhone, seatTwo } from './helpers';

/** The result, also when the table holds a lost night until «Далі». */
async function toResult(page: Page): Promise<void> {
  await expect(async () => {
    const see = page.getByTestId('btn-see');
    if (await see.isVisible()) await see.click();
    await expect(page.getByTestId(ID.result)).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 30_000 });
}

/** A night against the partner on a hand-made table. */
async function onTable(page: Page, scene: Scene): Promise<void> {
  await dbg(page, (api, night) => api.local.start('bot', { night, open: true, seed: 2 }), scene.night ?? 1);
  await page.getByTestId(ID.ready).click();
  await page.getByTestId(ID.start).click();
  await expect(page.getByTestId(ID.table)).toBeVisible();
  await dbg(page, (api) => api.ui.motion(false));
  await dbg(page, (api, o) => api.scene(o), scene);
}
async function winNow(page: Page): Promise<void> {
  const mop = await dbg(page, (api) => api.view()!.players[0].hand.find((c) => c.c === 'mop')!.u);
  await dbg(page, (api, card) => api.send({ t: 'play', card, pick: 0, hall: null }), mop);
  await dbg(page, (api) => api.send({ t: 'calm', at: 'nature' }));
}
const ARMED: Scene = { awake: { nature: ['boar', 3] }, hands: [['mop'], []], mess: [0, 1, 2] };

/** Whether two things overlap on the screen. */
async function overlap(page: Page, a: string, b: string): Promise<boolean> {
  const [x, y] = [await page.getByTestId(a).first().boundingBox(), await page.getByTestId(b).first().boundingBox()];
  if (!x || !y) return false;
  return x.x < y.x + y.width && y.x < x.x + x.width && x.y < y.y + y.height && y.y < x.y + x.height;
}

test('a toast from the last moment of the night does not reach the result', async ({ browser }) => {
  const { page, errors, close } = await openPhone(browser, 'Оля', 'debug', '', { width: 360, height: 560 });
  await onTable(page, ARMED);
  await dbg(page, (api) => api.send({ t: 'buy', slot: 0 }));          // refused: a toast
  await expect(page.getByTestId('toast')).toBeVisible();
  await winNow(page);
  await toResult(page);
  await expect(page.getByTestId('toast')).toHaveCount(0);
  await expect(page.getByTestId('result-title')).toHaveText('Світає. Усе за склом!');
  await expect(page.getByTestId('stars')).toHaveAttribute('data-stars', '3');
  expect(errors).toEqual([]);
  await close();
});

test('a lost night tells how it happened, and «Ще раз» leads back to the setup', async ({ browser }) => {
  const { page, errors, close } = await openPhone(browser, 'Оля', 'debug', '', { width: 360, height: 640 });
  await onTable(page, { turn: 0, awake: { nature: ['boar', 0] }, mess: [8, 3, 1], events: ['draft', 'draft'], hands: [['mop'], []] });
  await dbg(page, (api) => api.send({ t: 'end' }));
  await toResult(page);
  await expect(page.getByTestId('result-title')).toHaveText('Зал розгромлено');
  await expect(page.getByTestId('lost-how').locator('li.fatal')).toContainText('у Природі');
  await page.getByTestId(ID.again).click();
  await expect(page.getByTestId(ID.setup)).toBeVisible();
  await expect(page.getByTestId('night-1')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
  await close();
});

test('one phone goes on, the other keeps its result; what is said over it stands under the buttons', async ({ browser }) => {
  const { a, b, errors, close } = await seatTwo(browser, { names: ['Олександра-Марія', 'Щебетунка-Довга1'], viewport: { width: 360, height: 560 } });
  for (const p of [a, b]) await dbg(p, (api) => api.ui.motion(false));
  await intoIntro(a, b, 'easy');
  await a.getByTestId(ID.start).click();
  await b.getByTestId(ID.start).click();
  await Promise.all([a, b].map((p) => dbg(p, (api) => api.autoPlay('end'))));
  for (const p of [a, b]) await toResult(p);

  await a.getByTestId(ID.again).click();
  await expect(a.getByTestId(ID.setup)).toBeVisible();
  await expect(b.getByTestId(ID.result)).toBeVisible();
  for (const seat of [0, 1]) await expect(b.getByTestId(`player-name-${seat}`)).toHaveText(['Олександра-Марія', 'Щебетунка-Довга1'][seat]);

  // the partner's phone goes away while the result is still read
  await dbg(a, (api) => api.net.cut(4000));
  await expect(b.getByTestId('toast')).toContainText('зникає зі зв\'язку');
  for (const id of ['result-title', ID.again, 'btn-to-title']) expect(await overlap(b, 'toast', id), `the toast covers ${id}`).toBe(false);
  // and nothing stays for good
  await expect(b.getByTestId('toast')).toHaveCount(0, { timeout: 10_000 });

  await b.getByTestId(ID.again).click();
  await expect(b.getByTestId(ID.setup)).toBeVisible();
  expect(errors.flat()).toEqual([]);
  await close();
});
