// Two phones through the real hub: create + join via the open-games list, real taps, the «what changed» line, the rooster, a preview with
// overflow, then both play on with auto() to the result with the same totals; both saw the tiling overlay; «Ще одну партію» on both.
import { expect, test, type Page } from '@playwright/test';
import { dbg, ID, mustAct, playBoth, rematch, seatTwo, skipReveal, tapPick } from './helpers';
import { UK } from '../src/content/uk';

const watchOverlay = (p: Page): Promise<void> => p.evaluate(() => {
  const w = window as unknown as { __sawOverlay?: boolean };
  w.__sawOverlay = false;
  new MutationObserver(() => { if (document.querySelector('[data-testid="tiling-overlay"]')) w.__sawOverlay = true; }).observe(document.body, { childList: true, subtree: true });
});

test('two phones: real taps, what changed, the rooster, an overflow preview, a whole game, a rematch', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser, { names: ['Оля', 'Андрій'] });
  await watchOverlay(a); await watchOverlay(b);
  const va = await dbg(a, (api) => api.view()!);
  const vb = await dbg(b, (api) => api.view()!);
  expect(va.trays).toEqual(vb.trays);
  const [mover, other, moverName] = va.yourTurn ? [a, b, 'Оля'] as const : [b, a, 'Андрій'] as const;

  // a real pick: group, shelf, preview, nothing sent before the confirm, confirm
  const seqBefore = await dbg(other, (api) => api.view()!.seq);
  const m = await tapPick(mover, (i) => typeof i.to === 'number');
  expect(m).not.toBeNull();
  await expect(mover.getByTestId(ID.confirm)).toBeVisible();
  await expect(mover.getByTestId('action-bar')).not.toBeEmpty();
  await mover.waitForTimeout(300);
  expect(await dbg(other, (api) => api.view()!.seq)).toBe(seqBefore);
  await mover.getByTestId(ID.confirm).tap();
  // the other phone says what changed
  await expect(other.getByTestId('action-bar')).toContainText(moverName);
  await expect.poll(() => dbg(other, (api) => api.view()!.yourTurn)).toBe(true);

  // an overflow preview: everything to the shards shows «−0 → −n» before the confirm, undo drops it
  const mm = await tapPick(other, (i) => i.to === 'floor');
  expect(mm).not.toBeNull();
  await expect(other.getByTestId('penalty')).toContainText('→');
  await other.getByTestId(ID.undo).tap();
  await expect(other.getByTestId(ID.confirm)).toHaveCount(0);

  // a pick from the middle takes the rooster
  let took = false;
  for (let i = 0; i < 40 && !took; i++) {
    for (const p of [a, b]) {
      if (!(await mustAct(p))) continue;
      const rooster = await dbg(p, (api) => api.view()!.rooster);
      const done = rooster === 'center' ? await tapPick(p, (x) => x.from === 'center') : null;
      if (done) {
        await p.getByTestId(ID.confirm).tap();
        const you = await dbg(p, (api) => api.view()!.you);
        await expect.poll(() => dbg(p, (api) => api.view()!.rooster)).toBe(you);
        took = true;
      } else await dbg(p, (api) => api.auto('greedy'));
    }
    await a.waitForTimeout(60);
  }
  expect(took).toBe(true);

  await playBoth(a, b);
  await expect(a.getByTestId(ID.result)).toBeVisible();
  await expect(b.getByTestId(ID.result)).toBeVisible();
  expect(await a.evaluate(() => (window as unknown as { __sawOverlay: boolean }).__sawOverlay)).toBe(true);
  expect(await b.evaluate(() => (window as unknown as { __sawOverlay: boolean }).__sawOverlay)).toBe(true);
  const ra = await dbg(a, (api) => api.view()!.result);
  const rb = await dbg(b, (api) => api.view()!.result);
  expect(ra).toEqual(rb);
  await skipReveal(a); await skipReveal(b);
  await expect(a.getByTestId('result-headline')).toBeVisible();
  await rematch(a, b);
  await expect(a.getByTestId(ID.game)).toBeVisible();
  await expect(b.getByTestId(ID.game)).toBeVisible();
  expect(await dbg(a, (api) => api.view()!.game)).toBe(1);
  expect(UK.btnAgain).toBeTruthy();
  await close();
});
