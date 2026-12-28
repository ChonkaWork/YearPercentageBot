// What the later nights add (docs/PLAN.md 2.8, 11.3), each on a hand-made table and by real taps: the caretakers' own
// abilities and «або» (night 3), pep and dozing (night 4), helpers (night 5), the mammoth who walks and goes back (night 6).
import { expect, test } from '@playwright/test';
import { dbg, view } from './helpers';
import { localNight, setScene, still, uid } from './table';

test('night 3: an own ability and «або»', async ({ browser }) => {
  const { page, errors, close } = await localNight(browser, {
    query: 'botdelay=0', who: ['stefa', 'hnat'],
    scene: { night: 3, knack: true, awake: { nature: ['boar', 0] }, mess: [4, 0, 0], hands: [['rag', 'knife', 'knife'], []], open: ['broom', null, null, null] },
  });
  await still(page);
  await page.getByTestId('me').click();
  await expect(page.getByTestId('person-knack')).toContainText('Хист');
  await page.getByTestId('person-sheet-close').click();

  // Стефа's ability: the first tidying of a turn takes one more
  await page.getByTestId(`card-${await uid(page, 'rag')}`).click();
  await expect(page.getByTestId('hint')).toHaveText('У якому залі прибрати?');
  await page.getByTestId('hall-nature').click();
  await expect(page.getByTestId('mess-nature')).toHaveAttribute('data-mess', '2');

  const [first, second] = (await view(page))!.players[0].hand.map((c) => c.u);
  await page.getByTestId(`card-${first}`).click();
  await expect(page.getByTestId('btn-half-0')).toHaveText('+3 сили');
  await page.getByTestId('btn-half-1').click();
  await expect(page.getByTestId('pool-coins')).toHaveAttribute('data-n', '3');
  await page.getByTestId(`card-${second}`).click();
  await page.getByTestId('btn-half-0').click();
  await expect(page.getByTestId('pool-str')).toHaveAttribute('data-n', '3');
  expect(errors).toEqual([]);
  await close();
});

test('night 3: Мар\'яна pays less for her first purchase', async ({ browser }) => {
  const { page, errors, close } = await localNight(browser, {
    query: 'botdelay=0', who: ['maryana', 'hnat'],
    scene: { night: 3, knack: true, who: ['maryana', 'hnat'], awake: { nature: ['boar', 0] }, pool: { coins: 4 }, open: ['broom', 'broom', null, null], hands: [[], []] },
  });
  await still(page);
  await expect(page.getByTestId('store-0')).toHaveAttribute('data-cost', '2');
  await page.getByTestId('store-0').click();
  await page.getByTestId('btn-buy').click();
  await expect(page.getByTestId('pool-coins')).toHaveAttribute('data-n', '2');
  await expect(page.getByTestId('store-1')).toHaveAttribute('data-cost', '4');
  expect(errors).toEqual([]);
  await close();
});

test('night 4: pep runs out and a caretaker dozes off', async ({ browser }) => {
  const scene = { night: 4 as const, turn: 0 as const, awake: { home: ['featherbed', 0] as ['featherbed', number] }, pep: [1, 5] as [number, number], mess: [1, 1, 1] as [number, number, number], hands: [[], []] as [[], []] };
  const { page, errors, close } = await localNight(browser, { scene });
  await still(page);
  await page.getByTestId('btn-end').click();
  await expect(page.getByTestId('danger-stage').locator('.stage-pep').first()).toBeVisible({ timeout: 20_000 });
  await expect.poll(async () => (await view(page))!.log.some((e) => e.k === 'doze' && e.who === 0), { timeout: 20_000 }).toBe(true);
  await expect(page.getByTestId('danger-stage')).toContainText(/дрім|засина|куня/i, { timeout: 20_000 });
  expect(errors).toEqual([]);
  await close();
});

test('night 4: tea gives pep back', async ({ browser }) => {
  const { page, errors, close } = await localNight(browser, {
    query: 'botdelay=0',
    scene: { night: 4, awake: { nature: ['boar', 0] }, pep: [2, 5], hands: [['tea'], []] },
  });
  await still(page);
  await page.getByTestId('btn-play-all').click();
  await expect.poll(async () => (await view(page))!.players[0].pep).toBe(3);
  await expect(page.getByTestId('me').getByRole('img', { name: /3/ })).toBeVisible();
  expect(errors).toEqual([]);
  await close();
});

test('night 5: a helper stays and works by itself in the next turn', async ({ browser }) => {
  const { page, errors, close } = await localNight(browser, {
    query: 'botdelay=0',
    scene: { night: 5, awake: { nature: ['boar', 0] }, hands: [['record'], []], decks: [Array(10).fill('change'), Array(10).fill('change')] },
  });
  await still(page);
  const record = await uid(page, 'record');
  await page.getByTestId('btn-play-all').click();
  await expect(page.getByTestId('me').locator(`[data-at=aide-${record}]`)).toBeVisible();
  // the record's strength is not used yet, so the end of the turn asks once more
  await page.getByTestId('btn-end').click();
  await expect(page.getByTestId('btn-end')).toHaveText('Усе одно завершити');
  await page.getByTestId('btn-end').click();
  await expect(page.getByTestId('turn-chip')).toHaveClass(/theirs|museum/);
  await expect(page.getByTestId('btn-end')).toBeVisible({ timeout: 40_000 });
  await still(page);
  await expect(page.getByTestId('turn-chip')).toHaveClass(/mine/);
  await expect(page.getByTestId('pool-str')).toHaveAttribute('data-n', '1');
  expect((await view(page))!.log.filter((e) => e.k === 'aide' && e.card.c === 'record').length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
  await close();
});

test('night 6: the mammoth walks on, and goes back behind the glass', async ({ browser }) => {
  const { page, errors, close } = await localNight(browser, {
    query: 'botdelay=0',
    scene: { night: 6, turn: 0, awake: { nature: ['boar', 0] }, roam: ['nature', 3], hands: [[], []] },
  });
  await still(page);
  await expect(page.getByTestId('exhibit-roam')).toHaveAttribute('data-hall', 'nature');
  await page.getByTestId('btn-end').click();
  await expect(page.getByTestId('exhibit-roam')).not.toHaveAttribute('data-hall', 'nature', { timeout: 30_000 });

  await setScene(page, { night: 6, turn: 0, awake: { nature: ['boar', 0] }, roam: ['antiq', 20], hands: [['mop'], []] });
  await still(page);
  await page.getByTestId('btn-play-all').click();
  await page.getByTestId('exhibit-roam').click();
  await expect(page.getByTestId('exhibit-roam')).toHaveCount(0);
  await expect(page.getByTestId('roam-strip')).toContainText('за склом');
  expect(await dbg(page, (api) => api.view()!.roam)).toBeNull();
  expect(errors).toEqual([]);
  await close();
});
