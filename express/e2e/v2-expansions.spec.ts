import { expect, test } from '@playwright/test';
import { dbg2, open2, playByTaps2, tapDie2, twoPlayers2 } from './helpers2';

test('night expansions are off by default: no expansion dice, seven rounds', async ({ page }) => {
  await open2(page, 'debug&seed=21');
  await expect(page.getByTestId('exp-switch')).toBeVisible();
  await expect(page.getByTestId('exp-rivers')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('exp-lakes')).toHaveAttribute('aria-pressed', 'false');
  await page.getByTestId('btn-solo').click();
  await expect(page.getByTestId('game2-screen')).toBeVisible();
  await expect(page.getByTestId('dice2-exp')).toHaveCount(0);
  await expect(page.getByTestId('round2-label')).toContainText('1 / 7');
  expect(await dbg2(page, (api) => api.state().game?.expansions)).toEqual({ rivers: false, lakes: false });
});

test('the toggles persist, show only for «Нічний рейс», and one expansion brings only its own dice', async ({ page }) => {
  await open2(page, 'debug&seed=22');
  await page.getByTestId('exp-rivers').click();
  await expect(page.getByTestId('exp-rivers')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByTestId('exp-rivers')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('exp-lakes')).toHaveAttribute('aria-pressed', 'false');
  await page.getByTestId('rules-pax').click();
  await expect(page.getByTestId('exp-switch')).toHaveCount(0);
  await page.getByTestId('rules-night').click();
  await page.getByTestId('btn-solo').click();
  await expect(page.getByTestId('game2-screen')).toHaveAttribute('data-expansions', 'r');
  for (const i of [4, 5]) await expect(page.getByTestId(`die2-${i}`)).toBeVisible();
  for (const i of [6, 7]) await expect(page.getByTestId(`die2-${i}`)).toHaveCount(0);
  await expect(page.getByTestId('round2-label')).toContainText('1 / 6');
});

test('night solo with both expansions: river and lake dice drawn by taps, one skipped, six rounds, results with the river and lake rows @small', async ({ page }) => {
  test.setTimeout(150_000);
  await open2(page, 'debug&seed=31');
  await page.getByTestId('exp-rivers').click();
  await page.getByTestId('exp-lakes').click();
  await page.getByTestId('btn-solo').click();
  await expect(page.getByTestId('game2-screen')).toHaveAttribute('data-expansions', 'rl');
  await expect(page.getByTestId('round2-label')).toContainText('1 / 6');
  for (const i of [4, 5, 6, 7]) await expect(page.getByTestId(`die2-${i}`)).toBeVisible();
  await expect(page.getByTestId('dice2-exp-label')).toContainText('можна пропустити');
  const faces = await dbg2(page, (api) => { const d = api.state().game!.dice; return { rivers: d.rivers, lakes: d.lakes }; });
  expect(faces.rivers).toHaveLength(2);
  expect(faces.lakes).toHaveLength(2);

  // the route dice by taps, then a river die and a lake die by taps; the other two expansion dice are skipped
  for (const die of [0, 1, 2, 3]) await tapDie2(page, die);
  const river = (await tapDie2(page, 4)) ? 4 : (await tapDie2(page, 5)) ? 5 : 0;
  const lake = (await tapDie2(page, 6)) ? 6 : (await tapDie2(page, 7)) ? 7 : 0;
  expect(river).not.toBe(0);
  expect(lake).not.toBe(0);
  await expect(page.getByTestId(`die2-${river}`)).toHaveAttribute('data-used', '1');
  await expect(page.getByTestId(`die2-${lake}`)).toHaveAttribute('data-used', '1');
  await expect(page.getByTestId(`die2-${river === 4 ? 5 : 4}`)).toHaveAttribute('data-used', '0');
  await expect(page.getByTestId(`die2-${lake === 6 ? 7 : 6}`)).toHaveAttribute('data-used', '0');
  await expect(page.getByTestId('btn2-done')).toHaveAttribute('data-enabled', '1');   // the skipped expansion dice do not hold Done back
  const mine = await dbg2(page, (api) => { const s = api.state(); return s.game!.players[s.seat].pieces.map((p) => p.kind); });
  expect(mine.some((k) => k.startsWith('river') || k.startsWith('bridge'))).toBe(true);
  expect(mine.some((k) => k.startsWith('lake') || k.startsWith('pier'))).toBe(true);

  // the notebook has the river and lake rows
  await page.getByTestId('btn-notebook').click();
  await expect(page.getByTestId('nb-river')).toBeVisible();
  await expect(page.getByTestId('nb-lake')).toBeVisible();
  await page.getByTestId('sheet-close').click();

  await page.getByTestId('btn2-done').click();
  await expect.poll(() => dbg2(page, (api) => api.state().game?.round), { timeout: 30_000 }).toBe(2);

  await dbg2(page, (api) => api.fast(true));
  await dbg2(page, (api) => api.playToSealed());
  await expect(page.getByTestId('sealed-overlay')).toBeVisible();
  const g = await dbg2(page, (api) => { const x = api.state().game!; return { round: x.round, phase: x.phase }; });
  expect(g).toEqual({ round: 6, phase: 'sealed' });
  await dbg2(page, (api) => api.playToEnd());
  await expect(page.getByTestId('results2-screen')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('ledger-river')).toBeVisible();
  await expect(page.getByTestId('ledger-lake')).toBeVisible();
  const final = await dbg2(page, (api) => api.state().game?.final);
  expect(final![0].river).toBeDefined();
  expect(final![0].lake).toBeDefined();
  await expect(page.getByTestId('ledger-river-own')).toHaveAttribute('data-value', String(final![0].river!.points));
  await expect(page.getByTestId('ledger-lake-own')).toHaveAttribute('data-value', String(final![0].lake!.points));
  await expect(page.getByTestId('ledger-river-opp')).toHaveAttribute('data-value', String(final![1].river!.points));
  await expect(page.getByTestId('ledger-total-own')).toHaveAttribute('data-value', String(final![0].total));
  await expect(page.getByTestId('total2-own')).toHaveText(String(final![0].total));
});

