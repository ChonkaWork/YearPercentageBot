// The medium's eye and the ghost's draft, with real taps on two phones.
import { expect, test } from '@playwright/test';
import { closeZoom, dbg, dismissRole, ID, roles, seatTwo, tapSend } from './helpers';

test('eye: the ghost sees where the medium looks, it follows the selection and goes with the pick', async ({ browser }) => {
  const s = await seatTwo(browser);
  await dismissRole(s.a); await dismissRole(s.b);
  const { ghost, medium } = await roles(s.a, s.b);
  await tapSend(ghost);
  await closeZoom(medium);
  await medium.getByTestId(ID.memory(2)).click();
  await expect(ghost.getByTestId(ID.memory(2)).getByTestId('eye-mark')).toBeVisible();
  await medium.getByTestId(ID.memory(4)).click();
  await expect(ghost.getByTestId(ID.memory(4)).getByTestId('eye-mark')).toBeVisible();
  await expect(ghost.getByTestId('eye-mark')).toHaveCount(1);
  // nothing of it on the medium's own screen
  await expect(medium.getByTestId('eye-mark')).toHaveCount(0);
  await medium.getByTestId(ID.memory(4)).click();
  await expect(ghost.getByTestId('eye-mark')).toHaveCount(0);
  await medium.getByTestId(ID.memory(3)).click();
  await medium.getByTestId('btn-pick').click();
  await expect.poll(() => dbg(medium, (api) => api.view()!.eye)).toBeNull();
  await expect(ghost.getByTestId('eye-mark')).toHaveCount(0);
  await s.close();
});

test('draft: the tiles change, the counter drops, the candle does not; at 0 the button is disabled', async ({ browser }) => {
  const s = await seatTwo(browser);
  await dismissRole(s.a); await dismissRole(s.b);
  const { ghost } = await roles(s.a, s.b);
  const before = await dbg(ghost, (api) => JSON.stringify(api.view()!.hand));
  await ghost.getByTestId('btn-draft').click();
  await ghost.getByTestId('draft-confirm-yes').click();
  await expect.poll(() => dbg(ghost, (api) => JSON.stringify(api.view()!.hand))).not.toBe(before);
  expect(await dbg(ghost, (api) => api.view()!.candle)).toBe(10);
  expect(await dbg(ghost, (api) => api.view()!.drafts)).toBe(1);
  await expect(ghost.getByTestId('toast').first()).toBeVisible();
  await ghost.getByTestId('btn-draft').click();
  await ghost.getByTestId('draft-confirm-yes').click();
  await expect.poll(() => dbg(ghost, (api) => api.view()!.drafts)).toBe(0);
  await expect(ghost.getByTestId('btn-draft')).toBeDisabled();
  expect(await dbg(ghost, (api) => api.view()!.candle)).toBe(10);
  await s.close();
});
