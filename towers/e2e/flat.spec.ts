// WS1: a hot-seat game on the flat board, by taps only: both setups, three full turns each with one undo, then a position one step
// from a win is loaded and won. `?flat` keeps the flat board whatever WebGL does.
import { expect, test, type Page } from '@playwright/test';
import { position } from '../src/game/fixtures';
import { dbg, ID, prime, tapCell } from './helpers';

const view = (p: Page) => dbg(p, (api) => {
  const v = api.view()!;
  return { phase: v.phase, you: v.you, turn: v.turn, witches: v.witches, board: v.board, seq: v.seq, turnNo: v.turnNo };
});
const composer = (p: Page) => dbg(p, (api) => {
  const c = api.turn.state()!;
  return { steps: c.steps, witch: c.witch };
});
const options = (p: Page) => dbg(p, (api) => api.turn.options());

/** Taps the first legal next step of the given kind (the cells come from the engine through the debug API). */
async function tapNext(page: Page, kind: 'move' | 'build', pick = 0): Promise<number> {
  const o = await options(page);
  const steps = o.next.filter((s) => s.k === kind && !s.charm);
  expect(steps.length, `a ${kind} step`).toBeGreaterThan(pick);
  await tapCell(page, steps[pick].c);
  return steps[pick].c;
}

async function playTurn(page: Page, o: { undoOnce?: boolean } = {}): Promise<void> {
  const v = await view(page);
  expect(v.phase).toBe('play');
  if ((await composer(page)).witch === null) await tapCell(page, v.witches[v.you][0]);
  expect((await composer(page)).witch).not.toBeNull();
  await tapNext(page, 'move');
  expect((await composer(page)).steps.length).toBe(1);
  await tapNext(page, 'build');
  expect((await composer(page)).steps.length).toBe(2);
  if (o.undoOnce) {
    await page.getByTestId(ID.undo).click();
    expect((await composer(page)).steps.length).toBe(1);
    await expect(page.getByTestId(ID.confirm)).toBeDisabled();
    await tapNext(page, 'build', 1);
    expect((await composer(page)).steps.length).toBe(2);
  }
  await expect(page.getByTestId(ID.confirm)).toBeEnabled();
  const before = (await view(page)).seq;
  await page.getByTestId(ID.confirm).click();
  await expect.poll(async () => (await view(page)).seq).toBe(before + 1);
}

test('a hot-seat game on the flat board: setup, three turns each with an undo, then a win by taps', async ({ page }) => {
  await prime(page);
  await page.goto('/?debug&flat');
  await expect(page.getByTestId(ID.title)).toBeVisible();
  await page.getByTestId(ID.hotseat).click();
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await expect(page.getByTestId(ID.board)).toHaveAttribute('data-board-kind', 'flat');
  expect(await dbg(page, (api) => api.scene.kind())).toBe('flat');

  // setup: four placements, one witch at a time; the view always belongs to the seat to move
  for (const c of [6, 8, 16, 18]) {
    expect((await view(page)).phase).toBe('setup');
    await tapCell(page, c);
    await page.getByTestId(ID.confirm).click();
  }
  const v0 = await view(page);
  expect(v0.phase).toBe('play');
  expect(v0.witches.flat().sort((a, b) => a - b)).toEqual([6, 8, 16, 18]);

  // the first turn is taken back once: step, build, undo the build, build elsewhere
  await playTurn(page, { undoOnce: true });
  for (let i = 0; i < 5; i++) await playTurn(page);
  const v1 = await view(page);
  expect(v1.turnNo).toBe(6);
  expect(v1.phase).toBe('play');

  // a position one step from a win, loaded as the local game's state
  const g = position({ witches: [[12, 0], [24, 4]], board: { 12: 2, 13: 3 }, turn: 0 });
  await dbg(page, (api, s) => api.local.load(s), g);
  const v2 = await view(page);
  expect(v2.board[13]).toBe(3);
  expect(v2.you).toBe(0);
  await tapCell(page, 12);
  expect((await composer(page)).witch).toBe(0);
  await tapCell(page, 13);
  await expect(page.getByTestId(ID.confirm)).toHaveText('Злітаю!');
  await page.getByTestId(ID.confirm).click();
  await expect(page.getByTestId(ID.result)).toBeVisible();
  await expect(page.getByTestId('result-title')).toContainText('Золота відьма');
  expect(await dbg(page, (api) => api.view()!.result!.reason)).toBe('climb');
  // and a rematch from the result panel starts game 1
  await page.getByTestId(ID.again).click();
  await expect.poll(async () => dbg(page, (api) => api.view()!.game)).toBe(1);
  await expect(page.getByTestId(ID.result)).toBeHidden();
});
