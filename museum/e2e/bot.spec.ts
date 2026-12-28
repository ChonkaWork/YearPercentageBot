// With the partner from the game (docs/PLAN.md 8.2, 11.3): it asks for a card and gets exactly that one, and a whole night
// played by tapping what glows ends.
import { expect, test } from '@playwright/test';
import { dbg, ID, view } from './helpers';
import { localNight, setScene, still, tapGlow, uid } from './table';

test('the partner asks for a card, and that very card is tossed to it', async ({ browser }) => {
  const { page, errors, close } = await localNight(browser, { query: 'botdelay=300', night: 2 });
  await still(page);
  // its turn: no cards left, three strength, and two more would bring the boar back
  await setScene(page, { night: 2, turn: 1, awake: { nature: ['boar', 1] }, pool: { str: 3 }, hands: [['change', 'mop', 'change'], []] });
  const mop = await uid(page, 'mop');
  await expect(page.getByTestId('hint')).toHaveText(/Напарнику згодилась би твоя карта/, { timeout: 10_000 });
  await expect(page.getByTestId(`card-${mop}`)).toHaveClass(/t-glow/);
  await expect(page.locator('.hand .t-glow')).toHaveCount(1);
  // it waits
  await page.waitForTimeout(1500);
  expect((await view(page))!.turn).toBe(1);
  await page.getByTestId(`card-${mop}`).click();
  await page.getByTestId('btn-toss').click();
  await expect.poll(async () => (await view(page))!.order, { timeout: 15_000 }).toContain('boar');
  const log = (await view(page))!.log;
  expect(log.filter((e) => e.k === 'toss').map((e) => (e.k === 'toss' ? e.card.u : 0))).toEqual([mop]);
  expect(errors).toEqual([]);
  await close();
});

test('a night with the partner, played to its end by tapping what glows', async ({ browser }) => {
  const { page, errors, close } = await localNight(browser, { query: 'botdelay=0', motion: false, seed: 2 });
  let taps = 0;
  for (; taps < 600; taps++) if ((await tapGlow(page)) === null) break;
  await expect(page.getByTestId(ID.result)).toBeVisible();
  expect(taps).toBeGreaterThan(15);
  expect(await dbg(page, (api) => api.view()!.phase)).toBe('won');
  expect(errors).toEqual([]);
  await close();
});
