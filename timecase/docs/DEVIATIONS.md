# Deviations, contradictions and notes

One section per stream. Each stream edits only its own section.

## Step 0 (scaffold and engine)

No change to `case.json`, `uk.ts`, `types.ts` or `scripts/check-case.mjs`; `node scripts/check-case.mjs` prints `case OK`.

### Choices where the plan was silent
- **Views outside `play`.** `view.available` is `[]` and `view.hintNext` is `null` in `brief`, `final` and `done`: nothing can be opened or asked then, and an empty list keeps unopened titles out of the final screens. `view.opened` stays complete in every phase.
- **The past's drawer item.** `clock.drawerItem` is the stashed bottle for either side once that side's own drawer is unlocked (the past sees what it stashed, the present sees what the past left). A locked drawer shows nothing, so the present never learns of a stash before it has pressed its rosettes.
- **`view.sides` carries both sides' `name/tagline/year/scene/brief`.** This is what `types.ts` says, and it is public by design (the brief screen shows the partner's time). The briefs contain no puzzle knowledge.
- **`lab.nextCost`** is the exact change of the penalty for the next analysis (0, 2, 2, then 0 once the cap of 4 is reached).
- **Intent parsing (`server/parse.ts`)** is strict about shape and range (`hands` h 1..12 and m 0..55 integers, `rosette` i 0..3, ids `[a-z0-9_.:-]` up to 40 chars, `index` code 1..8 digits). A value that is well-formed but wrong (`m: 7`, a 3-digit code) reaches the engine and comes back as `bad_value`; a malformed frame is `bad_frame`.
- **`again` in a solo session** speaks for both seats with one tap (like the hot-seat of `pysanky`). Online, each seat votes.
- **Solo session names** are `[name, name]`; there is no bot and no second player's name.
- **`seq` in `again`:** the intent that completes the pair returns a fresh `newGame` (seq 0); a single vote increments `seq`.
- **No `--seed` flag.** The game has no randomness; the pysanky flag was dropped (`playwright.config.ts` does not use it).
- **`debugApi.ui.show(id)`** goes through `showNode`, so it sends `open` first when the node is only available.

### Observations on the case (nothing changed)
- The dial cards say «21:45», `clock.start` is 9:45: the dial has twelve hours, so the same time. The clock chip (`UK.clockTime`) shows `9:45`; the card text keeps the evening reading. WS-B: do not «fix» either.
- `Корчинськ` and `дигітоксин` appear in both times, so the hub redaction test uses only strings that are written on one side (`Гриньків`, `1408`, `Сховок Б`, `конюшина, маківка` for 2026; `4:10`, `маківка, жолудь` for 1936). The bundle test (13.4) still uses the four words of the plan, as they are about the client bundle, not about a phone.
- The label number `1178` is a real index code (the label lies): it opens `a_card1178` for free. The scripted solution never asks for it, so `a_card1178` and two of the three laboratory reports stay in `result.missed` of a perfect game. That is intended.

### Plug-in points
See `src/ui/slots.ts` and the header comment of each stub.

## WS-A (shell and flow)


## WS-B (the clock)

Files: `src/clock/**` (except `api.ts`), `src/ui/clock/**`, `src/styles/clock.css`, `e2e/clock3d.spec.ts`. `api.ts`, `uk.ts`, `types.ts`, `store.ts` untouched.

### Deviations from PLAN 5
- **Double tap focus distance** is 3.6, but on a canvas too narrow to show the whole dial it is larger (`focusDistance(aspect)`, about 4.5 at 360 px), so no sign is cut off. A double tap at or near that distance resets the view.
- **A single tap on any part except a rosette waits 300 ms** (the double-tap window) before `onTap`; rosettes answer at once, so four quick presses are never taken for a double tap. `__timecase.clock.tap()` and the `part-<id>` buttons are immediate.
- **Drawer tap**: an unlocked drawer slides out and opens the sheet on every tap (it never toggles shut by tap); `btn-drawer-close` in the sheet (UK.btnDrawerClose) pushes it in. When the drawer unlocks it slides out by itself but the sheet does not pop up, so the tab bar stays reachable.
- **Camera follows the ui state** (not in the plan): the hands sheet lifts the dial into the free top part of the screen, the open drawer looks down at the tray, opening the back door looks into the case from above (floor, flap and letter are otherwise hidden by the lip). Each restores the previous view when it closes.
- **Door plate texture is 1024 x 512** (plan: 512 x 256), for legibility; the underside text is drawn twice for weight.
- **`btn-lab` is rendered only when `view.lab.canSend`**, else a note (labAlready / labNothing).
- **`ClockHost` takes two extra optional props** (`onTilt`, `onFail`; type `HostExtras`); `onTilt` defaults to the store (lying down also closes the back door). `ClockHandle` objects of the 3D clock carry one extra method `press(part)` used by the debug `tap`.
- **Hidden `part-<id>` buttons** exist for every part in both clocks (clipped to 1 px), so every part can be reached by testid even when its view is not on screen. The flat clock draws real shapes with the same ids for the parts of the current view.
- Hands: the clock remembers the last hands it drew per side (`memory.ts`) and animates from them when the tab is mounted again; cleared while the game is not synced.
- One WebGL renderer holds both worlds: switching seats on one device (?solo) costs nothing the second time; the camera resets to the front view then.
- MSAA is on only when `devicePixelRatio < 1.75`. Pixel ratio logic as plan (max 2, auto fallback 1.5 then 1, `?gfx=low`).
- The dev page is `src/clock/dev/clock.html` (dev server only, not a second build entry: `vite.config.ts` is not WS-B's). `?side=present&m=back,flap,tilt,open,item=heart,key,h=4:10&flat`.
- ClockTab hides the 3D gesture hint in the flat clock. The dial's flat drawing is larger than true scale so the signs can be read.

### Numbers (software GL in the container, 412 x 915)
Draw calls 31 (budget 70), triangles about 6 500 (20 000). Idle renders 0 frames. Orbit loop: about 35 fps unthrottled and 21 fps with 4x CPU throttle on SwiftShader (CPU rasteriser; JS time per frame 1 to 3 ms). Not measured on a real phone.

### Open
- The shell (stub GameScreen) was used for screenshots; the hands-sheet layout should be re-checked once WS-A's frame is in.
- Screenshots: `CLOCK_SHOTS=<dir> npx playwright test e2e/clock3d.spec.ts -g screenshots --project=small --project=portrait`.


## WS-C (paper and places)

