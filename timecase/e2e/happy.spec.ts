// The whole flow through the UI (docs/PLAN.md 13.3): create, join, the brief, the first beat across time by taps, the case by step() in turns,
// the final answered by taps, the result and the epilogue. Plus the redaction of the DOM.
import { expect, test, type Page } from '@playwright/test';
import { SOLUTION_ANSWERS } from '../src/game/solution';
import { UK } from '../src/content/uk';
import { dbg, ID, noSideScroll, phase, readyBoth, seatTwo, stepUntil } from './helpers';

/** A real touch on a clock part, wherever it is on screen now (the 3D clock has no per-part buttons you could click). */
async function tapPart(p: Page, part: string): Promise<void> {
  await expect.poll(() => dbg(p, (api, n) => api.clock.point(n), part), { timeout: 10_000 }).not.toBeNull();
  await p.waitForTimeout(400);                                       // the camera settles
  const pt = (await dbg(p, (api, n) => api.clock.point(n), part))!;
  await p.touchscreen.tap(pt.x, pt.y);
}

test('two phones: brief, the first signal across time by taps, the case, the final by taps, the result', async ({ browser }) => {
  const s = await seatTwo(browser);
  const { a, b } = s;
  expect(s.code).toMatch(/^[A-Z0-9]{4}$/);

  // brief: each phone knows its own time and the partner's; swap clears nothing it should not and works from either phone
  await expect(a.getByTestId('my-side')).toContainText('Ніч');
  await expect(b.getByTestId('my-side')).toContainText('Архів');
  await expect(a.getByTestId('partner-side')).toContainText('Архів');
  await expect(a.getByTestId('partner-side')).toContainText('Андрій');
  await expect(a.getByTestId('side-card')).toHaveAttribute('data-side', 'past');
  await expect(b.getByTestId('side-card')).toHaveAttribute('data-side', 'present');
  await a.getByTestId(ID.swap).click();
  await expect(a.getByTestId('my-side')).toContainText('Архів');
  await expect(b.getByTestId('my-side')).toContainText('Ніч');
  await b.getByTestId(ID.swap).click();
  await expect(a.getByTestId('my-side')).toContainText('Ніч');
  await a.getByTestId(ID.ready).click();
  await expect(a.getByTestId('ready-status')).toContainText(UK.readyYou);
  await expect(b.getByTestId('ready-status')).toContainText('Оля');
  await b.getByTestId(ID.ready).click();
  await expect(a.getByTestId(ID.game)).toBeVisible();
  await expect(b.getByTestId(ID.game)).toBeVisible();

  // the frame: two looks, the side chips, the sync card over the scene
  await expect(a.getByTestId(ID.game)).toHaveAttribute('data-side', 'past');
  await expect(b.getByTestId(ID.game)).toHaveAttribute('data-side', 'present');
  expect(await a.evaluate(() => document.documentElement.getAttribute('data-side'))).toBe('past');
  await expect(a.getByTestId('side-chip')).toContainText('Ніч');
  await expect(b.getByTestId('side-chip')).toContainText('Архів');
  await expect(a.getByTestId('sync-card')).toContainText(UK.syncPast);
  await expect(b.getByTestId('sync-card')).toContainText(UK.syncPresent);
  await expect(a.getByTestId('count-mine')).toContainText('1 з 14');
  await expect(b.getByTestId('count-partner')).toContainText('1 з 14');
  const bg = async (p: Page): Promise<string> => p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await bg(a)).not.toBe(await bg(b));

  // the first beat: Архів names a time aloud (2:15), Ніч takes the hands there with the steppers, the museum hands turn
  await b.getByTestId(ID.tab('clock')).click();
  await a.getByTestId('btn-sync-clock').click();
  await expect(b.getByTestId(ID.clockTime)).toContainText('9:45');
  await tapPart(a, 'dial');                                           // first time: the card of the dial
  await a.getByTestId('btn-card-close').click();
  await tapPart(a, 'dial');                                           // then the hands sheet
  await expect(a.getByTestId('hands-sheet')).toBeVisible();
  for (let i = 0; i < 5; i++) await a.getByTestId('hands-h-plus').click();
  for (let i = 0; i < 6; i++) await a.getByTestId('hands-m-plus').click();
  await a.getByTestId('btn-hands-set').click();
  await expect(b.getByTestId(ID.clockTime)).toContainText('2:15');
  await expect(b.getByTestId('toast')).toContainText(UK.syncDone);
  await expect(a.getByTestId('toast')).toBeVisible();
  expect(await dbg(b, (api) => api.view()?.synced)).toBe(true);
  await b.getByTestId(ID.tab('scene')).click();
  await expect(b.getByTestId('sync-card')).toHaveCount(0);
  await noSideScroll(a);
  await noSideScroll(b);

  // the case by scripted steps in turns, up to the final
  await stepUntil(a, b, async () => (await phase(a)) === 'final' && (await phase(b)) === 'final');
  await expect(a.getByTestId(ID.final)).toBeVisible();
  await expect(b.getByTestId(ID.final)).toBeVisible();
  await expect(a.getByTestId('final-screen')).toHaveCount(1);
  expect(await a.evaluate(() => document.documentElement.getAttribute('data-side'))).toBeNull();

  // the final by taps: answers are shared, the lock needs all five
  await expect(a.getByTestId(ID.lock)).toBeDisabled();
  const ids = Object.keys(SOLUTION_ANSWERS);
  for (const [i, q] of ids.entries()) {
    const taker = i % 2 === 0 ? a : b;
    await taker.getByTestId(`option-${q}-${SOLUTION_ANSWERS[q]}`).click();
    const other = taker === a ? b : a;
    await expect(other.getByTestId(`option-${q}-${SOLUTION_ANSWERS[q]}`)).toHaveAttribute('aria-checked', 'true');
  }
  await expect(a.getByTestId(ID.lock)).toBeEnabled();
  await a.getByTestId(ID.lock).click();
  await expect(a.getByTestId('lock-status')).toContainText(UK.lockYou);
  await expect(b.getByTestId('lock-status')).toContainText('Оля');
  await b.getByTestId(ID.lock).click();
  await expect(a.getByTestId(ID.result)).toBeVisible();
  await expect(b.getByTestId(ID.result)).toBeVisible();

  // result: three stars, the epilogue, what was missed
  await expect(b.getByTestId('result-stars')).toContainText('★★★');
  await expect(a.getByTestId('result-score')).toContainText('100');
  const epi = await dbg(a, (api) => api.view()!.result!.epilogue.title);
  await expect(a.getByTestId('epilogue')).toContainText(epi);
  await expect(a.getByTestId('result-missed')).toBeVisible();
  for (const q of ids) await expect(a.getByTestId(`line-${q}`)).toHaveClass(/ok/);

  // again: both vote, the sides swap, a fresh brief
  await a.getByTestId(ID.again).click();
  await expect(b.getByTestId('again-status')).toContainText('Оля');
  await b.getByTestId(ID.again).click();
  await expect(a.getByTestId(ID.brief)).toBeVisible();
  await expect(a.getByTestId('my-side')).toContainText('Архів');
  await expect(b.getByTestId('my-side')).toContainText('Ніч');
  await s.close();
});

