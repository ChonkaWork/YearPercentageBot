# Deviations from PLAN.md

## Step 0
- **Launcher (13, 15):** the game is not in `hub/launch.mjs` yet; it is added when it is playable.
- **Viewport guards:** no `touchend` cancelling (it swallowed the click of a quick second tap); `touch-action: manipulation` turns double-tap zoom off.
- **Reload of a URL game:** `?bot=` and `?hotseat` continue the saved game of the same kind (also with another `&seed=`), so that a reloaded phone is where it was.
- **Store:** `motion` (`ui.motion`) and `hintsForced` (`ui.hints`) sit outside the workstream blocks; `ui.hints` needs no hook.

## WS-B
- **Title (4.1):** follows the picture the owner has seen: one line under the name (`appSubtitle`; `titleTagline` is unused), four people (`p08`, `p24`, `p33`, `p54`, 80 px, not overlapping) instead of three, then «Нова гра на двох» and «Гра з ботом». The second one scrolls down to the two bots (new test id `btn-solo`), which stay on the page as `e2e/step0.spec.ts` expects. Open rooms appear above the create button, so that the second phone sees them without scrolling.
- **How to play (4.6):** the sheet is the full height of the screen; on a short one the page scrolls between the head and the buttons.
- **Reveal (12):** when a fire has more job cards than fit, the oldest leave the top of its stack. The mark `tribe.revealed.*` is removed while a game with the same key is being played, so that a new local game (again number 0) or a reused room code has its own reveal.
