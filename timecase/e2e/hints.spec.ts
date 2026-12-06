// The hint ladder (docs/PLAN.md 2.6, 3.3): the cost is shown and confirmed, the hint reaches both notebooks, the penalty line moves.
import { expect, test } from '@playwright/test';
import { fmt, UK } from '../src/content/uk';
import { dbg, ID, readyBoth, seatTwo } from './helpers';

test('a hint costs points, asks first and shows to both; the next rung costs more', async ({ browser }) => {
  const s = await seatTwo(browser);
  const { a, b } = s;
  await readyBoth(a, b);
  await b.getByTestId('header-hint').click();                        // the header button opens the notebook at the hints
  await expect(b.getByTestId('notebook')).toBeVisible();
  await expect(b.getByTestId('notebook-hints')).toBeInViewport();
  const cost1 = await dbg(b, (api) => api.view()!.hintNext!.cost);
  await expect(b.getByTestId('btn-hint')).toContainText(fmt(UK.btnHint, { n: cost1 }));
  await b.getByTestId('btn-hint').click();
  await expect(b.getByTestId('hint-confirm')).toContainText(fmt(UK.hintConfirm, { n: cost1 }));
  await b.getByTestId('hint-confirm-no').click();
  expect(await dbg(b, (api) => api.view()!.hints.length)).toBe(0);
  await b.getByTestId('btn-hint').click();
  await b.getByTestId('hint-confirm-yes').click();
  await expect(b.getByTestId('hint-0')).toBeVisible();
  await expect(b.getByTestId('penalties')).toContainText(fmt(UK.penaltiesLine, { hints: cost1, wrong: 0, lab: 0 }));
  await expect(a.getByTestId('dot-notebook')).toBeVisible();         // the partner sees it too
  await a.getByTestId(ID.tab('notebook')).click();
  await expect(a.getByTestId('hint-0')).toContainText(await dbg(a, (api) => api.view()!.hints[0].text));
  const cost2 = await dbg(a, (api) => api.view()!.hintNext!.cost);
  expect(cost2).toBeGreaterThan(cost1);
  await expect(a.getByTestId('btn-hint')).toContainText(fmt(UK.btnHint, { n: cost2 }));
  await s.close();
});

test('suspect marks cycle and are shared', async ({ browser }) => {
  const s = await seatTwo(browser);
  const { a, b } = s;
  await readyBoth(a, b);
  for (const p of [a, b]) await p.getByTestId(ID.tab('notebook')).click();
  const id = await dbg(a, (api) => api.view()!.suspects[0].id);
  await a.getByTestId(`suspect-${id}`).click();
  await expect(b.getByTestId(`suspect-${id}`)).toHaveAttribute('data-mark', '1');
  await b.getByTestId(`suspect-${id}`).click();
  await expect(a.getByTestId(`suspect-${id}`)).toHaveAttribute('data-mark', '2');
  await a.getByTestId(`suspect-${id}`).click();
  await expect(a.getByTestId(`suspect-${id}`)).toHaveAttribute('data-mark', '0');
  await s.close();
});
