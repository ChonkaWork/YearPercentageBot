// History moves in one visible place (docs/PLAN.md 2.3, 13.3): the past stashes the heart drops, the present's police note changes and says so.
import { expect, test } from '@playwright/test';
import { fmt, UK } from '../src/content/uk';
import { dbg, ID, readyBoth, seatTwo, stepUntil } from './helpers';

test('the past stashes the heart drops: the present gets a toast, a dot and a changed note; taking them out changes it back', async ({ browser }) => {
  const s = await seatTwo(browser);
  const { a, b } = s;
  await readyBoth(a, b);
  // up to: both drawers open, everything available looked at, nothing stashed yet
  await stepUntil(a, b, async () => (await dbg(a, (api) => api.view()!.canStash)) && (await dbg(b, (api) => api.view()!.clock.drawer)) === 'unlocked' && (await dbg(a, (api) => api.view()!.available.length)) === 0 && (await dbg(b, (api) => api.view()!.available.length)) === 0);
  const note = (): Promise<{ rev: string; doc: string; title: string }> => dbg(b, (api) => {
    const n = api.view()!.opened.find((x) => x.id === 'a_protocol')!;
    return { rev: n.rev, doc: JSON.stringify(n.doc), title: n.title };
  });
  const before = await note();
  await b.getByTestId(ID.tab('papers')).click();                     // the present reads the note, closes it (that remembers its rev) and moves on
  await b.getByTestId('paper-a_protocol').click();
  await b.getByTestId('btn-doc-close').click();
  await b.getByTestId(ID.tab('clock')).click();                      // the present is elsewhere than Papers
  await a.getByTestId(ID.tab('clock')).click();

  await dbg(a, (api) => api.send({ t: 'stash', item: 'heart' }));
  await expect(b.getByTestId('toast')).toContainText(fmt(UK.toastDocChanged, { title: before.title }));
  await expect(b.getByTestId('dot-papers')).toBeVisible();
  const changed = await note();
  expect(changed.rev).not.toBe(before.rev);
  expect(changed.doc).not.toBe(before.doc);
  await b.getByTestId(ID.tab('papers')).click();
  await expect(b.getByTestId('dot-papers')).toHaveCount(0);          // opening the tab clears its dot
  await expect(b.getByTestId('paper-a_protocol')).toContainText(UK.docChanged);

  await dbg(a, (api) => api.send({ t: 'stash', item: null }));
  await expect.poll(async () => (await note()).rev).toBe(before.rev);
  expect((await note()).doc).toBe(before.doc);
  await s.close();
});

test('toasts fire once each and the partner\'s pins and hints reach the notebook dot', async ({ browser }) => {
  const s = await seatTwo(browser);
  const { a, b } = s;
  await readyBoth(a, b);
  await dbg(a, (api) => api.send({ t: 'hands', h: 2, m: 15 }));
  await expect(b.getByTestId('toast')).toBeVisible();
  await b.getByTestId('toast').click();                              // tap to dismiss
  await expect(b.getByTestId('toast')).toHaveCount(0);
  await stepUntil(a, b, async () => (await dbg(a, (api) => api.view()!.available.length)) === 0 && (await dbg(b, (api) => api.view()!.available.length)) === 0);
  const pinned = await dbg(a, (api) => api.view()!.opened[0].id);
  await b.getByTestId(ID.tab('clock')).click();
  await dbg(a, (api, id) => api.send({ t: 'pin', node: id, on: true }), pinned);
  await expect(b.getByTestId('dot-notebook')).toBeVisible();
  await expect(b.getByTestId('toast')).toContainText(fmt(UK.toastPartnerPinned, { name: 'Оля' }));
  await b.getByTestId(ID.tab('notebook')).click();
  await expect(b.getByTestId(`pin-${pinned}`)).toBeVisible();
  await expect(b.getByTestId(`unpin-${pinned}`)).toHaveCount(0);     // only the owner can take a pin back
  await expect(a.getByTestId(`unpin-${pinned}`)).toHaveCount(0);     // a is on the scene tab: the notebook is not mounted
  await a.getByTestId(ID.tab('notebook')).click();
  await expect(a.getByTestId(`unpin-${pinned}`)).toBeVisible();
  await a.getByTestId(`unpin-${pinned}`).click();
  await expect(b.getByTestId(`pin-${pinned}`)).toHaveCount(0);
  await s.close();
});
