// A whole evening's first night on two phones (docs/PLAN.md 11.3). Stage 1: the screens around the table by real taps, the
// night itself through `autoPlay`; the taps on the table by what the hint line says come with the finished table.
import { expect, test } from '@playwright/test';
import { dbg, ID, intoIntro, phase, seatTwo, seq, view } from './helpers';

test('create, join, set up, read the intro, win night 1 and go on to night 2', async ({ browser }) => {
  const { a, b, errors, close } = await seatTwo(browser);
  for (const p of [a, b]) await dbg(p, (api) => api.ui.motion(false));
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
