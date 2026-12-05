# Deviations and notes

Rules, numbers and copy are as given: `powers.ts`, `uk.ts`, `types.ts`, `core.ts`, `engine.ts`, `bot.ts` were not changed and no bug was found in them
(the new tests in `engine.test.ts`, `charms.test.ts` and `bot.test.ts` all passed against the given engine).

## WS1 (scaffold)

- **Board3D failure convention.** `scene/api.ts` has no failure callback, so `BoardHost` reads a failure of `Board3D` in two ways: it throws (render,
  effect, or a failed lazy import; caught by an error boundary), or, after it has reported a handle, it calls `onHandle(null)` while still mounted
  (WebGL context lost for good). Either one makes `BoardHost` show `Board2D` and the toast `noWebgl`. A plain unmount is told apart (the host is
  unmounting too). `scene/Board3D.tsx` is a stub with a **default export**, so WS2 must keep `export default function Board3D(props: BoardProps)`.
  `BoardHost` also stores the handle in the app store (`boardHandle`), which is where the debug API reads `scene.*` from.
- **Extra files.** `src/engine/stateFromView.ts` (a `GameView` is a field copy of a `GameState`; the plan names it in `debugApi.ts`, which re-exports it;
  the hub tests need it without importing browser code), `src/game/fixtures.ts` (hand-built positions for tests and e2e, `position(spec)`),
  `e2e/modes-flat.spec.ts` (hub with and without charms, the charm button, the bot in its worker; WS3's specs come on top).
- **`LocalSession`.** Besides the plan's options it has `resume` (continue the saved game of the same mode and level) and `load(state)`
  (`LocalSession = Session & { load }`, used by `__towers.local.load`). `think` may answer at once or with a promise; the default is a module worker
  with a `setTimeout(0)` fallback to `chooseIntent`. The bot's pause is 700 ms by default (`botDelay`, `?botdelay=N` in the URL).
  A save is offered on the Title by `state/profile.ts savedLocal()` (a light check, so the first bundle carries no engine check twice);
  `LocalSession.create` runs the full `plausibleGame` and starts a fresh game if the save does not hold.
- **Hub.** `--seed N` (fixed first deal) is kept from quilt although the plan's flag list omits it; the e2e config does not use it.
  `SavedRoom` has `powers`, and a file without it is skipped.
- **Composer.** `compose` never returns `send` (the intent leaves only through `confirm` and `sessionHost.confirmTurn`); the field exists in the type
  as the plan wrote it. A witch is auto-selected only when a composer is created (a new view), so undo from an empty turn can deselect it. The
  rate limit of the explaining toasts (one per second) lives in the store, not in the reducer. `last` marks show until the first step is taken
  (selecting a witch does not count as composing).
- **Hot seat.** One `again` tap votes for both seats; `mode` and `again` go through the seat that is looking.
- **Test ids.** `btn-leave` sits in the floating column of the game screen and in the Lobby; log, charm, how-to and menu buttons are WS3's.
  `data-testid="board"` is on the `Board2D` root (`data-board-kind="flat"`), `board-area` (with `data-play-area`) wraps whichever board is mounted.
- **Strings.** Every string comes from `uk.ts` / `powers.ts`. The only literals are the heading `'Чари'` used to filter the how-to paragraph about charms
  (it matches the data in `UK.how`, it is not copy), the middle dot in the open-room line and in the bot buttons' split (`' · '`), and the cell ids.

- WS2 (3D board): light intensities are the plan's numbers times pi (three.js r155+ lights are physical, the plan's values were written for the legacy scale); one-finger inertia speed is capped at 0.08 rad/frame; measured in headless Chromium with SwiftShader (no phone at hand): full board 20 draw calls and 3,770 triangles (shadow pass included), JS frame cost 0.5 ms (2.9 ms at 4x CPU throttle), 22-25 fps while orbiting at 4x throttle (software rasteriser bound), 0 frames when idle; Board3D chunk 137 kB gzip.

## WS3 (screens, sheets, e2e, launcher, README)

- **Chips in the header.** The header stays 56 px: each side is a column with the name over the charm chip. The chip is a button whose box is 44 px high, with
  a 22 px visible pill; the box overlaps the name row and 4 px of the board area (negative margins). Below 400 px width the chip drops its icon.
- **Ticker.** A plain `div` with `onClick`, not a button: a 44 px button over the bottom of the board would steal taps from the bottom row. The log button next
  to the board is the keyboard and screen-reader route to the same sheet. It floats over the bottom 24 px of the board area (it does not shrink the board).
- **Menu and `btn-leave`.** `btn-leave` of the game screen moved into the menu sheet (`btn-menu` → `btn-leave`); the Lobby keeps its own. The menu has `btn-menu-howto`
  and `btn-resign` (play phase only). `SheetState` got `{ k: 'resign' }` (store.ts, WS1's file) for the resign confirmation (`resign-sheet-yes` / `-no`).
- **Pick.** A card has to be opened (one tap) before `btn-pick-<id>` exists, as the plan says; WS1's minimal screen showed the button at once, so `modes-flat.spec.ts`
  now uses `takeCharm` from `e2e/flows.ts`.
- **Result sheet.** «Глянути на гору» folds it into a 56 px strip (`data-folded`, button `btn-show-result` unfolds it). It is capped at 68% of the screen height
  (the plan says 60%; with the stats, the switch and three buttons at 360x640 it needs a little more) and scrolls if it must.
- **Toasts.** `lastTurnToasts` / `presenceToast` (`src/game/lastTurn.ts`) are registered in `main.tsx` through `snapshotHooks`. None of them fire in hot seat. The vibration
  for my turn stays where WS1 put it (`sessionHost.ts`), so `lastTurn.ts` is pure. `partnerAway` / `partnerBack` come from the `connected` flags of the other seat
  while my own link is `online`.
- **Title art** is one inline SVG (`TitleArt.tsx`) plus two CSS fog bands; the moon, witch and stars move slowly and stop under `prefers-reduced-motion`.
- **e2e.** `e2e/flows.ts` holds the WS3 helpers (`takeCharm`, `bothPick`, `setupByTaps`, `turnByTaps`, `waitIdle`, `openSized`, `ownHub`); `helpers.ts` is untouched.
  `waitIdle` also waits until the lazy 3D board has mounted (a tap before that finds no `cellPoint`). `layout.spec.ts` skips the 25 `cell-<c>` buttons of the 3D board in the
  44 px check: they are WS2's screen-reader overlay, clipped to a few pixels. The hub-restart test starts its own hub on 4446 (data dir `.rooms-e2e-restart`) and stops it itself.
- **`.gitignore`.** `.rooms-e2e-restart` is covered by adding it to `towers/.gitignore`.
- **Screenshots** of every screen at 360x640 (device scale 1) are in `docs/screens/` (`title`, `lobby`, `pick`, `pick-open`, `game-idle`, `game-composing`, `game-top-view`,
  `sheet-log`, `sheet-charm`, `sheet-howto`, `sheet-menu`, `result-a`, `result-folded`).
- **Launcher.** One line in `hub/launch.mjs`, one card in `hub/index.html`, one row in `hub/README.md`. `node hub/launch.mjs --only towers --skip-build` was started and
  the picker's `/status` listed «Лиса гора» as `up`.
