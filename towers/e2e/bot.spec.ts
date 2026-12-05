// Solo against both bots on the 3D board: start from the Title by tap, the first turns by taps, autoplay to the result, and the page
// stays responsive while the bot thinks.
import { expect, test } from '@playwright/test';
import { turnByTaps, waitIdle } from './flows';
import { dbg, ID, prime, tapCell } from './helpers';

for (const level of ['greedy', 'strong'] as const) {
  test(`solo against the ${level} bot: setup and two turns by taps, then autoplay to the result and a rematch`, async ({ page }) => {
    await prime(page);
    await page.goto('/?debug&seed=3&botdelay=300');
    await page.getByTestId(level === 'greedy' ? ID.botGreedy : ID.botStrong).click();
    await expect(page.getByTestId(ID.game)).toBeVisible();
    await expect(page.getByTestId(ID.board)).toHaveAttribute('data-board-kind', '3d');
    // the bot may place first; the human places two witches by taps
    const mine = [11, 13];
    for (const c of mine) {
      await expect.poll(async () => dbg(page, (api) => api.view()!.yourTurn), { timeout: 8000 }).toBe(true);
      await waitIdle(page);
      await tapCell(page, c);
      await page.getByTestId(ID.confirm).click();
      await expect.poll(async () => dbg(page, (api) => api.view()!.yourTurn)).toBe(false);
    }
    // the bot's answer: the header says so, and the board still turns under a finger
    await expect.poll(async () => dbg(page, (api) => api.view()!.phase), { timeout: 8000 }).toBe('play');
    for (let i = 0; i < 2; i++) {
      await expect.poll(async () => dbg(page, (api) => api.view()!.yourTurn), { timeout: 15_000 }).toBe(true);
      await turnByTaps(page);
      if (i === 0) {
        // read the flag and the chip in one go: under load the bot can finish between two separate checks
        const botName = level === 'greedy' ? 'Кума Химка' : 'Баба Явдоха';
        await expect.poll(async () => dbg(page, (api) => api.state().botThinking ? (document.querySelector('[data-testid="turn-chip"]')?.textContent ?? '') : ''),
          { timeout: 3000, intervals: [30] }).toContain(botName);
        const before = await dbg(page, (api) => api.scene.camera()!.azimuth);
        const box = (await page.getByTestId(ID.board).boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.8);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width / 2 + 90, box.y + box.height * 0.8, { steps: 6 });
        await page.mouse.up();
        expect(Math.abs((await dbg(page, (api) => api.scene.camera()!.azimuth)) - before)).toBeGreaterThan(0.01);
      }
    }
    await dbg(page, (api) => api.autoPlay('greedy'));
    await expect(page.getByTestId(ID.result)).toBeVisible({ timeout: 60_000 });
    await page.getByTestId(ID.again).click();
    await expect.poll(async () => dbg(page, (api) => api.view()!.game)).toBe(1);
    await expect(page.getByTestId(ID.result)).toBeHidden();
  });
}
