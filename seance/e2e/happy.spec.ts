// Two phones, the whole night: real taps for the first dream and the first pick, then autoPlay to the finale, the result and a rematch.
import { expect, test, type Page } from '@playwright/test';
import { MANNER_UK, MOTIF_UK, PALETTE_UK } from '../src/content/uk';
import { closeZoom, dbg, dismissRole, ID, roles, seatTwo, skipReveal, tapSend, toResult, watchSecrets } from './helpers';

const NAMES = [...Object.values(MOTIF_UK), ...Object.values(PALETTE_UK), ...Object.values(MANNER_UK).map((m) => m.name)];

const starsOf = (p: Page): Promise<string | null> => p.getByTestId('stars').getAttribute('data-stars');

test('two phones: taps for a dream and a wrong pick, then autoPlay to the finale and result; the medium never sees the target; rematch swaps roles', async ({ browser }) => {
  const s = await seatTwo(browser);
  const { a, b } = s;
  await dismissRole(a);
  await dismissRole(b);
  const { ghost, medium } = await roles(a, b);
  const leaks = await watchSecrets(medium, NAMES);

  // the ghost sees exactly one target; the medium none, neither in the DOM nor in its view
  await expect(ghost.locator('[data-testid=spread] [data-target=true]')).toHaveCount(1);
  await expect(medium.locator('[data-target]')).toHaveCount(0);
  expect(await dbg(medium, (api) => api.target())).toBeNull();
  expect(await dbg(medium, (api) => api.view()!.hand)).toBeNull();
  const target = (await dbg(ghost, (api) => api.target()))!;
  await expect(ghost.getByTestId(ID.memory(target))).toHaveAttribute('data-target', 'true');

  // the first dream, by taps
  await tapSend(ghost);
  await expect(medium.getByTestId('zoom')).toBeVisible();
  await closeZoom(medium);
  await expect(medium.getByTestId(ID.dream(1))).toBeVisible();
  await expect(ghost.getByTestId(ID.dream(1))).toBeVisible();
  expect(await dbg(ghost, (api) => api.view()!.candle)).toBe(9);
  await expect(medium.getByTestId('btn-pick')).toBeDisabled();

  // a wrong pick, by taps: the card lies face down on both phones
  const wrong = target === 0 ? 1 : 0;
  await medium.getByTestId(ID.memory(wrong)).click();
  await expect(medium.getByTestId(ID.memory(wrong))).toHaveAttribute('aria-pressed', 'true');
  await expect(ghost.getByTestId('eye-mark')).toBeVisible();
  await medium.getByTestId('btn-pick').click();
  await expect.poll(() => dbg(ghost, (api) => api.view()!.rounds[api.view()!.round].out)).toEqual([wrong]);
  await skipReveal(a); await skipReveal(b);
  await expect(ghost.getByTestId(ID.memory(wrong))).toHaveAttribute('data-out', 'true');
  await expect(medium.getByTestId(ID.memory(wrong))).toHaveAttribute('data-out', 'true');
  await expect(ghost.getByTestId('eye-mark')).toHaveCount(0);

  // the rest of the night: both pages play, the finale and the result follow
  const played = await Promise.all([dbg(a, (api) => api.autoPlay()), dbg(b, (api) => api.autoPlay())]);
  expect(played[0] + played[1]).toBeGreaterThan(8);
  await expect.poll(async () => (await a.getByTestId('finale').isVisible()) || (await a.getByTestId(ID.result).isVisible()), { timeout: 20_000 }).toBe(true);
  await toResult(a);
  await toResult(b);
  expect(await starsOf(a)).toBe(await starsOf(b));
  await expect(a.getByTestId('ghost-line')).toBeVisible();
  await expect(a.getByTestId('album-1')).toBeVisible();
  expect(await leaks()).toEqual([]);
  const res = await dbg(a, (api) => api.view()!.result!);
  expect(res.outcome).toBe('won');
  await expect(a.getByTestId('result-stats')).toContainText(String(res.visions));
  expect(await dbg(a, (api) => api.view()!.game)).toBe(0);

  // a rematch: both ask, the roles swap
  await a.getByTestId(ID.again).click();
  await expect(a.getByTestId(ID.again)).toBeDisabled();
  await expect(b.getByTestId('again-partner')).toBeVisible();
  await b.getByTestId(ID.again).click();
  await expect(a.getByTestId(ID.game)).toBeVisible();
  await expect(b.getByTestId(ID.game)).toBeVisible();
  expect(await dbg(a, (api) => api.view()!.game)).toBe(1);
  const again = await roles(a, b);
  expect(again.ghost).toBe(medium);
  expect(again.medium).toBe(ghost);
  await s.close();
});

test('the finale: the album, the stars and the ghost line, on a tap or on «Пропустити» it is over; it plays once per game and device', async ({ browser }) => {
  const s = await seatTwo(browser);
  await Promise.all([dbg(s.a, (api) => api.autoPlay()), dbg(s.b, (api) => api.autoPlay())]);
  // the pick reveal of the last card plays first; the finale starts after it
  await expect.poll(async () => { await skipReveal(s.a); return s.a.getByTestId('finale').isVisible(); }, { timeout: 15_000, intervals: [100] }).toBe(true);
  await expect(s.a.getByTestId('finale-photo-1')).toBeVisible();
  await expect(s.a.getByTestId('finale-words')).toBeVisible();
  const total = await dbg(s.a, (api) => api.view()!.result!.stars);
  await expect(s.a.getByTestId('finale-stars')).toHaveAttribute('data-stars', String(total), { timeout: 12_000 });
  // a tap anywhere ends it
  await s.a.getByTestId('finale-tap').click({ position: { x: 100, y: 300 } });
  await expect(s.a.getByTestId(ID.result)).toBeVisible();
  // a reload shows the result directly
  await s.a.reload();
  await expect(s.a.getByTestId(ID.result)).toBeVisible();
  await expect(s.a.getByTestId('finale')).toHaveCount(0);
  // the other phone: the skip button, then the toasts of the old game are gone
  await toResult(s.b);
  await expect(s.b.getByTestId('toast')).toHaveCount(0);
  await s.close();
});
