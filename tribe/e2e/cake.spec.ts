// The honey cake (PLAN 5.2), in a hot-seat game: the panel, a guest, the confirm; the person is at the other fire.
import { expect, test } from '@playwright/test';
import { roleOf } from '../src/content/cards';
import { whoIsLured } from '../src/engine/rules';
import type { GameView } from '../src/shared/types';
import { autoUntil, dbg, startFromTitle, touchPage, view } from './helpers';

const cakeFor = (v: GameView): boolean => v.row.some((c) => roleOf(c) === null) && v.camps[v.you === 0 ? 1 : 0].home.length > 0;

test('a cake takes the neighbour’s newest of a craft', async ({ browser }) => {
  const { page, close } = await touchPage(browser);
  await startFromTitle(page, 'hotseat');
  await dbg(page, (api) => api.ui.motion(false));
  const v = await autoUntil(page, cakeFor);
  const theirs = v.camps[v.you === 0 ? 1 : 0].home;
  const cake = v.row.find((c) => roleOf(c) === null)!;
  const role = roleOf(theirs.at(-1)!)!;
  const guest = whoIsLured(theirs, role)!;
  await page.getByTestId('row').getByTestId(`card-${cake}`).tap();
  await expect(page.getByTestId('lure-panel')).toBeVisible();
  await page.getByTestId(`lure-${role}`).tap();
  await page.getByTestId('btn-confirm').tap();
  await expect.poll(async () => (await view(page))!.camps[v.you].home.includes(guest) || (await view(page))!.row.includes(guest)).toBe(true);
  expect((await view(page))!.camps[v.you === 0 ? 1 : 0].home).not.toContain(guest);
  await close();
});
