// Shell checks: no unfilled {placeholder} on any screen, and the sheet back-gesture bookkeeping survives fast swaps.
import { expect, test, type Page } from '@playwright/test';
import { dbg, ID, readyBoth, seatTwo, stepUntil, phase } from './helpers';

const PLACEHOLDER = /\{[a-zA-Z]+\}/;
const noPlaceholder = async (p: Page, where: string): Promise<void> => {
  const text = await p.evaluate(() => document.body.innerText);
  expect(PLACEHOLDER.test(text), `${where}: a literal placeholder in the text`).toBe(false);
};

test('no screen shows a literal {placeholder}, in either time', async ({ browser }) => {
  const s = await seatTwo(browser);
  const { a, b } = s;
  for (const p of [a, b]) await noPlaceholder(p, 'brief');
  await readyBoth(a, b);
  for (const p of [a, b]) {
    for (const tab of ['scene', 'clock', 'papers', 'notebook'] as const) { await p.getByTestId(ID.tab(tab)).click(); await noPlaceholder(p, `game ${tab}`); }
  }
  await dbg(a, (api) => api.send({ t: 'hands', h: 2, m: 15 }));
  await dbg(a, (api) => api.send({ t: 'hint' }));
  await stepUntil(a, b, async () => (await dbg(a, (api) => api.view()!.canStash)) && (await dbg(a, (api) => api.view()!.available.length)) === 0);
  for (const p of [a, b]) {
    await p.getByTestId(ID.tab('notebook')).click();
    await noPlaceholder(p, 'notebook');
    await p.getByTestId(ID.tab('scene')).click();
    await noPlaceholder(p, 'scene');
  }
  await stepUntil(a, b, async () => (await phase(a)) === 'final' && (await phase(b)) === 'final');
  for (const p of [a, b]) { await noPlaceholder(p, 'final'); for (const pane of ['papers', 'notebook', 'answers']) { await p.getByTestId(`final-pane-${pane}`).click(); await noPlaceholder(p, `final ${pane}`); } }
  await stepUntil(a, b, async () => (await phase(a)) === 'done' && (await phase(b)) === 'done');
  for (const p of [a, b]) await noPlaceholder(p, 'result');
  await s.close();
});

test('closing one sheet and opening another at once never leaves the page', async ({ browser }) => {
  const s = await seatTwo(browser);
  const { a, b } = s;
  await readyBoth(a, b);
  await dbg(a, (api) => api.send({ t: 'hands', h: 2, m: 15 }));
  await stepUntil(a, b, async () => (await dbg(a, (api) => api.view()!.available.length)) === 0);
  const [n1, n2] = await dbg(a, (api) => api.view()!.opened.slice(0, 2).map((n) => n.id));
  const href = await a.evaluate(() => location.href);
  for (const gap of [0, 1, 2, 4, 8, 16, 40]) {
    await a.evaluate(async ([x, y, g]) => {
      const api = (window as unknown as { __timecase: import('../src/game/debugApi').TimecaseDebug }).__timecase;
      api.ui.show(x as string);
      await new Promise((r) => setTimeout(r, 30));
      api.ui.show(null);
      await new Promise((r) => setTimeout(r, g as number));
      api.ui.show(y as string);
    }, [n1, n2, gap] as const);
    await a.waitForTimeout(120);
    expect(await a.evaluate(() => location.href), `gap ${gap}`).toBe(href);
    await expect(a.getByTestId(ID.game)).toBeVisible();
    // the back gesture closes the newest thing and stays in the game
    await a.goBack();
    await a.waitForTimeout(120);
    expect(await a.evaluate(() => location.href), `back after gap ${gap}`).toBe(href);
    await expect(a.getByTestId(ID.game)).toBeVisible();
    expect(await dbg(a, (api) => api.ui.state() as { node: string | null }).then((u) => u.node), `node closed by back, gap ${gap}`).toBeNull();
  }
  await s.close();
});
