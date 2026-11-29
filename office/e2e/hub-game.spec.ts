import { expect, test } from '@playwright/test';
import { UI } from '../src/content/uk';
import { dbg, ID, phase, seatBoth } from './helpers';

test('hub game: two phones play a whole game by __office.play(), both reach the result with mirrored titles, «Ще партію» starts round 1', async ({ browser }) => {
  test.setTimeout(240_000);
  const { a, b, close } = await seatBoth(browser);
  try {
    expect(await dbg(a, (api) => api.state().names)).toEqual(['Оля', 'Андрій']);
    expect(await dbg(b, (api) => api.state().seat)).toBe(1);
    expect(await dbg(a, (api) => api.state().code)).toBe('1111');

    await Promise.all([a, b].map((p) => dbg(p, (api) => api.play())));

    await expect(a.getByTestId(ID.result)).toBeVisible({ timeout: 30_000 });
    await expect(b.getByTestId(ID.result)).toBeVisible({ timeout: 30_000 });
    const va = await dbg(a, (api) => api.view()!);
    const vb = await dbg(b, (api) => api.view()!);
    expect(va.phase).toBe('done');
    expect(vb.winner).toBe(va.winner);
    expect(vb.history).toEqual(va.history);
    const title = (seat: 0 | 1): string => (va.winner === 'draw' ? UI.drawTitle : va.winner === seat ? UI.winTitle : UI.loseTitle);
    await expect(a.getByTestId(ID.result)).toContainText(title(0));
    await expect(b.getByTestId(ID.result)).toContainText(title(1));
    if (va.winner !== 'draw') expect(title(0)).not.toBe(title(1));

    // «Ще партію»: both vote, round 1 of a new game starts at once
    await a.getByTestId(ID.again).click();
    await expect.poll(() => dbg(b, (api) => api.view()!.again)).toEqual([true, false]);
    await b.getByTestId(ID.again).click();
    await expect(a.getByTestId(ID.game)).toBeVisible();
    await expect(b.getByTestId(ID.game)).toBeVisible();
    expect(await phase(b)).toBe('recruit');
    expect(await dbg(a, (api) => api.view()!.round)).toBe(1);
    expect(await dbg(a, (api) => api.view()!.me.health)).toBe(40);
  } finally {
    await close();
  }
});
