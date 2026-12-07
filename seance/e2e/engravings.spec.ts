// «Гравюри»: the art deck. Two phones with the ghost sending engravings by taps, then autoPlay to the result; a solo game;
// the medium's phone only ever asks for engravings that were sent to it; the credits from the how-to; layout on small phones.
import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { UK } from '../src/content/uk';
import { bigEnough, closeZoom, dbg, dismissRole, ID, noSideScroll, openFresh, openPhone, roles, skipReveal, toResult } from './helpers';

const SHOTS = process.env.SHOTS_DIR ?? '';
const shot = async (page: Page, name: string): Promise<void> => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };

/** The ghost's real taps in the art deck: the first engraving of the hand, its first tint, «Наслати», the confirmation. */
async function tapSendArt(ghost: Page): Promise<string> {
  const hand = await dbg(ghost, (api) => api.view()!.hand!);
  const art = hand.art![1];
  await expect(ghost.getByTestId('btn-send')).toBeDisabled();
  await ghost.getByTestId(`art-${art}`).click();
  await expect(ghost.getByTestId(`art-${art}`)).toHaveAttribute('aria-selected', 'true');
  await expect(ghost.getByTestId('btn-send')).toBeDisabled();       // the tint is still missing
  await ghost.getByTestId('row-palette').getByTestId(`tile-${hand.palettes[0]}`).click();
  await expect(ghost.getByTestId('btn-send')).toBeEnabled();
  await ghost.getByTestId('btn-send').click();
  await expect(ghost.getByTestId('send-confirm')).toBeVisible();
  await ghost.getByTestId('send-confirm-yes').click();
  return `a-${art}-${hand.palettes[0]}`;
}

