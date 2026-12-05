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
