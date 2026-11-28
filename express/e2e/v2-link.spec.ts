import { expect, test, type Page } from '@playwright/test';
import { dbg2, open2, turnOf2 } from './helpers2';

// A seed whose strong-bot game links a rail exit with a road exit early (a `mixed` link); the solo game is deterministic for a seed.
const SEED = Number(process.env.V2_LINK_SEED ?? 11);

interface Sample { nets: string[]; moved: number; sawRun: boolean }

/** Samples the vehicles in the page every 50 ms until a run was seen and has ended (or `ms` passed). */
function sampleRun(page: Page, ms: number): Promise<Sample> {
  return page.evaluate(async (limit) => {
    const api = (window as unknown as { __chuh: { v2: { vehicles(): { board: string; net: string; mode: string; x: number; y: number }[] } } }).__chuh.v2;
    const nets = new Set<string>();
    let first: { x: number; y: number } | null = null;
    let moved = 0, sawRun = false, lastRun = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < limit) {
      const runs = api.vehicles().filter((v) => v.mode === 'run');
      if (runs.length) {
        sawRun = true; lastRun = Date.now();
        for (const v of runs) {
          nets.add(v.net);
          if (!first) first = { x: v.x, y: v.y };
          moved = Math.max(moved, Math.hypot(v.x - first.x, v.y - first.y));
        }
      } else if (sawRun && Date.now() - lastRun > 1500) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    return { nets: [...nets], moved, sawRun };
  }, ms);
}

/** Plays rounds (strong bot, not fast) until a new link appears; returns it. */
async function playUntilLink(page: Page, want: (l: { slots: [number, number]; played: string }, nets: string[]) => boolean, seen = 0): Promise<{ index: number; link: { slots: [number, number]; played: string } } | null> {
  for (let i = 0; i < 9; i++) {
    const links = await dbg2(page, (api) => api.links());
    for (let k = seen; k < links.length; k++) {
      const nets = await dbg2(page, (api) => api.state().game!.layout.exits.map((e) => e.net));
      if (want(links[k], nets)) return { index: k, link: links[k] };
    }
    seen = links.length;
    if ((await turnOf2(page)) === 'over') return null;
    await expect.poll(() => turnOf2(page), { timeout: 40_000 }).not.toBe('wait');
    if ((await turnOf2(page)) === 'over') return null;
    await dbg2(page, (api) => api.playRound());
    // the round ends, the link director plays; give the director a moment before looking again
    await expect.poll(async () => (await dbg2(page, (api) => api.links())).length > seen || (await turnOf2(page)) !== 'wait', { timeout: 40_000 }).toBe(true);
    await page.waitForTimeout(100);
  }
  return null;
}

test('link moment: a mixed link runs, the vehicle moves, both nets appear, the voice starts and stops with an arrival sound', async ({ page }) => {
  test.setTimeout(170_000);
  await open2(page, `debug&seed=${SEED}`);
  await page.getByTestId('btn-solo').click();   // a gesture, so that audio unlocks and the log fills
  await expect(page.getByTestId('game2-screen')).toBeVisible();

  const mixed = await playUntilLink(page, (l, nets) => l.played === 'run' && nets[l.slots[0]] !== nets[l.slots[1]]);
  expect(mixed, 'a mixed link was played').not.toBeNull();
  const s = await sampleRun(page, 25_000);
  expect(s.sawRun).toBe(true);
  expect(s.moved).toBeGreaterThan(5);
  expect(s.nets.sort()).toEqual(['rail', 'road']);

  const names = (await dbg2(page, (api) => api.audioLog())).map((e) => e.name);
  const start = Math.max(names.lastIndexOf('chuff:start'), names.lastIndexOf('hum:start'));
  expect(start).toBeGreaterThanOrEqual(0);
  const arrival = Math.max(names.indexOf('whistle', start), names.indexOf('horn', start));
  expect(arrival).toBeGreaterThan(start);
  const stop = Math.max(names.indexOf('chuff:stop', start), names.indexOf('hum:stop', start));
  expect(stop).toBeGreaterThan(start);
});

test('link moment: with "vehicle stays at the station" it is parked after the run', async ({ page }) => {
  test.setTimeout(170_000);
  await open2(page, `debug&seed=${SEED}`, { trainAfter: 'parked' });
  await page.getByTestId('btn-solo').click();
  const got = await playUntilLink(page, (l) => l.played === 'run');
  expect(got).not.toBeNull();
  await sampleRun(page, 25_000);
  await expect.poll(() => dbg2(page, (api) => api.vehicles().filter((v) => v.board === 'own').map((v) => v.mode)), { timeout: 20_000 }).toContain('parked');
  expect(await dbg2(page, (api) => api.vehicles().filter((v) => v.board === 'own' && v.mode === 'ambient').length)).toBe(0);
});

test('link moment: with reduced motion the route is highlighted and no vehicle runs', async ({ page }) => {
  test.setTimeout(170_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open2(page, `debug&seed=${SEED}`);
  await page.getByTestId('btn-solo').click();
  const got = await playUntilLink(page, () => true);
  expect(got).not.toBeNull();
  expect(got!.link.played).toBe('highlight');
  const vs = await dbg2(page, (api) => api.vehicles().filter((v) => v.board === 'own'));
  expect(vs.every((v) => v.mode !== 'run' && v.mode !== 'ambient')).toBe(true);
});