test('the reveal runs a river step and a lake step for each player', async ({ page }) => {
  test.setTimeout(150_000);
  await open2(page, 'debug&seed=32');
  await page.getByTestId('exp-rivers').click();
  await page.getByTestId('exp-lakes').click();
  await page.getByTestId('btn-solo').click();
  await dbg2(page, (api) => api.fast(true));
  await dbg2(page, (api) => api.playToSealed());
  await dbg2(page, (api) => api.fast(false));
  await page.getByTestId('btn-ready').click();
  await expect(page.getByTestId('results2-screen')).toHaveAttribute('data-mode', 'reveal', { timeout: 20_000 });
  const seen = new Set<string>();
  for (let i = 0; i < 60 && seen.size < 2; i++) {
    const cat = await dbg2(page, (api) => api.reveal().cat);
    if (cat === 'river' || cat === 'lake') {
      seen.add(cat);
      await expect(page.getByTestId('reveal-title')).toHaveText(cat === 'river' ? 'Річка' : 'Озеро');
    }
    await page.getByTestId('reveal-stage').click({ position: { x: 10, y: 10 } });
    await page.waitForTimeout(150);
  }
  expect([...seen].sort()).toEqual(['lake', 'river']);
  await page.getByTestId('btn-reveal-skip').click();
  await expect(page.getByTestId('results2-screen')).toHaveAttribute('data-mode', 'results');
});

test('hub: the creator picks the expansions in the lobby and both players play with them', async ({ browser }) => {
  test.setTimeout(120_000);
  const { a, b, close } = await twoPlayers2(browser);
  try {
    await a.getByTestId('btn-together').click();
    await expect(a.getByTestId('lobby-screen')).toBeVisible();
    await a.getByTestId('rules-night').click();
    await a.getByTestId('exp-lakes').click();
    await expect(a.getByTestId('exp-lakes')).toHaveAttribute('aria-pressed', 'true');
    await a.getByTestId('btn-create').click();
    await expect(a.getByTestId('room-code')).toBeVisible();
    const code = (await a.getByTestId('room-code').textContent())?.trim() ?? '';
    await b.getByTestId('btn-together').click();
    await expect(b.getByTestId(`room-rules-${code}`)).toContainText('Озера');
    await b.getByTestId(`room-item-${code}`).click();
    for (const p of [a, b]) {
      await expect(p.getByTestId('game2-screen')).toBeVisible();
      await expect(p.getByTestId('game2-screen')).toHaveAttribute('data-expansions', 'l');
      await expect(p.getByTestId('die2-6')).toBeVisible();
      await expect(p.getByTestId('die2-4')).toHaveCount(0);
      await expect(p.getByTestId('round2-label')).toContainText('1 / 6');
    }
    const [da, db] = await Promise.all([dbg2(a, (api) => api.state().game!.dice.lakes), dbg2(b, (api) => api.state().game!.dice.lakes)]);
    expect(da).toEqual(db);
  } finally {
    await close();
  }
});