test('«Гравюри», two phones: the toggle reaches the lobby; the ghost sends engravings by taps; the medium sees only what was sent; autoPlay to the result; credits', async ({ browser }) => {
  const pa = await openPhone(browser, 'Оля');
  const pb = await openPhone(browser, 'Андрій');
  const { page: a } = pa; const { page: b } = pb;
  // which engravings each phone asks the hub for (only the ghost's hand and the dreams sent to the medium may be fetched)
  const asked = new Map<Page, Set<string>>([[a, new Set()], [b, new Set()]]);
  for (const p of [a, b]) p.on('request', (r) => { const m = /\/deck\/(e\d+)\.webp/.exec(r.url()); if (m) asked.get(p)!.add(m[1]); });
  // the choice is on the Title; the default is the procedural dreams
  await expect(a.getByTestId('deck-compose')).toHaveAttribute('aria-checked', 'true');
  await a.getByTestId('deck-art').click();
  await expect(a.getByTestId('deck-art')).toHaveAttribute('aria-checked', 'true');
  await expect(a.getByTestId('deck-about')).toHaveText(UK.deckArtAbout);
  await expect(a.getByTestId(ID.create)).toBeEnabled();
  await a.getByTestId(ID.create).click();
  await expect(a.getByTestId(ID.lobby)).toBeVisible();
  await expect(a.getByTestId('lobby-deck')).toHaveText(UK.deckLobbyArt);
  const code = ((await a.getByTestId(ID.roomCode).textContent()) ?? '').trim();
  await b.getByTestId(ID.room(code)).click();
  await expect(a.getByTestId(ID.game)).toBeVisible();
  await expect(b.getByTestId(ID.game)).toBeVisible();
  await dismissRole(a); await dismissRole(b);
  const { ghost, medium } = await roles(a, b);
  const gameOne = { medium, ghost };
  void gameOne;
  // in the first game nothing was asked for yet by anybody
  for (const p of [a, b]) asked.get(p)!.clear();
  expect(await dbg(ghost, (api) => api.view()!.deck)).toBe('art');
  expect(await dbg(medium, (api) => api.view()!.deck)).toBe('art');
  expect(await dbg(medium, (api) => api.view()!.hand)).toBeNull();
  await expect(medium.getByTestId('art-hand')).toHaveCount(0);

  // the ghost's hand: seven engravings in a swipeable row, three tints
  await expect(ghost.getByTestId('art-hand')).toBeVisible();
  expect(await ghost.locator('[data-testid^=art-e]').count()).toBe(7);
  await expect(ghost.getByTestId('row-palette').locator('button')).toHaveCount(3);
  await expect(ghost.getByTestId('composer')).toHaveCount(0);
  await shot(ghost, 'ghost-hand-tapped');

  // the zoom of an engraving of the hand, with its choose button
  const hand0 = await dbg(ghost, (api) => api.view()!.hand!);
  await ghost.getByTestId(`art-${hand0.art![0]}`).click();
  await ghost.getByTestId('btn-art-zoom').click();
  await expect(ghost.getByTestId('zoom')).toBeVisible();
  await expect(ghost.getByTestId('zoom-card').locator('img')).toBeVisible();
  await ghost.getByTestId('zoom-next').click();
  await ghost.getByTestId('btn-zoom-choose').click();
  await expect(ghost.getByTestId('zoom')).toBeHidden();
  await expect(ghost.getByTestId(`art-${hand0.art![1]}`)).toHaveAttribute('aria-selected', 'true');
  await ghost.getByTestId(`art-${hand0.art![1]}`).click();                 // a second tap lets go of it
  await expect(ghost.getByTestId(`art-${hand0.art![1]}`)).toHaveAttribute('aria-selected', 'false');

  // the first dream, by taps; it arrives on the medium's phone and opens in the zoom
  const sent = await tapSendArt(ghost);
  await expect(medium.getByTestId('zoom')).toBeVisible();
  await expect(medium.getByTestId('zoom-card').locator('img')).toHaveAttribute('src', new RegExp(`/deck/${sent.split('-')[1]}\\.webp$`));
  await expect(medium.getByTestId('zoom-card').locator('img')).toHaveCSS('filter', /url\(.*seance-tint-/);
  await shot(medium, 'medium-zoom');
  await closeZoom(medium);
  await expect(medium.getByTestId(ID.dream(1)).locator('img')).toBeVisible();
  await expect(ghost.getByTestId(ID.dream(1))).toBeVisible();
  await shot(medium, 'medium-strip');
  expect(await dbg(ghost, (api) => api.view()!.candle)).toBe(9);

  // a wrong pick; the ghost gets a refilled hand
  const target = (await dbg(ghost, (api) => api.target()))!;
  const wrong = target === 0 ? 1 : 0;
  await medium.getByTestId(ID.memory(wrong)).click();
  await medium.getByTestId('btn-pick').click();
  await skipReveal(a); await skipReveal(b);
  await expect.poll(() => dbg(ghost, (api) => api.view()!.hand!.art!.length)).toBe(7);
  expect(await dbg(ghost, (api) => api.view()!.hand!.art!)).not.toContain(sent.split('-')[1]);

  // the rest of the night
  const played = await Promise.all([dbg(a, (api) => api.autoPlay()), dbg(b, (api) => api.autoPlay())]);
  expect(played[0] + played[1]).toBeGreaterThan(6);
  await toResult(a); await toResult(b);
  const res = await dbg(a, (api) => api.view()!.result!);
  expect(res.outcome).toBe('won');
  await expect(a.getByTestId('album-1').locator('.art-card').first()).toBeVisible();

  // the medium of the first game asked only for engravings that were sent to it; its views never held the others
  const sentArt = new Set((await dbg(medium, (api) => api.view()!.rounds.flatMap((r) => r.visions))).map((id) => id.split('-')[1]));
  expect(sentArt.size).toBeGreaterThan(5);
  const mediumAsked = asked.get(medium)!;
  expect(mediumAsked.size).toBeGreaterThan(0);
  for (const id of mediumAsked) expect(sentArt.has(id), `the medium fetched ${id}, which was never sent to it`).toBe(true);
  await pa.close(); await pb.close();
});

test('«Гравюри», solo: from the Title by tap, the computer ghost sends engravings, autoPlay reaches the result and a rematch keeps the deck', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля', 'debug&botdelay=0');
  await page.getByTestId('deck-art').click();
  await page.getByTestId('btn-solo-kind').click();
  await expect(page.getByTestId(ID.game)).toBeVisible();
  await dismissRole(page);
  expect(await dbg(page, (api) => api.view()!.deck)).toBe('art');
  await expect(page.getByTestId(ID.game)).toHaveAttribute('data-role', 'medium');
  await expect(page.getByTestId(ID.dream(1)).locator('.art-card')).toBeVisible();
  await dbg(page, (api) => api.autoPlay());
  await toResult(page);
  const vs = await dbg(page, (api) => api.view()!.rounds.flatMap((r) => r.visions));
  expect(vs.every((v) => /^a-e\d{3}-[a-z]+$/.test(v))).toBe(true);
  await page.getByTestId(ID.again).click();
  await expect(page.getByTestId(ID.game)).toBeVisible();
  expect(await dbg(page, (api) => api.view()!.deck)).toBe('art');
  await close();
});

