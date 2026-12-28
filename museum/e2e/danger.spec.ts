// The museum's part of a turn (docs/PLAN.md 6, 11.3): one step after another, each with its reason, a tap goes on, and a lost
// night stays on the screen until «Далі», its last lines naming who did it.
import { expect, test, type Page } from '@playwright/test';
import type { Scene } from '../src/engine/testkit';
import { dbg, ID } from './helpers';
import { localNight, still, toResult } from './table';

const stage = (page: Page) => page.getByTestId('danger-stage');

/** Every step the stage shows from now on: its kind and its words, in order. */
async function watch(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { seen: [string, string][] };
    w.seen = [];
    setInterval(() => {
      const el = document.querySelector<HTMLElement>('[data-testid=danger-stage]');
      if (!el) return;
      const now: [string, string] = [el.dataset.step!, el.querySelector('.stage-words')!.textContent!];
      const last = w.seen[w.seen.length - 1];
      if (!last || last[0] !== now[0] || last[1] !== now[1]) w.seen.push(now);
    }, 40);
  });
}
const seen = (page: Page): Promise<[string, string][]> => page.evaluate(() => (window as unknown as { seen: [string, string][] }).seen);

const BUSY: Scene = { turn: 0, awake: { nature: ['boar', 0], antiq: ['armor', 0], home: ['samovar', 0] }, mess: [2, 2, 2], events: ['draft'], hands: [[], []] };

test('the steps come one after another, each with its reason', async ({ browser }) => {
  const { page, errors, close } = await localNight(browser, { scene: BUSY });
  await still(page);
  await watch(page);
  await page.getByTestId('btn-end').click();
  await expect(stage(page)).toBeVisible();
  await expect(stage(page)).toHaveCount(0, { timeout: 40_000 });
  const steps = await seen(page);
  const kinds = steps.map((s) => s[0]);
  expect(kinds, JSON.stringify(steps)).toContain('event');
  expect(kinds.filter((k) => k === 'act').length, JSON.stringify(steps)).toBeGreaterThanOrEqual(2);
  expect(kinds.indexOf('event')).toBeLessThan(kinds.indexOf('act'));
  for (const [, words] of steps) expect(words.length).toBeGreaterThan(8);
  expect(new Set(steps.map((s) => s[1])).size).toBeGreaterThanOrEqual(3);
  expect(errors).toEqual([]);
  await close();
});

test('a tap on the stage goes on to the next step', async ({ browser }) => {
  const { page, errors, close } = await localNight(browser, { scene: BUSY });
  await still(page);
  await page.getByTestId('btn-end').click();
  // the first danger phase of a phone is slow: an event stands for almost three seconds, so the change is the tap's doing
  await expect(stage(page)).toHaveAttribute('data-step', 'event', { timeout: 10_000 });
  await stage(page).click();
  await expect(stage(page)).toHaveAttribute('data-step', 'act', { timeout: 1500 });
  // «Далі» in the bar runs through the rest
  await page.getByTestId('btn-skip').click();
  await expect(stage(page)).toHaveCount(0);
  await expect(page.getByTestId('btn-skip')).toHaveCount(0);
  expect(errors).toEqual([]);
  await close();
});

test('a lost night waits for «Далі» and names the culprit', async ({ browser }) => {
  const { page, errors, close } = await localNight(browser, { scene: { turn: 0, awake: { nature: ['boar', 0] }, mess: [8, 3, 1], events: ['draft', 'draft'], hands: [[], []] } });
  await still(page);
  await page.getByTestId('btn-end').click();
  await expect(page.getByTestId('btn-see')).toBeVisible({ timeout: 40_000 });
  await expect(stage(page)).toHaveClass(/lost/);
  await expect(stage(page).locator('.stage-words')).toContainText(/кабан|Кабан|Протяг/);
  await expect(stage(page).locator('.stage-lost')).toContainText('Природ');
  await expect(page.getByTestId('hint')).toContainText('Природ');
  // it stays until the tap, also a tap on the stage does not take it away
  await stage(page).click();
  await page.waitForTimeout(2500);
  await expect(page.getByTestId(ID.result)).toHaveCount(0);
  await expect(page.getByTestId('btn-see')).toBeVisible();
  await page.getByTestId('btn-see').click();
  await toResult(page);
  await expect(page.getByTestId('result-title')).toHaveText('Зал розгромлено');
  expect(await dbg(page, (api) => api.view()!.phase)).toBe('lost');
  expect(errors).toEqual([]);
  await close();
});
