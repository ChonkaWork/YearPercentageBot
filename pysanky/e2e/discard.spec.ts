// Giving back down to ten, on a small phone: the sheet opens by itself and the button waits for exactly the right number.
import { expect, test } from '@playwright/test';
import { COLORS, TOKENS, type GameView } from '../src/shared/types';
import { dbg, ID, openPhone } from './helpers';

test('@small the discard sheet opens by itself; btn-discard needs exactly `pending` tokens; the hand ends at ten', async ({ browser }) => {
  const info = test.info().project.use;
  const ctx = await browser.newContext({ ...info, viewport: info.viewport ?? undefined });
  const page = await ctx.newPage();
  await page.addInitScript(() => { localStorage.setItem('pysanky.howto', '1'); localStorage.setItem('pysanky.peek', '1'); });
  await page.goto('/?debug&bot=greedy&botdelay=0&seed=3');
  await page.waitForFunction(() => '__pysanky' in window);
  void openPhone;
  await expect(page.getByTestId(ID.game)).toBeVisible();

  const view = (): Promise<GameView> => dbg(page, (api) => api.view()!);
  const threeDifferent = (v: GameView): string[] => COLORS.filter((c) => v.bank[c] > 0).sort((x, y) => v.bank[y] - v.bank[x]).slice(0, 3);
  // fill the hand with takes through the API until it holds 8 or more
  for (let i = 0; i < 12; i++) {
    const v = await view();
    if (v.players[v.you].tokenCount >= 8) break;
    await dbg(page, (api, colors) => api.send({ t: 'take', colors: colors as never }), threeDifferent(v));
  }
  const v0 = await view();
  const had = v0.players[v0.you].tokenCount;
  expect(had).toBeGreaterThanOrEqual(8);
  const colors = threeDifferent(v0);
  expect(colors).toHaveLength(3);
  const pending = had + 3 - 10;

  // the take of three goes through the taps
  for (const c of colors) await page.getByTestId(ID.bank(c)).click();
  await expect(page.getByTestId('over-limit')).toBeVisible();
  await page.getByTestId(ID.take).click();
  await expect(page.getByTestId('discard-sheet')).toBeVisible();
  const give = page.getByTestId(ID.discard);
  await expect(give).toBeDisabled();
  await expect(page.getByTestId('discard-left')).toContainText(String(pending));
  // the sheet cannot be dismissed: no close button, the backdrop does nothing
  await expect(page.getByTestId('discard-sheet-close')).toHaveCount(0);
  await page.getByTestId('discard-sheet-backdrop').click({ position: { x: 5, y: 5 }, force: true });
  await expect(page.getByTestId('discard-sheet')).toBeVisible();

  // one too few: still disabled; the right number: enabled; one tapped back: disabled again
  const have = (await view()).players[(await view()).you].tokens;
  const tokens = TOKENS.filter((t) => have[t] > 0);
  for (let i = 0; i < pending - 1; i++) await page.getByTestId(`discard-${tokens[i % tokens.length]}`).click();
  await expect(give).toBeDisabled();
  await page.getByTestId(`discard-${tokens[(pending - 1) % tokens.length]}`).click();
  await expect(give).toBeEnabled();
  await expect(page.getByTestId('discard-left')).toContainText('0');
  await page.getByTestId('tray-0').click();
  await expect(give).toBeDisabled();
  await page.getByTestId(`discard-${tokens[0]}`).click();
  await expect(give).toBeEnabled();
  await give.click();
  await expect(page.getByTestId('discard-sheet')).toBeHidden();
  await expect.poll(async () => { const v = await view(); return v.players[v.you].tokenCount; }).toBeLessThanOrEqual(10);
  const v1 = await view();
  expect(v1.players[v1.you].tokenCount).toBeLessThanOrEqual(10);
  expect(v1.pending).toBe(0);
  await ctx.close();
});
