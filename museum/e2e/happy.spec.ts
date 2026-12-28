// A whole evening's first night on two phones (docs/PLAN.md 11.3): the screens and the first two turns by real taps, with
// the playback, following what the hint line says (which is what glows); the rest of the night through `autoPlay`.
import { expect, test } from '@playwright/test';
import { dbg, ID, intoIntro, phase, seatTwo, seq, view } from './helpers';
import { tapGlow } from './table';

test('create, join, set up, read the intro, win night 1 and go on to night 2', async ({ browser }) => {
  const { a, b, errors, close } = await seatTwo(browser);
  await a.getByTestId('keeper-maryana').click();
  await expect(b.getByTestId('keeper-maryana')).toContainText('Оля');
  // the other one's caretaker cannot be taken
  await b.getByTestId('keeper-maryana').click({ force: true });   // aria-disabled, yet a finger can tap it
  await expect(b.getByTestId('toast')).toHaveText('Цей персонаж уже зайнятий.');

  await a.getByTestId(ID.ready).click();
  await expect(a.getByTestId(ID.ready)).toContainText('Чекаємо, поки збереться Андрій');
  await expect(b.getByTestId('partner-ready')).toContainText('Оля');
  // a change of level takes back «На зміну!», and the one who was ready hears of it
  await b.getByTestId('level-easy').click();
  await expect(a.getByTestId(ID.ready)).toHaveText('На зміну!');
  await expect(a.getByTestId('toast')).toHaveText('Андрій змінює ніч. Глянь і натисни ще раз.');
  await intoIntro(a, b);
  await expect(a.getByTestId(ID.intro)).toContainText('Ти сьогодні Мар\'яна');
  await expect(a.getByTestId(ID.intro)).toContainText('Як іде хід');

  // the table does not move until both have pressed «Заступаємо»
  await a.getByTestId(ID.start).click();
  await expect(a.getByTestId(ID.start)).toBeDisabled();
  await expect(a.getByTestId(ID.start)).toContainText('Андрій');
  await a.waitForTimeout(800);
  for (const p of [a, b]) expect(await view(p)).toMatchObject({ phase: 'intro', turnNo: 0, seq: 1 });
  await b.getByTestId(ID.start).click();
  for (const p of [a, b]) await expect(p.getByTestId(ID.table)).toBeVisible();

  // two turns, one on each phone, by real taps
  for (const [p, other] of [[a, b], [b, a]]) {
    await expect.poll(async () => (await view(p))!.yourTurn, { timeout: 30_000 }).toBe(true);
    await expect(p.getByTestId('turn-chip')).toHaveText('Твій хід', { timeout: 30_000 });
    await expect(p.getByTestId('hint')).not.toHaveText('');
    // the other phone has nothing to tap
    await expect(other.locator('.t-glow')).toHaveCount(0);
    const taps: string[] = [];
    for (let i = 0; i < 30 && taps.at(-1) !== 'btn-end'; i++) taps.push((await tapGlow(p))!);
    expect(taps, taps.join(', ')).toContain('btn-play-all');
    expect(taps.at(-1), taps.join(', ')).toBe('btn-end');
  }
  for (const p of [a, b]) await expect.poll(async () => (await view(p))!.turnNo).toBe(3);
  expect(await seq(a)).toBe(await seq(b));

  for (const p of [a, b]) await dbg(p, (api) => api.ui.motion(false));
  await Promise.all([a, b].map((p) => dbg(p, (api) => api.autoPlay('end'))));
  for (const p of [a, b]) {
    await expect(p.getByTestId(ID.result)).toBeVisible();
    expect(await phase(p)).toBe('won');
  }
  expect(await seq(a)).toBe(await seq(b));
  expect((await view(a))!.last).toEqual((await view(b))!.last);
  const stars = await a.getByTestId('stars').getAttribute('data-stars');
  await expect(b.getByTestId('stars')).toHaveAttribute('data-stars', stars!);

  await a.getByTestId(ID.again).click();
  await b.getByTestId(ID.again).click();
  for (const p of [a, b]) {
    await expect(p.getByTestId(ID.setup)).toBeVisible();
    await expect(p.getByTestId('night-2')).toHaveAttribute('aria-pressed', 'true');
    await expect(p.getByTestId('night-2')).not.toHaveClass(/locked/);
  }
  // night 2 teaches its idea with a moving example
  await intoIntro(a, b);
  await expect(a.getByTestId('idea-scene')).toBeVisible();
  await expect(a.getByTestId(ID.intro)).toContainText('Підкинути карту');
  expect(errors.flat()).toEqual([]);
  await close();
});
