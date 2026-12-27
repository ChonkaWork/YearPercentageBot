// The shell (PLAN 4.1, 4.5, 4.6, 12): the how-to, the hints switch, the reveal with both tie-breaks and the table.
import { expect, test, type Page } from '@playwright/test';
import { fmt, UK } from '../src/content/theme/uk';
import { scene, type Scene } from '../src/engine/testkit';
import { dbg, ID, ready, skipReveal, startFromTitle, touchPage } from './helpers';

test.describe.configure({ mode: 'parallel' });

test('the how-to opens once by itself, its five pages turn and every scene is there', async ({ browser }) => {
  const { page, close } = await touchPage(browser, undefined, { howto: true });
  await page.goto('/?debug');
  await expect(page.getByTestId('howto-sheet')).toBeVisible();
  for (const [i, h] of UK.how.entries()) {
    await expect(page.getByTestId(`howto-page-${h.id}`)).toContainText(h.h);
    await expect(page.getByTestId(`howto-page-${h.id}`)).toContainText(h.ex);
    await expect(page.getByTestId(`howto-scene-${h.id}`)).toBeVisible();
    if (i < UK.how.length - 1) await page.getByTestId('howto-next').tap();
  }
  await expect(page.getByTestId('howto-page-end')).toContainText(UK.howTip);
  await page.getByTestId('howto-back').tap();
  await expect(page.getByTestId('howto-page-extra')).toBeVisible();
  await page.getByTestId('howto-sheet-close').tap();
  await expect(page.getByTestId('howto-sheet')).toHaveCount(0);
  await page.waitForTimeout(150);   // the sheet gives its history entry back: navigate after that
  await page.reload();
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page.getByTestId('howto-sheet')).toHaveCount(0);
  await page.getByTestId('btn-howto').tap();
  await expect(page.getByTestId('howto-page-goal')).toBeVisible();
  await close();
});

test('the hints switch flips and is saved, and switching on forgets what was seen', async ({ browser }) => {
  const { page, close } = await touchPage(browser);
  await page.goto('/?debug');
  const toggle = page.getByTestId('hints-toggle');
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await page.evaluate(() => localStorage.setItem('tribe.hints', JSON.stringify({ off: false, seen: ['call'] })));
  await page.reload();
  await toggle.tap();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.tap();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tribe.hints')!))).toEqual({ off: false, seen: [] });
  await close();
});

test('«Гра з ботом» brings the bots into view', async ({ browser }) => {
  const { page, close } = await touchPage(browser, { width: 360, height: 560 });
  await page.goto('/?debug');
  await expect(page.getByTestId('btn-bot-greedy')).not.toBeInViewport();
  await page.getByTestId('btn-solo').tap();
  await expect(page.getByTestId('btn-bot-greedy')).toBeInViewport();
  await expect(page.getByTestId('btn-hotseat')).toBeInViewport();
  await close();
});

/** A saved bot game one move before the end: the bot, which moved second, has the last turn. */
async function lastTurn(page: Page, o: Scene): Promise<void> {
  const state = scene({ deckLeft: 0, turn: 1, opener: 0, row: [], tasks: ['t07', 't08', 't09'], ...o });
  state.startedAt = Date.now() - 20 * 60_000;
  const save = JSON.stringify({ v: 1, mode: 'bot', level: 'greedy', name: 'Оля', state });
  await page.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('tribe.local', s); } }, save);
  await page.goto('/?debug&bot=greedy&botdelay=300');
  await expect(page.getByTestId(ID.result)).toBeVisible();
}

const ties: [string, Scene, string][] = [
  ['more people', { done: [['t01'], ['t02']], mine: ['p01', 'p02', 'p03'], theirs: ['p05'] }, UK.revealTiePeople],
  ['the second mover', { done: [['t01'], ['t02']], mine: ['p01'], theirs: ['p05'] }, UK.revealTieSecond],
];
for (const [what, o, line] of ties) {
  test(`the reveal drops the jobs, tells the tie and names the winner: ${what}`, async ({ browser }) => {
    const { page, close } = await touchPage(browser);
    await lastTurn(page, o);
    const reveal = page.getByTestId('reveal-screen');
    await expect(reveal).toContainText(UK.revealClose);
    await expect(page.getByTestId('reveal-score-0')).toHaveText('3');
    await expect(page.getByTestId('reveal-score-1')).toHaveText('3');
    await expect(reveal).toContainText(line);
    const winner = what === 'more people' ? UK.revealWinnerYou : fmt(UK.revealWinner, { name: UK.botNameGreedy });
    await expect(page.getByTestId('reveal-headline')).toHaveText(winner);
    await expect(page.getByTestId(ID.again)).toBeVisible();
    await expect(page.getByTestId('result-headline')).toHaveText(winner);
    await expect(page.getByTestId('result-people')).toContainText(line);
    // once per game and device
    await page.reload();
    await expect(page.getByTestId(ID.again)).toBeVisible();
    await expect(page.getByTestId('reveal-screen')).toHaveCount(0);
    await expect(page.getByTestId('result-score-0')).toHaveText('3');
    await close();
  });
}

test('a reload in the middle of the reveal plays it again, a tap skips it, and the next game has its own', async ({ browser }) => {
  const { page, close } = await touchPage(browser);
  await lastTurn(page, { done: [['t15', 't13'], ['t16']], mine: ['p01'], theirs: ['p05'] });
  await expect(page.getByTestId('reveal-screen')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('reveal-screen')).toBeVisible();
  await page.getByTestId('reveal-screen').tap({ position: { x: 20, y: 20 } });
  await expect(page.getByTestId(ID.again)).toBeVisible();
  await expect(page.getByTestId('result-score-0')).toHaveText('17');
  await expect(page.getByTestId('result-score-1')).toHaveText('10');
  await expect(page.getByTestId('toast')).toHaveCount(0);
  await page.getByTestId(ID.again).tap();
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await ready(page);
  await dbg(page, (api) => api.autoPlay('greedy'));
  await expect(page.getByTestId('reveal-screen')).toBeVisible();
  await page.getByTestId(ID.skip).tap();
  await expect(page.getByTestId(ID.again)).toBeVisible();
  await close();
});

test('under reduced motion only the table is shown', async ({ browser }) => {
  const { page, close } = await touchPage(browser, undefined, { reducedMotion: 'reduce' });
  await lastTurn(page, { done: [['t01'], []], mine: ['p01'], theirs: ['p05'] });
  await expect(page.getByTestId(ID.again)).toBeVisible();
  await expect(page.getByTestId('reveal-screen')).toHaveCount(0);
  await close();
});

test('a new local game reveals again although it has the same number as the one before', async ({ browser }) => {
  const { page, close } = await touchPage(browser);
  for (let game = 0; game < 2; game++) {
    await startFromTitle(page, 'greedy');
    await dbg(page, (api) => api.autoPlay('greedy'));
    await expect(page.getByTestId('reveal-screen')).toBeVisible();
    await skipReveal(page);
    await page.getByTestId(ID.toTitle).tap();
    await expect(page.getByTestId(ID.title)).toBeVisible();
  }
  await close();
});

test('the first turn of a new game is announced', async ({ browser }) => {
  const { page, close } = await touchPage(browser);
  await startFromTitle(page, 'hotseat');
  await expect(page.getByTestId('toast').first()).toContainText(UK.toastFirst.split('{')[0]!.trim());
  await close();
});
