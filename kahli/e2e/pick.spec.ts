// @small: select, change the target, undo, a dimmed shelf gives its reason, straight to the shards; nothing is sent before the confirm.
import { expect, test } from '@playwright/test';
import { dbg, ID, mustAct, seatTwo } from './helpers';
import { UK } from '../src/content/uk';

test('picking on a small phone @small', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser, { viewport: { width: 360, height: 640 } });
  const first = (await mustAct(a)) ? a : b;
  const second = first === a ? b : a;
  // the first mover puts a group on shelf 5 (it takes five, so it cannot be full)
  const v0 = (await dbg(first, (api) => api.view()!))!;
  const tray = v0.trays.findIndex((t) => t.length > 0);
  const kindX = v0.trays[tray][0];
  await first.getByTestId(ID.trayGroup(tray, kindX)).tap();
  await first.getByTestId(ID.shelf(4)).tap();
  await first.getByTestId(ID.confirm).tap();
  await expect.poll(() => mustAct(second)).toBe(true);
  // the second answers with auto; then the first has a shelf that holds X
  await dbg(second, (api) => api.auto('greedy'));
  await expect.poll(() => mustAct(first)).toBe(true);

  const v = (await dbg(first, (api) => api.view()!))!;
  const board = v.players[v.you];
  const heldColor = board.shelves[4].color;
  expect(heldColor).toBe(kindX);
  // a group of another kind, from a tray or the middle
  let src = null as number | 'center' | null; let color = '';
  v.trays.forEach((t, i) => { const k = t.find((c) => c !== heldColor); if (src === null && k) { src = i; color = k; } });
  if (src === null) { const k = (Object.keys(v.center) as (keyof typeof v.center)[]).find((c) => v.center[c] > 0 && c !== heldColor); if (k) { src = 'center'; color = k; } }
  const srcV = src as number | 'center' | null;
  expect(srcV).not.toBeNull();
  const seqBefore = await dbg(second, (api) => api.view()!.seq);
  const group = srcV === 'center' ? ID.centerGroup(color) : ID.trayGroup(srcV as number, color);
  await first.getByTestId(group).tap();
  await expect(first.getByTestId(ID.undo)).toBeVisible();
  // shelf 5 holds another kind: its reason
  await first.getByTestId(ID.shelf(4)).tap();
  await expect(first.getByTestId('toast')).toContainText(UK.whyShelfColor);
  // a target, another target, undo
  await first.getByTestId(ID.shelf(3)).tap();
  await expect(first.getByTestId(ID.confirm)).toBeVisible();
  await first.getByTestId(ID.shelf(2)).tap();
  await expect(first.getByTestId(ID.confirm)).toHaveText(UK.btnConfirmShelf);
  await first.getByTestId(ID.undo).tap();
  await expect(first.getByTestId(ID.confirm)).toHaveCount(0);
  // straight to the shards: the other label
  await first.getByTestId(group).tap();
  await first.getByTestId('floor').tap();
  await expect(first.getByTestId(ID.confirm)).toHaveText(UK.btnConfirmFloor);
  await first.waitForTimeout(400);
  expect(await dbg(second, (api) => api.view()!.seq)).toBe(seqBefore);     // nothing was sent
  await first.getByTestId(ID.confirm).tap();
  await expect.poll(() => dbg(second, (api) => api.view()!.seq)).toBeGreaterThan(seqBefore);
  await close();
});
