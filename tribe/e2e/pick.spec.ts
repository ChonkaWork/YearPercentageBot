// Picking (PLAN 5.1): pick, move the pick, undo; the best job is chosen by itself, dropped by a tap and chosen again; the
// button text follows; nothing is sent before the confirm. The situation is played towards with auto(), not found by seed.
import { expect, test } from '@playwright/test';
import { roleOf, RULES } from '../src/content/cards';
import { confirmText } from '../src/content/theme/uk';
import { previewTurn } from '../src/engine/rules';
import { ROLES, type GameView, type Role, type TurnIntent } from '../src/shared/types';
import { bothBack, dbg, mustAct, seatTwo, seq, view } from './helpers';

const onPath = (v: GameView): Role[] => ROLES.filter((r) => v.row.some((c) => roleOf(c) === r));
function preview(v: GameView, intent: TurnIntent) {
  const out = previewTurn(RULES, v, v.you, intent);
  if (!out.ok) throw new Error(out.error);
  return out.preview;
}
const withJob = (v: GameView): Role | undefined => onPath(v).find((role) => preview(v, { t: 'call', role, task: null }).possible.length > 0);

test('pick, move, undo, and the job chosen by itself @small', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser);
  await bothBack(a, b);
  for (const p of [a, b]) await dbg(p, (api) => api.ui.motion(false));
  let mover = a;
  let found = false;
  for (let i = 0; i < 200 && !found; i++) {
    for (const p of [a, b]) {
      if (!(await mustAct(p))) continue;
      const v = (await view(p))!;
      if (withJob(v) && onPath(v).length > 1) { mover = p; found = true; break; }
      await dbg(p, (api) => api.auto('greedy'));
    }
    await a.waitForTimeout(30);
  }
  expect(found).toBe(true);
  const other = mover === a ? b : a;
  const v = (await view(mover))!;
  const before = await seq(other);
  const role = withJob(v)!;
  const second = onPath(v).find((r) => r !== role)!;
  const card = (r: Role) => mover.getByTestId('row').getByTestId(`card-${v.row.find((c) => roleOf(c) === r)!}`);
  const confirm = mover.getByTestId('btn-confirm');
  const p = preview(v, { t: 'call', role, task: null });
  const job = p.possible[0]!;
  const done = preview(v, { t: 'call', role, task: job });

  await card(second).tap();
  await expect(confirm).toBeVisible();
  await card(role).tap();   // the pick moves
  await expect(confirm).toHaveText(confirmText({ t: 'call', role, task: job }, done));
  await mover.getByTestId(`task-${job}`).tap();   // the job waits
  await expect(confirm).toHaveText(confirmText({ t: 'call', role, task: null }, p));
  await mover.getByTestId(`task-${job}`).tap();
  await expect(confirm).toHaveText(confirmText({ t: 'call', role, task: job }, done));
  await mover.getByTestId('btn-undo').tap();
  await expect(confirm).toHaveCount(0);
  await card(role).tap();
  await card(role).tap();   // the same tap again clears
  await expect(confirm).toHaveCount(0);
  await mover.waitForTimeout(300);
  expect(await seq(other)).toBe(before);
  await close();
});
