// The playback (PLAN 6): after a job the crew walks back one by one on the other phone, a tap skips, a reload replays nothing.
import { expect, test, type Page } from '@playwright/test';
import { roleOf, RULES } from '../src/content/cards';
import { previewTurn } from '../src/engine/rules';
import { ROLES, type CardId, type GameView, type TurnIntent } from '../src/shared/types';
import { bothBack, dbg, mustAct, ready, seatTwo, view } from './helpers';

/** A call with a job after which the whole crew is on the path. */
function jobMove(v: GameView): { intent: TurnIntent; crew: CardId[] } | null {
  for (const role of ROLES.filter((r) => v.row.some((c) => roleOf(c) === r))) {
    const first = previewTurn(RULES, v, v.you, { t: 'call', role, task: null });
    const task = first.ok ? first.preview.possible[0] : undefined;
    if (!task) continue;
    const intent: TurnIntent = { t: 'call', role, task };
    const out = previewTurn(RULES, v, v.you, intent);
    if (out.ok && out.preview.crew.every((c) => out.preview.row.includes(c))) return { intent, crew: out.preview.crew };
  }
  return null;
}

async function untilJob(a: Page, b: Page): Promise<{ mover: Page; other: Page; intent: TurnIntent; crew: CardId[] }> {
  for (let i = 0; i < 300; i++) {
    for (const p of [a, b]) {
      if (!(await mustAct(p))) continue;
      const found = jobMove((await view(p))!);
      if (found) return { mover: p, other: p === a ? b : a, ...found };
      await dbg(p, (api) => api.auto('greedy'));
    }
    await a.waitForTimeout(30);
  }
  throw new Error('no job came up');
}

/** How many of the crew are seen on the path: a card that is still walking has its place already, but is hidden in it. */
const onRow = (page: Page, crew: CardId[]): Promise<number> =>
  page.evaluate((ids) => ids.filter((id) => {
    const card = document.querySelector(`[data-testid="row"] [data-testid="card-${id}"]`);
    return card && getComputedStyle(card).visibility === 'visible';
  }).length, crew);

test('the crew walks back one by one, a tap skips, a reload replays nothing', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser);
  await bothBack(a, b);

  let job = await untilJob(a, b);
  await job.other.waitForTimeout(2500);   // whatever was playing is over
  await dbg(job.mover, (api, i) => api.send(i), job.intent);
  const seen = new Set<number>();
  for (let i = 0; i < 200 && (await onRow(job.other, job.crew)) < job.crew.length; i++) {
    seen.add(await onRow(job.other, job.crew));
    await job.other.waitForTimeout(20);
  }
  expect(await onRow(job.other, job.crew)).toBe(job.crew.length);
  expect(seen.size, `counts seen on the way: ${[...seen].join()}`).toBeGreaterThan(1);

  job = await untilJob(a, b);
  await job.other.waitForTimeout(2500);
  await dbg(job.mover, (api, i) => api.send(i), job.intent);
  await job.other.waitForTimeout(150);
  await job.other.getByTestId('sun-bar').tap();
  await expect.poll(() => onRow(job.other, job.crew), { timeout: 500 }).toBe(job.crew.length);

  await job.other.reload();
  await ready(job.other);
  await expect.poll(() => onRow(job.other, job.crew), { timeout: 2000 }).toBe(job.crew.length);
  await close();
});
