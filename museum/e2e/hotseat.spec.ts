// Two on one phone (docs/PLAN.md 5.4, 11.3): the cover before every turn, a card tossed over the table, and a night to its end.
import { expect, test, type Page } from '@playwright/test';
import { dbg, ID, view } from './helpers';
import { localNight, tapGlow } from './table';

/** The partner tosses their first card that needs no choice, or chooses what it needs. */
async function mateToss(page: Page): Promise<void> {
  const before = (await view(page))!;
  const mate = before.turn === 0 ? 1 : 0;
  await page.getByTestId('btn-mate-hand').click();
  const sheet = page.getByTestId('mate-hand-sheet');
  await expect(sheet).toBeVisible();
  const card = before.players[mate].hand.find((c) => c.c === 'change' || c.c === 'mop')!;
  await page.getByTestId(`mate-card-${card.u}`).click();
  await page.getByTestId('mate-toss').click();
  await expect(sheet).toHaveCount(0);
  await expect.poll(async () => (await view(page))!.players[mate].hand.some((c) => c.u === card.u)).toBe(false);
  await expect(page.getByTestId('btn-mate-hand')).toHaveText('Уже підкинуто');
}

/** Taps what glows until the phone is to be handed over, and takes it. */
async function turn(page: Page): Promise<void> {
  for (let i = 0; i < 40; i++) if ((await tapGlow(page)) === 'btn-pass') return;
  throw new Error('the turn did not end');
}

test('a night on one phone: the cover, a toss from the other side, and the end', async ({ browser }) => {
  const { page, errors, close } = await localNight(browser, { mode: 'hotseat', night: 2, seed: 2 });
  // the phone is handed to the first shift before the museum moves
  await expect(page.getByTestId('hotseat-pass')).toContainText('Передай телефон: Перша зміна');
  await page.getByTestId('btn-pass').click();
  await expect(page.getByTestId('btn-end')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('me')).toContainText('Перша зміна');
  await mateToss(page);
  await turn(page);
  await expect(page.getByTestId('hotseat-pass')).toHaveCount(0);
  await expect(page.getByTestId('btn-end')).toBeVisible({ timeout: 40_000 });
  expect((await view(page))!.turn).toBe(1);
  await expect(page.getByTestId('me')).toContainText('Друга зміна');
  await mateToss(page);
  // the rest of the night without the playback (and so without the cover)
  await dbg(page, (api) => api.ui.motion(false));
  let taps = 0;
  for (; taps < 800; taps++) if ((await tapGlow(page)) === null) break;
  await expect(page.getByTestId(ID.result)).toBeVisible();
  expect(['won', 'lost']).toContain((await view(page))!.phase);
  expect(errors).toEqual([]);
  await close();
});
