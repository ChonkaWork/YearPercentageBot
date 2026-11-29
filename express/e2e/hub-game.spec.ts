import { expect, test, type Browser, type Page } from '@playwright/test';
import { dbg, open, playBoth, playByTaps, settleWillow } from './helpers';

async function twoPlayers(browser: Browser): Promise<{ a: Page; b: Page; close(): Promise<void> }> {
  const ca = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const cb = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const a = await ca.newPage();
  const b = await cb.newPage();
  await open(a, 'debug', { name: 'Аня' });
  await open(b, 'debug', { name: 'Борис' });
  return { a, b, close: async () => { await ca.close(); await cb.close(); } };
}

async function createRoom(a: Page): Promise<string> {
  await a.getByTestId('btn-together').click();
  await a.getByTestId('btn-create').click();
  const code = (await a.getByTestId('room-code').textContent())?.trim() ?? '';
  expect(code).toMatch(/^[A-Z0-9]{4}$/);
  return code;
}

async function playAGame(a: Page, b: Page): Promise<void> {
  await expect(a.getByTestId('game-screen')).toBeVisible();
  await expect(b.getByTestId('game-screen')).toBeVisible();
  await playBoth(a, b);
  await expect(a.getByTestId('results-screen')).toBeVisible({ timeout: 30_000 });
  await expect(b.getByTestId('results-screen')).toBeVisible();
}

for (const variant of ['list', 'code'] as const) {
  test(`hub game, join by ${variant}: names, live opponent board, 8 rounds, same results, same map for both, rematch gives the other map`, async ({ browser }) => {
    test.setTimeout(170_000);
    const { a, b, close } = await twoPlayers(browser);
    try {
      await b.getByTestId('btn-together').click();
      await expect(b.getByTestId('lobby-screen')).toBeVisible();
      const code = await createRoom(a);
      await expect(a.getByTestId('lobby-map-note')).toContainText('однакова');   // the default: same map
      if (variant === 'list') {
        await expect(b.getByTestId(`room-map-${code}`)).toContainText('однакова');
        await b.getByTestId(`room-item-${code}`).click();
      } else {
        await b.getByTestId('code-input').fill(code.toLowerCase());   // lower case is upper-cased by the field
        await expect(b.getByTestId('code-input')).toHaveValue(code);
        await b.getByTestId('btn-join').click();
      }
      await expect(a.getByTestId('game-screen')).toBeVisible();
      await expect(b.getByTestId('game-screen')).toBeVisible();

      // each sees the other's name
      await expect(a.getByTestId('game-screen')).toContainText('Борис');
      await expect(b.getByTestId('game-screen')).toContainText('Аня');
      expect(await dbg(a, (api) => api.state().names)).toEqual(['Аня', 'Борис']);

      await settleWillow(a, b);

      // A draws one piece by taps; B's mini board shows it before A is done
      const miniPieces = b.getByTestId('board-opp-mini').locator('[data-piece]');
      const piecesBefore = await miniPieces.count();
      const legal = await dbg(a, (api) => api.legal(0));
      expect(legal.length).toBeGreaterThan(0);
      // die 0 is auto-selected at the start of a round; tapping a selected die would deselect it
      if ((await a.getByTestId('die-0').getAttribute('aria-pressed')) !== 'true') await a.getByTestId('die-0').click();
      await a.getByTestId(`cell-${legal[0].cell}`).click();
      await a.getByTestId('btn-confirm').click();
      await expect(miniPieces).toHaveCount(piecesBefore + 1);
      expect(await dbg(b, (api) => api.state().game?.players[0].done)).toBe(false);
      await expect.poll(() => dbg(a, (api) => api.state().game?.players[0].pending.length)).toBe(1);
      await playByTaps(a);   // A finishes its dice and presses Done

      const maps0 = await dbg(a, (api) => JSON.stringify((api.state().game as unknown as { maps: unknown[] }).maps));
      const [s0, s1] = JSON.parse(maps0) as unknown[];
      expect(s0).toEqual(s1);                                  // same map for both seats
      await playAGame(a, b);

      // same scores on both screens, and they equal the engine's
      const final = await dbg(a, (api) => api.state().game?.final);
      const finalB = await dbg(b, (api) => api.state().game?.final);
      expect(final).toEqual(finalB);
      await expect(a.getByTestId('total-own')).toHaveText(String(final![0].total));
      await expect(a.getByTestId('total-opp')).toHaveText(String(final![1].total));
      await expect(b.getByTestId('total-own')).toHaveText(String(final![1].total));
      await expect(b.getByTestId('total-opp')).toHaveText(String(final![0].total));

      // rematch needs both; both seats get the pair's other map
      await a.getByTestId('btn-rematch').click();
      await expect(a.getByTestId('btn-rematch')).toBeDisabled();
      await expect(a.getByTestId('results-screen')).toBeVisible();
      await b.getByTestId('btn-rematch').click();
      await expect(a.getByTestId('game-screen')).toBeVisible();
      await expect(b.getByTestId('game-screen')).toBeVisible();
      await expect.poll(() => dbg(a, (api) => api.state().game?.round)).toBe(1);
      const maps1 = await dbg(a, (api) => JSON.stringify((api.state().game as unknown as { maps: unknown[] }).maps));
      const [m0a] = JSON.parse(maps0) as unknown[];
      const [m1a, m1b] = JSON.parse(maps1) as unknown[];
      expect(m1a).toEqual(m1b);
      expect(m1a).not.toEqual(m0a);
    } finally {
      await close();
    }
  });
}

test('hub game with different maps chosen in the lobby: the joiner sees the mode and the seats get two maps', async ({ browser }) => {
  const { a, b, close } = await twoPlayers(browser);
  try {
    await a.getByTestId('btn-together').click();
    await b.getByTestId('btn-together').click();
    await a.getByTestId('map-mode-different').click();
    await a.getByTestId('btn-create').click();
    const code = (await a.getByTestId('room-code').textContent())?.trim() ?? '';
    await expect(a.getByTestId('lobby-map-note')).toContainText('Різні мапи');
    await expect(b.getByTestId(`room-map-${code}`)).toContainText('Різні мапи');
    await b.getByTestId(`room-item-${code}`).click();
    await expect(a.getByTestId('game-screen')).toBeVisible();
    const maps = await dbg(a, (api) => JSON.stringify((api.state().game as unknown as { maps: unknown[] }).maps));
    const [m0, m1] = JSON.parse(maps) as unknown[];
    expect(m0).not.toEqual(m1);
  } finally {
    await close();
  }
});
