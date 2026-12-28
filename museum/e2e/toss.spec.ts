// Night 2 on two phones (docs/PLAN.md 11.3): a card is tossed from the other phone by real taps, the one on turn hears of it,
// and the one who gave it has four cards in their next turn.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { needsChoice } from '../src/content/cards';
import { newCampaign, withResult } from '../src/content/nights';
import { dbg, ID, intoIntro, seatTwo, startOwnHub, view } from './helpers';

const PORT = Number(process.env.E2E_PORT ?? 4305) + 3;   // a hub of this spec's own
const MATE = 'Щебетунка-Довга1';

test('a toss from the other phone', async ({ browser }) => {
  const data = mkdtempSync(join(tmpdir(), 'museum-toss-'));
  // night 1 is won already, so the setup proposes night 2
  writeFileSync(join(data, 'campaign.json'), JSON.stringify({ v: 1, campaign: withResult(newCampaign(), 1, 'normal', 1) }));
  const hub = await startOwnHub({ port: PORT, data, seed: 1 });
  try {
    const { a, b, errors, close } = await seatTwo(browser, { base: hub.base, names: ['Олександра-Марія', MATE], viewport: { width: 360, height: 640 } });
    await expect(a.getByTestId('night-2')).toHaveAttribute('aria-pressed', 'true');
    await intoIntro(a, b, 'easy');
    await a.getByTestId(ID.start).click();
    await b.getByTestId(ID.start).click();
    // the museum moves first; then a's turn stands and b may toss
    await expect(a.getByTestId('btn-end')).toBeVisible({ timeout: 30_000 });
    await expect(b.getByTestId('btn-toss')).toBeVisible({ timeout: 30_000 });

    const card = (await view(b))!.players[1].hand.find((c) => !needsChoice(c))!;
    await b.getByTestId(`card-${card.u}`).click();
    await expect(b.getByTestId('btn-toss')).not.toHaveAttribute('aria-disabled', 'true');
    await b.getByTestId('btn-toss').click();

    const toast = a.getByTestId('toast').filter({ hasText: 'підкидає тобі' });
    await expect(toast).toContainText(MATE);
    // it has slid into its place and lies over the clock and the chip only, also with a long name
    await a.waitForTimeout(500);
    expect(await toast.evaluate((t) => {
      const x = t.getBoundingClientRect();
      return Array.from(document.querySelectorAll('button, [data-testid^=mess-], .hall-head'))
        .filter((el) => { const y = el.getBoundingClientRect(); return y.width > 0 && !t.contains(el) && x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1; })
        .map((el) => el.getAttribute('data-testid') ?? el.getAttribute('class'));
    })).toEqual([]);
    await expect(a.getByTestId('mate-says')).toContainText(MATE);
    await expect(b.getByTestId('hand').locator('button')).toHaveCount(4);
    await expect(a.getByTestId('hand').locator('button')).toHaveCount(5);
    // only one card a turn: the next tap says why
    await b.getByTestId('btn-toss').click({ force: true });
    await expect(b.getByTestId('hint')).toHaveText('Одну карту за хід уже підкинуто.');

    await dbg(a, (api) => api.autoPlay('turn'));
    await expect(b.getByTestId('btn-end')).toBeVisible({ timeout: 30_000 });
    await expect(b.getByTestId('turn-chip')).toHaveClass(/mine/);
    await expect(b.getByTestId('hand').locator('button')).toHaveCount(4);
    expect(errors.flat()).toEqual([]);
    await close();
  } finally {
    await hub.stop();
    rmSync(data, { recursive: true, force: true });
  }
});
