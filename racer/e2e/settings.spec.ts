import { expect, test } from '@playwright/test';
import { agr, freshStart, tap, waitForScreen } from './helpers';

test('settings persist across reload, per slot; nickname is sanitised', async ({ page }) => {
  await freshStart(page, 'a');
  await tap(page, 'btn-settings');
  await waitForScreen(page, 'settings-screen');
  const nick = page.getByTestId('set-nickname');
  await nick.fill('   Ace   ');
  await nick.blur();
  await tap(page, 'set-mute');
  await tap(page, 'set-reduced');
  await tap(page, 'set-quality-low');
  await page.waitForTimeout(600); // the save is debounced
  await page.reload();
  const s = await agr<{ settings: { muted: boolean; reducedMotion: boolean; quality: string }; profile: { nickname: string } }>(
    page,
    'agr.state()',
  );
  expect(s.profile.nickname).toBe('Ace');
  expect(s.settings.muted).toBe(true);
  expect(s.settings.quality).toBe('low');

  // another slot is untouched
  await page.goto('/?debug&slot=b');
  const b = await agr<{ settings: { muted: boolean; quality: string } }>(page, 'agr.state()');
  expect(b.settings.muted).toBe(false);
  expect(b.settings.quality).toBe('auto');

  // overlong and empty names
  await page.goto('/?debug&slot=a');
  await tap(page, 'btn-settings');
  await nick.fill('X'.repeat(30));
  await nick.blur();
  expect((await agr<string>(page, 'agr.state().profile.nickname')).length).toBeLessThanOrEqual(12);
  await nick.fill('   ');
  await nick.blur();
  expect((await agr<string>(page, 'agr.state().profile.nickname')).trim().length).toBeGreaterThan(0);
});

test('quality changes the canvas backing size', async ({ page }) => {
  const sizes: Record<string, number> = {};
  for (const q of ['low', 'high']) {
    await freshStart(page);
    await tap(page, 'btn-settings');
    await tap(page, `set-quality-${q}`);
    await page.evaluate(() => (window as unknown as { __agr: { startRace(t: string): void } }).__agr.startRace('saltglass-1'));
    await waitForScreen(page, 'race-screen');
    sizes[q] = await page.getByTestId('race-canvas').evaluate((c) => (c as HTMLCanvasElement).width);
  }
  expect(sizes.low).toBeLessThan(sizes.high);
});
