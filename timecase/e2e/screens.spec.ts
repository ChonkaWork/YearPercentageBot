// Screenshots of every screen at 360x640 for both times (docs/PLAN.md 14, WS-A). Skipped unless SHOTS=<dir>.
//   SHOTS=docs/screens E2E_PORT=4477 npx playwright test screens --project=small
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { dbg, ID, openPhone } from './helpers';

const DIR = process.env.SHOTS;
const SMALL = { width: 360, height: 640 };
test.skip(!DIR, 'set SHOTS=<dir> to take the screenshots');

async function shot(p: Page, name: string): Promise<void> {
  await p.waitForTimeout(450);
  mkdirSync(DIR!, { recursive: true });
  await p.screenshot({ path: join(DIR!, `${name}.png`) });
}

test('@small the screens, both times', async ({ browser }) => {
  const pa = await openPhone(browser, 'Оля', 'debug', '', SMALL);
  const pb = await openPhone(browser, 'Андрій', 'debug', '', SMALL);
  await shot(pa.page, '01-title');
  await pa.page.getByTestId(ID.title).evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await shot(pa.page, '01b-title-lower');
  await pa.page.getByTestId(ID.create).click();
  await expect(pa.page.getByTestId(ID.lobby)).toBeVisible();
  await shot(pa.page, '02-lobby');
  await pb.page.getByTestId(ID.room('1111')).click();
  await expect(pa.page.getByTestId(ID.brief)).toBeVisible();
  const s = { a: pa.page, b: pb.page, close: async () => { await pa.close(); await pb.close(); } };
  await shot(s.a, '03-brief-night');
  await shot(s.b, '04-brief-archive');
  for (const [p, n] of [[s.a, 'night'], [s.b, 'archive']] as const) {
    await p.getByTestId(ID.brief).evaluate((el) => { el.scrollTop = 560; });
    await shot(p, `03b-brief-${n}-side`);
    await p.getByTestId(ID.brief).evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await shot(p, `03c-brief-${n}-howto`);
  }
  await s.a.getByTestId(ID.ready).click();
  await s.b.getByTestId(ID.ready).click();
  await expect(s.a.getByTestId(ID.game)).toBeVisible();
  await shot(s.a, '05-game-night-sync');
  await shot(s.b, '06-game-archive-sync');
  await s.a.getByTestId(ID.tab('clock')).click();
  await dbg(s.a, (api) => api.ui.sheet('hands'));
  await s.a.waitForTimeout(1200);
  await shot(s.a, '07a-hands-sheet-night');
  await dbg(s.a, (api) => api.ui.sheet(null));
  await dbg(s.a, (api) => api.send({ t: 'hands', h: 2, m: 15 }));
  await s.b.waitForTimeout(300);
  await shot(s.b, '07-game-archive-toast');
  for (const [p, n] of [[s.a, 'night'], [s.b, 'archive']] as const) {
    await p.getByTestId(ID.tab('scene')).click();
    await shot(p, `08-scene-${n}`);
    await p.getByTestId(ID.tab('clock')).click();
    await p.waitForTimeout(1200);
    await shot(p, `09-clock-${n}`);
    await p.getByTestId(ID.tab('papers')).click();
    await shot(p, `10-papers-${n}`);
  }
  await s.a.getByTestId(ID.tab('notebook')).click();
  await dbg(s.a, (api) => api.send({ t: 'mark', suspect: api.view()!.suspects[2].id, mark: 1 }));
  await dbg(s.a, (api) => api.send({ t: 'pin', node: api.view()!.opened[0].id, on: true }));
  await dbg(s.b, (api) => api.send({ t: 'hint' }));
  await shot(s.a, '11-notebook-night');
  await s.b.getByTestId(ID.tab('notebook')).click();
  await shot(s.b, '12-notebook-archive');
  await s.b.getByTestId('btn-hint').click();
  await shot(s.b, '13-hint-confirm');
  await s.b.getByTestId('hint-confirm-yes').click();
  await s.b.getByTestId('header-hint').click();
  await shot(s.b, '14-hints');
  // to the final by turns, then the screens of the final and the result
  for (let g = 0; g < 400; g++) {
    const ph = await dbg(s.a, (api) => api.view()?.phase);
    if (ph === 'final') break;
    for (const p of [s.a, s.b]) await dbg(p, (api) => api.step());
  }
  await expect(s.b.getByTestId('final-screen')).toBeVisible();
  await shot(s.b, '15-final-empty');
  await dbg(s.b, (api) => api.send({ t: 'answer', q: 'who', option: 'doctor' }));
  await dbg(s.b, (api) => api.send({ t: 'answer', q: 'when', option: 'w3' }));
  await shot(s.a, '15b-final-partial');
  await s.a.getByTestId('final-pane-notebook').click();
  await shot(s.a, '15c-final-notebook');
  await s.a.getByTestId('final-pane-papers').click();
  await shot(s.a, '15d-final-papers');
  for (let g = 0; g < 400; g++) {
    if ((await dbg(s.a, (api) => api.view()?.phase)) === 'done') break;
    for (const p of [s.a, s.b]) await dbg(p, (api) => api.step());
    if ((await dbg(s.a, (api) => api.view()?.locked[0])) && g > 3) { /* locked */ }
  }
  await expect(s.b.getByTestId('result-screen')).toBeVisible();
  await s.b.waitForTimeout(1500);
  await shot(s.b, '16-result-top');
  await s.b.getByTestId('epilogue').scrollIntoViewIfNeeded();
  await shot(s.b, '17-epilogue');
  await s.b.getByTestId('result-answers').scrollIntoViewIfNeeded();
  await shot(s.b, '18-answers');
  await s.b.getByTestId('result-missed').scrollIntoViewIfNeeded();
  await shot(s.b, '19-missed');
  await s.close();
});
