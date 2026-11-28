import { expect, test, type Page } from '@playwright/test';
import { agr, collectErrors, openPair, pairUp, startCoop, waitForScreen } from './helpers';

interface Out {
  stars: number;
  teamPlace: number;
  place: number;
  mode: string;
  badge: boolean;
  tandem: boolean;
  duel: { me: number; partner: number } | null;
}

async function outcome(p: Page): Promise<Out> {
  return agr<Out>(p, 'agr.state().outcome');
}

async function playToResults(a: Page, b: Page): Promise<void> {
  for (const p of [a, b]) {
    await agr(p, 'agr.autopilot(true)');
    await agr(p, 'agr.timeScale(4)');
  }
  await waitForScreen(a, 'results-screen', 100_000);
  await waitForScreen(b, 'results-screen', 100_000);
}

async function checkAgreement(a: Page, b: Page): Promise<void> {
  const oa = await outcome(a);
  const ob = await outcome(b);
  const dump = JSON.stringify({ a: oa, b: ob }, null, 1);
  expect(oa.stars, dump).toBe(ob.stars);
  expect(oa.mode).toBe('coop');
  expect(ob.mode).toBe('coop');
  expect(oa.stars).toBe(ob.stars);
  expect(oa.teamPlace).toBe(ob.teamPlace);
  expect(oa.badge).toBe(ob.badge);
  expect(oa.tandem).toBe(ob.tandem);
  expect(oa.duel).not.toBeNull();
  expect(ob.duel).not.toBeNull();
  expect(oa.duel!.me).toBe(ob.duel!.partner);
  expect(oa.duel!.partner).toBe(ob.duel!.me);
  for (const p of [a, b]) {
    const prof = await agr<{ results: Record<string, { coop: boolean; stars: number } | undefined> }>(p, 'agr.state().profile');
    const r = prof.results['saltglass-1'];
    expect(r).toBeTruthy();
    expect(r!.coop).toBe(true);
    expect(r!.stars).toBe(oa.stars);
  }
}

test.describe('co-op over the LAN hub', () => {
  test.setTimeout(180_000);

  test('create, join from the list, race, agree on the result', async ({ browser }) => {
    const pair = await openPair(browser);
    const { a, b } = pair;
    const errors = [...collectErrors(a), ...collectErrors(b)];
    try {
      for (const p of [a, b]) expect(await agr<string>(p, 'agr.state().net.transport')).toBe('lan');
      await pairUp(a, b, 'list');
      const nickA = await agr<string>(a, 'agr.state().profile.nickname');
      const nickB = await agr<string>(b, 'agr.state().profile.nickname');
      await expect(a.getByTestId('player-me')).toContainText(nickA);
      await expect(a.getByTestId('player-partner')).toContainText(nickB);
      await expect(b.getByTestId('player-me')).toContainText(nickB);
      await expect(b.getByTestId('player-partner')).toContainText(nickA);
      await startCoop(a, b);
      await playToResults(a, b);
      await checkAgreement(a, b);
      // the host's Continue brings both back to the same lobby
      await a.getByTestId('btn-continue').click();
      await waitForScreen(a, 'room-screen');
      await waitForScreen(b, 'room-screen', 15_000);
      expect(await agr<string>(b, 'agr.state().net.phase')).toBe('lobby');
      expect(errors.filter((e) => !/WebSocket|net::ERR/.test(e))).toEqual([]);
    } finally {
      await pair.close();
    }
  });

  test('join by typing the code', async ({ browser }) => {
    const pair = await openPair(browser);
    const { a, b } = pair;
    try {
      const code = await pairUp(a, b, 'code');
      expect(code).toHaveLength(4);
      await startCoop(a, b);
      await playToResults(a, b);
      await checkAgreement(a, b);
    } finally {
      await pair.close();
    }
  });
});
