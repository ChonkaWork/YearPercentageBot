# Deviations from PLAN.md

## Step 0

- **No `src/art/` stubs.** The plan (14, Step 0) says to leave stubs for `<Pysanka>` and `<Jar>`. WS-A owns `src/art/**` and was running in parallel, so none were created. The bare screens use no art; the game screen is `src/ui/common/GamePlaceholder.tsx` (the view as text under `game-screen`). The integrator swaps one import line in `src/App.tsx`.
- **`plausibleGame` moved** to `src/engine/plausible.ts` (as 9.1 asks) and was rewritten for this game: all 65 ids exactly once across stacks, rows, tables and baskets; each patron at most once; tokens conserved; `pending` 0..3; `viewFor` must not throw. `server/rooms.ts` re-exports it. Tested in `src/engine/plausible.test.ts` and `server/rooms.test.ts`.
- **Store:** the shell's sheets live in `shellSheet` (`'howto' | 'leave' | null`), so that the name `sheet` stays free for WS-A's game sheets. WS-A's block is marked with `>>> WS-A` comments (interface, initial values, `reset`).
- **Toasts and "what changed":** `sessionHost.ts` only shows rejection toasts and vibrates when it becomes my turn. `snapshotHooks` (an array of `(prev, next) => void`) is the extension point for `src/game/toasts.ts` (WS-B) and the changes bookkeeping (WS-A).
- **Debug API hooks:** `debugApi.ts` exports `debugHooks = { ui, revealSkip }` with no-op defaults. WS-A assigns `debugHooks.ui` (pick / open / state) and WS-B assigns `debugHooks.revealSkip`; the public `__pysanky.ui` and `__pysanky.reveal.skip` delegate to them. `revealControl.ts` was not created (it is WS-B's file and the hook makes it unnecessary).
- **Bare screens** (`TitleScreen`, `LobbyScreen`, `ResultScreen`, `HowToSheet`) are in `src/ui/screens/` and carry the test ids of 3.1-3.5 that WS-B needs. WS-B replaces them. The title opens the how-to once per device (`pysanky.howto`), the hot seat button is always visible.
- **Extra e2e:** `e2e/step0.spec.ts` (two phones finish a game; hub restart + reload mid-game; `?bot` / `?hotseat` autoPlay). `playwright.config.ts` honours `E2E_CHROME` (path of a Chrome to use instead of Playwright's download); unset, nothing changes.
- **`useViewport.ts`:** quilt's `quiltCell` was dropped; WS-A adds the `cardH` formula where it needs it.
- **Engine and bots:** no bug found, nothing changed. 15 reference tests were added to `engine.test.ts` (error order, passes, discards, visitors, conservation), plus `view.test.ts`, `bot.test.ts`, `uk.test.ts`.