test('a player may draw nothing from the expansion dice at all', async ({ page }) => {
  await open2(page, 'debug&seed=33');
  await page.getByTestId('exp-lakes').click();
  await page.getByTestId('btn-solo').click();
  await expect(page.getByTestId('game2-screen')).toBeVisible();
  const drawn = await playByTaps2(page, { done: true });
  expect(drawn).toBeGreaterThan(0);
  await expect(page.getByTestId('done2-own')).toHaveAttribute('data-done', '1');
  expect(await dbg2(page, (api) => { const s = api.state(); return s.game!.players[s.seat].pieces.filter((p) => p.kind.startsWith('lake') || p.kind.startsWith('pier')).length; })).toBe(0);
});

async function noHScroll(page: import('@playwright/test').Page, what: string): Promise<void> {
  const r = await page.evaluate(() => {
    const over: string[] = [];
    const check = (el: Element, name: string): void => { if (el.scrollWidth > el.clientWidth) over.push(`${name} ${el.scrollWidth}>${el.clientWidth}`); };
    check(document.documentElement, 'html');
    check(document.body, 'body');
    document.querySelectorAll('[data-testid$="-screen"]').forEach((el) => check(el, (el as HTMLElement).dataset.testid ?? 'screen'));
    return over;
  });
  expect(r, `${what}: horizontal overflow`).toEqual([]);
}
async function within(page: import('@playwright/test').Page, testId: string): Promise<void> {
  const vp = page.viewportSize()!;
  await expect.poll(async () => {
    const box = await page.getByTestId(testId).boundingBox();
    if (!box) return `${testId} has no box`;
    if (box.x < -0.5 || box.y < -0.5 || box.x + box.width > vp.width + 0.5 || box.y + box.height > vp.height + 0.5) return `${testId} out of the viewport: ${JSON.stringify(box)}`;
    return 'ok';
  }, { timeout: 4000 }).toBe('ok');
}

test('layout with both expansions on: the title, the tray with expansion dice, the how-to and the results fit the phone @portrait @small', async ({ page }) => {
  test.setTimeout(150_000);
  await open2(page, 'debug&seed=34');
  await page.getByTestId('exp-rivers').click();
  await page.getByTestId('exp-lakes').click();
  await noHScroll(page, 'title');
  for (const id of ['btn-together', 'btn-solo', 'btn-howto', 'btn-settings', 'rules-night', 'exp-rivers', 'exp-lakes']) await within(page, id);

  await page.getByTestId('btn-howto').click();
  await expect(page.getByTestId('howto2-screen')).toBeVisible();
  await expect(page.getByTestId('howto2-card-7')).toBeAttached();       // eight cards: six base ones and one per expansion
  await noHScroll(page, 'how-to');
  await within(page, 'howto2-next');
  await page.getByTestId('howto2-close').click();

  await page.getByTestId('btn-solo').click();
  await expect(page.getByTestId('game2-screen')).toBeVisible();
  await noHScroll(page, 'game');
  for (const id of ['board2-own', 'die2-0', 'die2-3', 'die2-4', 'die2-5', 'die2-6', 'die2-7', 'dice2-exp-label', 'specials-row', 'btn2-rotate', 'btn2-flip', 'btn2-undo', 'btn2-done', 'tray2']) await within(page, id);
  const vp = page.viewportSize()!;
  const board = (await page.getByTestId('board2-own').boundingBox())!;
  expect(board.width).toBeGreaterThan(Math.min(vp.width - 40, 300));
  // the ghost of an expansion die brings the confirm button, which fits too
  await page.getByTestId('die2-6').click();
  await page.getByTestId('c2-24').click();
  await within(page, 'btn2-confirm');
  await noHScroll(page, 'game with a ghost');
  await dbg2(page, (api) => api.fast(true));
  await page.getByTestId('btn-notebook').click();
  await expect(page.getByTestId('nb-lake')).toBeVisible();
  await noHScroll(page, 'notebook');
  await page.getByTestId('sheet-close').click();
});
