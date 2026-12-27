// First-game hints (PLAN 3.3): shown at their moments, once per device; «Не показувати» silences them; the Title brings them back.
import { expect, test, type Page } from '@playwright/test';
import { roleOf, RULES } from '../src/content/cards';
import { previewTurn } from '../src/engine/rules';
import { ROLES, type GameView } from '../src/shared/types';
import { autoUntil, dbg, ID, ready, startFromTitle, touchPage } from './helpers';

const hintsOn = async (page: Page): Promise<void> => { await dbg(page, (api) => { api.ui.hints(true); api.ui.motion(false); }); };
const jobRole = (v: GameView) => ROLES.find((role) => {
  const out = previewTurn(RULES, v, v.you, { t: 'call', role, task: null });
  return out.ok && out.preview.possible.length > 0;
});

test('each hint once; off silences; the switch on the Title brings them back', async ({ browser }) => {
  const { page, close } = await touchPage(browser);
  await startFromTitle(page, 'greedy');
  await hintsOn(page);
  await expect(page.getByTestId('tip-call')).toBeVisible();
  await page.getByTestId('btn-tip-ok').tap();
  await expect(page.getByTestId('tip-call')).toHaveCount(0);

  const v = await autoUntil(page, (x) => jobRole(x) !== undefined);
  const role = jobRole(v)!;
  await page.getByTestId('row').getByTestId(`card-${v.row.find((c) => roleOf(c) === role)!}`).tap();
  await expect(page.getByTestId('tip-job')).toBeVisible();
  await page.getByTestId('btn-tips-off').tap();
  await expect(page.getByTestId(/^tip-/)).toHaveCount(0);
  await autoUntil(page, (x) => x.turnNo > v.turnNo + 3);
  await expect(page.getByTestId(/^tip-/)).toHaveCount(0);

  await page.goto('/?debug&botdelay=0&seed=5');
  await ready(page);
  await expect(page.getByTestId('hints-toggle')).toHaveAttribute('aria-checked', 'false');
  await page.getByTestId('hints-toggle').tap();
  await page.getByTestId('btn-bot-greedy').tap();
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await hintsOn(page);
  await expect(page.getByTestId('tip-call')).toBeVisible();
  await close();
});
