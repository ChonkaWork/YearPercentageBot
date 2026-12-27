# Deviations from PLAN.md

## Step 0
- **Launcher (13, 15):** the game is not in `hub/launch.mjs` yet; it is added when it is playable.
- **Viewport guards:** no `touchend` cancelling (it swallowed the click of a quick second tap); `touch-action: manipulation` turns double-tap zoom off.
- **Reload of a URL game:** `?bot=` and `?hotseat` continue the saved game of the same kind (also with another `&seed=`), so that a reloaded phone is where it was.
- **Store:** `motion` (`ui.motion`) and `hintsForced` (`ui.hints`) sit outside the workstream blocks; `ui.hints` needs no hook.
