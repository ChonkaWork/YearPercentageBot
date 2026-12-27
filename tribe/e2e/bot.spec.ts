// A bot game from the Title by tap, to the result, with both levels (PLAN 14.3).
import { expect, test } from '@playwright/test';
import { UK } from '../src/content/theme/uk';
import { dbg, ID, phase, skipReveal, startFromTitle, touchPage } from './helpers';

test.describe.configure({ mode: 'parallel' });

for (const level of ['greedy', 'strong'] as const) {
  test(`a game against ${level} from the Title ends in a result`, async ({ browser }) => {
    const { page, close } = await touchPage(browser);
    await startFromTitle(page, level);
    expect((await dbg(page, (api) => api.state().names))[1]).toBe(level === 'greedy' ? UK.botNameGreedy : UK.botNameStrong);
    await dbg(page, (api) => api.autoPlay('greedy'));
    expect(await phase(page)).toBe('done');
    await skipReveal(page);
    await expect(page.getByTestId('result-headline')).toBeVisible();
    const r = (await dbg(page, (api) => api.view()!.result))!;
    for (const s of [0, 1] as const) await expect(page.getByTestId(`result-score-${s}`)).toHaveText(String(r.scores[s].score));
    await page.getByTestId(ID.again).tap();   // the bot is always ready for one more
    await expect(page.getByTestId(ID.game)).toBeVisible();
    await close();
  });
}