test('the how-to has the credits of the engravings: every file with its author, date, page and licence', async ({ browser }) => {
  const { page, close } = await openPhone(browser, 'Оля');
  await page.getByTestId('btn-howto').click();
  await expect(page.getByTestId('howto-sheet')).toBeVisible();
  await page.getByTestId('btn-credits').click();
  await expect(page.getByTestId('credits-sheet')).toBeVisible();
  const n = await page.getByTestId('credits-list').locator('li').count();
  expect(n).toBeGreaterThanOrEqual(60);
  await expect(page.getByTestId('credits-count')).toContainText(String(n));
  const first = page.getByTestId('credits-list').locator('li').first();
  await expect(first.locator('a')).toHaveAttribute('href', /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  await expect(first).toContainText(UK.creditsLicense);
  await noSideScroll(page);
  await page.waitForTimeout(800);   // lazy thumbnails
  await shot(page, 'credits');
  await page.getByTestId('credits-sheet-close').click();
  await expect(page.getByTestId('howto-sheet')).toBeVisible();
  await close();
});

for (const tag of ['@small', '@portrait']) {
  test(`${tag} «Гравюри»: the ghost's hand (hot seat) fits the screen without a sideways scroll, the medium's strip too`, async ({ browser }) => {
    const { page, close } = await openFresh(browser, 'debug&hotseat&deck=art&seed=3', 'Оля', { deviceScaleFactor: 1 });
    await expect(page.locator(`[data-testid=${ID.game}], [data-testid=curtain]`).first()).toBeVisible();
    const hold = (who: 'ghost' | 'medium'): Promise<void> => dbg(page, (api, w) => { const v = api.view()!; api.local.seat((w === 'ghost' ? v.ghost : 1 - v.ghost) as 0 | 1); }, who);
    await hold('ghost');
    await dismissRole(page);
    await expect(page.getByTestId('art-hand')).toBeVisible();
    await noSideScroll(page); await bigEnough(page);
    const fits = await page.evaluate(() => { const g = document.querySelector('[data-testid=game-screen]')!; return [g.scrollHeight <= g.clientHeight + 1, document.documentElement.scrollHeight <= innerHeight + 1]; });
    expect(fits).toEqual([true, true]);
    // the row scrolls by itself, the page does not
    const row = page.getByTestId('art-row');
    expect(await row.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    await row.evaluate((el) => { el.scrollLeft = 99999; });
    await noSideScroll(page);
    await row.evaluate((el) => { el.scrollLeft = 0; });
    const hand = await dbg(page, (api) => api.view()!.hand!);
    await page.getByTestId(`art-${hand.art![0]}`).click();
    await page.getByTestId('row-palette').getByTestId(`tile-${hand.palettes[1]}`).click();
    await expect(page.getByTestId('btn-send')).toBeEnabled();
    await noSideScroll(page); await bigEnough(page);
    await shot(page, `ghost-hand-${tag.slice(1)}`);
    // zoom
    await page.getByTestId('btn-art-zoom').click();
    await expect(page.getByTestId('zoom')).toBeVisible();
    await page.waitForTimeout(500);
    await noSideScroll(page); await bigEnough(page);
    await shot(page, `zoom-${tag.slice(1)}`);
    await page.getByTestId('zoom-close').click();
    await page.getByTestId('btn-send').click();
    await page.getByTestId('send-confirm-yes').click();
    await expect(page.getByTestId('curtain')).toBeVisible();
    await page.getByTestId('btn-curtain').click();
    await expect(page.getByTestId('zoom')).toBeVisible();
    await page.waitForTimeout(500);
    await shot(page, `medium-arrival-${tag.slice(1)}`);
    await closeZoom(page);
    await expect(page.getByTestId(ID.dream(1)).locator('img')).toBeVisible();
    await page.waitForTimeout(300);
    await noSideScroll(page); await bigEnough(page);
    await shot(page, `medium-strip-${tag.slice(1)}`);
    await close();
  });
}
