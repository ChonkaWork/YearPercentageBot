import { expect, test } from '@playwright/test';
import { dbg, ID, phase, playBoth, seatTwo, startGame } from './helpers';

test('hub game: room list, ready, three picks of each by real taps, the rest by auto, same result, rematch flips the first seat', async ({ browser }) => {
  test.setTimeout(170_000);
  const { a, b, code, close } = await seatTwo(browser);
  try {
    expect(code).toBe('1111');
    expect(await dbg(a, (api) => api.state().names)).toEqual(['Оля', 'Андрій']);
    expect(await dbg(b, (api) => api.state().seat)).toBe(1);
    await expect(a.getByTestId(ID.setup)).toContainText('Андрій');
    await expect(b.getByTestId(ID.setup)).toContainText('Оля');

    await startGame(a, b);
    const first = await dbg(a, (api) => api.view()!.first);
    expect(await dbg(b, (api) => api.view()!.first)).toBe(first);

    await playBoth(a, b, [3, 3]);

    await expect(a.getByTestId(ID.result)).toBeVisible({ timeout: 30_000 });
    await expect(b.getByTestId(ID.result)).toBeVisible({ timeout: 30_000 });
    await dbg(a, (api) => api.reveal.skip());
    await dbg(b, (api) => api.reveal.skip());
    const ra = await dbg(a, (api) => api.view()!.result);
    const rb = await dbg(b, (api) => api.view()!.result);
    expect(ra).not.toBeNull();
    expect(rb).toEqual(ra);
    expect(ra!.steps.at(-1)!.running).toEqual(ra!.totals);
    // both pages show the same totals and the same winner
    for (const p of [a, b]) {
      await expect(p.getByTestId(ID.result)).toContainText(String(ra!.totals[0]));
      await expect(p.getByTestId(ID.result)).toContainText(String(ra!.totals[1]));
    }

    // rematch: both vote, game 2 starts in setup with the other first seat
    await a.getByTestId(ID.again).click();
    await expect.poll(() => dbg(b, (api) => api.view()!.again)).toEqual([true, false]);
    await b.getByTestId(ID.again).click();
    await expect(a.getByTestId(ID.setup)).toBeVisible();
    await expect(b.getByTestId(ID.setup)).toBeVisible();
    expect(await dbg(a, (api) => api.view()!.game)).toBe(2);
    expect(await dbg(a, (api) => api.view()!.first)).toBe(first === 0 ? 1 : 0);
    expect(await phase(b)).toBe('setup');
  } finally {
    await close();
  }
});
