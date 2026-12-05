// Charms by taps on loaded positions (hot seat, flat board for exact taps): the Black Cat, the Spider and the Brood Hen.
import { expect, test, type Page } from '@playwright/test';
import { position } from '../src/game/fixtures';
import { dbg, ID, prime, tapCell } from './helpers';

async function load(page: Page, spec: Parameters<typeof position>[0]): Promise<void> {
  await prime(page);
  await page.goto('/?debug&flat&hotseat&charms=1');
  await expect(page.getByTestId(ID.pick)).toBeVisible();
  await dbg(page, (api, s) => api.local.load(s), position(spec));
  await expect(page.getByTestId(ID.game)).toBeVisible();
}
const steps = (p: Page) => dbg(p, (api) => api.turn.state()!.steps.map((s) => s.k));

test('Black Cat: a step, the switch on, a second step instead of the build; the chip turns to spent', async ({ page }) => {
  await load(page, { powers: ['kit', null], witches: [[12, 0], [24, 4]] });
  await expect(page.getByTestId('chip-charm-0')).toHaveAttribute('data-state', 'ready');
  await tapCell(page, 12);
  await tapCell(page, 13);
  await page.getByTestId(ID.charm).click();
  await expect(page.getByTestId(ID.charm)).toHaveAttribute('aria-pressed', 'true');
  await tapCell(page, 14);
  expect(await steps(page)).toEqual(['move', 'move']);
  await page.getByTestId(ID.confirm).click();
  await expect.poll(async () => dbg(page, (api) => api.view()!.log.at(-1)?.charm)).toBe(true);
  await expect(page.getByTestId('chip-charm-0')).toHaveAttribute('data-state', 'spent');
  await expect(page.getByTestId('ticker')).toBeVisible();
});

test('Spider: step, switch on, web, confirm; the other seat cannot step onto the web', async ({ page }) => {
  // the other seat's only way up is the web cell 13 (a first floor next to its witch on 14)
  await load(page, { powers: ['pavuk', null], witches: [[12, 0], [14, 24]], board: { 13: 1 } });
  await tapCell(page, 12);
  await tapCell(page, 7);
  await page.getByTestId(ID.charm).click();
  await tapCell(page, 13);
  expect(await steps(page)).toEqual(['move', 'web']);
  await page.getByTestId(ID.confirm).click();
  await expect.poll(async () => dbg(page, (api) => api.view()!.web[0])).toBe(13);
  await expect(page.getByTestId('chip-charm-0')).toHaveAttribute('data-state', 'spent');
  // hot seat now shows the other seat's turn: the web cell is not a legal step for its witch
  await expect.poll(async () => dbg(page, (api) => api.view()!.you)).toBe(1);
  await tapCell(page, 14);
  const next = await dbg(page, (api) => api.turn.options().next.map((s) => s.c));
  expect(next).not.toContain(13);
  await tapCell(page, 13);
  await expect(page.getByTestId('toast')).toContainText('павутина');
});

test('Brood Hen: the switch on before any step, a build without a step, confirm', async ({ page }) => {
  await load(page, { powers: ['kvochka', null], witches: [[12, 0], [24, 4]] });
  await tapCell(page, 12);
  await expect(page.getByTestId(ID.charm)).toBeEnabled();
  await page.getByTestId(ID.charm).click();
  const build = await dbg(page, (api) => api.turn.options().next.filter((s) => s.charm && s.k === 'build')[0]);
  expect(build).toBeTruthy();
  await tapCell(page, build.c);
  expect(await steps(page)).toEqual(['build']);
  await expect(page.getByTestId(ID.confirm)).toBeEnabled();
  await page.getByTestId(ID.confirm).click();
  await expect.poll(async () => dbg(page, (api) => api.view()!.log.at(-1)?.steps.map((s) => s.k))).toEqual(['build']);
  await expect(page.getByTestId('chip-charm-0')).toHaveAttribute('data-state', 'spent');
});
