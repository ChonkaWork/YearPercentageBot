// Two people on one phone (PLAN 5.6): the fires swap with the turn, the mover is named, and the game ends.
import { expect, test } from '@playwright/test';
import { RULES } from '../src/content/cards';
import { shortName, UK } from '../src/content/theme/uk';
import { callMax } from '../src/engine/rules';
import { ROLES } from '../src/shared/types';
import { dbg, ID, phase, skipReveal, startFromTitle, touchPage, view } from './helpers';

test('the fires swap with the turn and the game ends', async ({ browser }) => {
  const { page, close } = await touchPage(browser);
  await startFromTitle(page, 'hotseat');
  await dbg(page, (api) => api.ui.motion(false));
  const seats = new Set<number>();
  for (let i = 0; i < 8; i++) {
    const v = (await view(page))!;
    seats.add(v.you);
    await expect(page.getByTestId('turn-chip')).toContainText(shortName(UK.hotseatNames[v.you]!));
    for (const role of ROLES) await expect(page.getByTestId(`home-${role}`)).toContainText(`до ${callMax(RULES, v.camps[v.you].home, role)}`);
    await dbg(page, (api) => api.auto('greedy'));
  }
  expect([...seats].sort()).toEqual([0, 1]);
  await dbg(page, (api) => api.autoPlay('greedy'));
  expect(await phase(page)).toBe('done');
  await skipReveal(page);
  await page.getByTestId(ID.again).tap();   // one tap restarts
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await close();
});
