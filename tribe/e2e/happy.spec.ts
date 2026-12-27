// Two phones through the hub: create and join through the room list, real taps on the table, «what changed» on the other
// phone, an extra look, a whole game, the same result on both, a rematch (PLAN 14.3).
import { expect, test } from '@playwright/test';
import { roleOf, RULES } from '../src/content/cards';
import { confirmText, previewText, shortName } from '../src/content/theme/uk';
import { previewTurn } from '../src/engine/rules';
import { bothBack, dbg, ID, mustAct, playBoth, seatTwo, seq, skipReveal, view } from './helpers';

test('two phones: real taps, what changed, a look, a whole game, a rematch', async ({ browser }) => {
  const { a, b, close } = await seatTwo(browser, { names: ['Оля', 'Андрій'] });
  await bothBack(a, b);
  expect((await view(a))!.row).toEqual((await view(b))!.row);
  const [mover, other, moverName] = (await mustAct(a)) ? [a, b, 'Оля'] as const : [b, a, 'Андрій'] as const;
  for (const p of [a, b]) for (const id of (await view(p))!.row) await expect(p.getByTestId('row').getByTestId(`card-${id}`)).toBeVisible();

  // tap a person, read the sentence, press the button; nothing is sent before that
  const v = (await view(mover))!;
  const person = v.row.find((c) => roleOf(c) !== null)!;
  const intent = { t: 'call', role: roleOf(person)!, task: null } as const;
  const out = previewTurn(RULES, v, v.you, intent);
  if (!out.ok) throw new Error(out.error);
  const before = await seq(other);
  await mover.getByTestId('row').getByTestId(`card-${person}`).tap();
  await expect(mover.getByTestId('hint-line')).toContainText(previewText(intent, out.preview).main);
  await expect(mover.getByTestId('btn-confirm')).toHaveText(confirmText(intent, out.preview));
  await mover.waitForTimeout(300);
  expect(await seq(other)).toBe(before);
  await mover.getByTestId('btn-confirm').tap();

  // the other phone says what changed
  await expect.poll(() => mustAct(other)).toBe(true);
  await expect(other.getByTestId('hint-line')).toContainText(shortName(moverName), { timeout: 8000 });

  // one more look is seen on both
  const row = (await view(other))!.row;
  await other.getByTestId('btn-flip').tap();
  await expect.poll(async () => (await view(mover))!.row).not.toEqual(row);
  const fresh = (await view(mover))!.row.at(-1)!;
  for (const p of [a, b]) await expect(p.getByTestId('row').getByTestId(`card-${fresh}`)).toBeVisible();
  await expect(other.getByTestId('btn-flip')).toBeDisabled();

  for (const p of [a, b]) await dbg(p, (api) => api.ui.motion(false));
  await playBoth(a, b);
  await expect(a.getByTestId(ID.result)).toBeVisible();
  await expect(b.getByTestId(ID.result)).toBeVisible();
  const result = (await dbg(a, (api) => api.view()!.result))!;
  expect(await dbg(b, (api) => api.view()!.result)).toEqual(result);
  for (const p of [a, b]) {
    await skipReveal(p);
    for (const s of [0, 1] as const) await expect(p.getByTestId(`result-score-${s}`)).toHaveText(String(result.scores[s].score));
  }
  await a.getByTestId(ID.again).click();
  await expect(a.getByTestId(ID.again)).toBeDisabled();
  await b.getByTestId(ID.again).click();
  for (const p of [a, b]) {
    await expect(p.getByTestId(ID.game)).toBeVisible();
    expect(await dbg(p, (api) => api.view()!.game)).toBe(1);
  }
  await close();
});
