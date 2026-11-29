import { expect, test } from '@playwright/test';
import { dbg, ID, playBoth, seatTwo, startGame, tapOnePick, turn } from './helpers';

test('reconnect: a cut link shows the banner on both phones and heals with the same state; a reloaded page keeps its seat', async ({ browser }) => {
  test.setTimeout(170_000);
  const { a, b, code, close } = await seatTwo(browser);
  try {
    await startGame(a, b);
    // a few picks, so that there is something to keep
    for (let i = 0; i < 5; i++) {
      const seat = await turn(a);
      const page = seat === 0 ? a : b;
      if (i === 0) await tapOnePick(page);
      else await dbg(page, (api) => api.auto('toad'));
      await expect.poll(() => dbg(a, (api) => api.view()!.last?.seq)).toBe(2 + i + 1);   // two `ready` intents come first
    }
    const keep = await dbg(a, (api) => JSON.stringify(api.view()));

    await dbg(a, (api) => api.net.cut(3000));
    await expect(a.getByTestId(ID.banner)).toBeVisible({ timeout: 8_000 });
    await expect(b.getByTestId(ID.banner)).toBeVisible({ timeout: 8_000 });     // «партнер поза зв'язком»
    await expect(a.getByTestId(ID.banner)).toBeHidden({ timeout: 20_000 });
    await expect(b.getByTestId(ID.banner)).toBeHidden({ timeout: 20_000 });
    expect(await dbg(a, (api) => api.state().link)).toBe('online');
    expect(await dbg(a, (api) => JSON.stringify(api.view()))).toBe(keep);

    // reload B: the saved seat rejoins on its own
    const seatB = await dbg(b, (api) => api.state().seat);
    await b.reload();
    await expect(b.getByTestId(ID.game)).toBeVisible({ timeout: 15_000 });
    await b.waitForFunction(() => '__swamp' in window);
    expect(await dbg(b, (api) => api.state().seat)).toBe(seatB);
    expect(await dbg(b, (api) => api.state().code)).toBe(code);
    expect(await dbg(b, (api) => api.view()!.last?.seq)).toBe(7);
    await expect(b.getByTestId(ID.game)).toContainText('Оля');

    await playBoth(a, b);
    await expect(a.getByTestId(ID.result)).toBeVisible({ timeout: 30_000 });
    await expect(b.getByTestId(ID.result)).toBeVisible({ timeout: 30_000 });
  } finally {
    await close();
  }
});