test('redaction in the DOM: a phone never shows a text of the other time', async ({ browser }) => {
  const s = await seatTwo(browser);
  const { a, b } = s;
  await readyBoth(a, b);
  const only2026 = ['Гриньків', '1408', 'Сховок Б', 'конюшина, маківка'];
  const only1936 = ['маківка, жолудь'];
  const scan = async (p: Page, bad: string[], where: string): Promise<void> => {
    const html = await p.evaluate(() => document.documentElement.innerHTML);
    for (const w of bad) expect(html.includes(w), `${where}: "${w}" is in the DOM`).toBe(false);
  };
  const showAll = async (p: Page): Promise<void> => {
    const ids = await dbg(p, (api) => api.view()!.opened.map((n) => n.id));
    for (const id of ids) { await dbg(p, (api, n) => api.ui.show(n), id); await p.waitForTimeout(40); await scan(p, p === a ? only2026 : only1936, `node ${id}`); }
    await dbg(p, (api) => api.ui.show(null));
  };
  await stepUntil(a, b, async () => ((await dbg(a, (api) => api.view()!.clock.drawer)) === 'unlocked') && ((await dbg(b, (api) => api.view()!.clock.drawer)) === 'unlocked'));
  for (const tab of ['scene', 'clock', 'papers', 'notebook'] as const) {
    for (const p of [a, b]) { await p.getByTestId(ID.tab(tab)).click(); await scan(p, p === a ? only2026 : only1936, `tab ${tab}`); }
  }
  await showAll(a);
  await showAll(b);
  await stepUntil(a, b, async () => (await phase(a)) === 'final' && (await phase(b)) === 'final');
  for (const p of [a, b]) {
    await scan(p, p === a ? only2026 : only1936, 'final');
    for (const pane of ['papers', 'notebook']) { await p.getByTestId(`final-pane-${pane}`).click(); await scan(p, p === a ? only2026 : only1936, `final ${pane}`); }
  }
  await s.close();
});
