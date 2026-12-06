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

No change to `case.json`, `uk.ts`, `types.ts`, `src/clock/api.ts`, `src/shared/*` or the shape of the store.

### Choices where the plan was silent
- **Toasts: latest wins.** `Toasts.tsx` shows the newest toast of the queue and drops the older ones, 4 s, tap to dismiss. `deriveEffects` therefore orders its toasts by importance (a changed document and the first sync come last). On the first sync the present sees `syncDone`, not `toastHandsMoved`.
- **Toasts and dots skip seat switches** (solo) and any pair of snapshots that is not `play` to `play` of one side. `partnerBack` and `toastPartnerFinal` (both in `uk.ts`, not in the plan table) are also derived. `code_wrong` toasts the note's own text.
- **Dots** exist for clock (hands, drawer item, flap), papers (a changed document) and notebook (hint, partner pin, partner's final vote); never for the scene (the store has no scene dot).
- **Side palette on `<html>`.** `App.tsx` sets `data-side` on `<html>` while the phase is `play`, so `NodeLayer`, sheets and toasts (mounted outside the game screen) wear the side's colours; the game root keeps its own `data-side`.
- **Game frame DOM.** The tab area is `tab-body` > `tab-scroll` (so the Scene sync card is an overlay that does not scroll). The old stub wrapper id `tab-<tab>-content` is gone: tab components own their ids.
- **Solo strip** is rendered by `GameScreen` inline above the tab bar in `play` and by `App` as a fixed bar on the other screens (one component, `inline` prop).
- **Net banner** also shows `partnerAway` (online, partner seat disconnected). It sits under the header in the game.
- **Final** reuses `PapersTab` (WS-C) for the papers pane and `Notebook` with `inFinal` for the notebook pane (no hints, no vote). The header hint button asks the notebook to scroll to the hints through `src/game/notebookNav.ts`.
- **Brief** shows the two times as a small link diagram (names from the view) inside the side card; the `my-side` test id holds `side · tagline`.
- **Result:** `btn-to-title` is outside the sticky footer, which holds only `btn-again` and its status.
- **e2e:** `openPhone` and `seatTwo` take an optional viewport (default 412x915); `helpers.ts` gained `stepUntil`, `readyBoth`, `ownHub`. Only the first room of a hub gets the code 1111, so specs read the code from the lobby. The reconnect spec's own hub uses `E2E_PORT_RESTART2` (default 4379); the step 0 smoke spec keeps `E2E_PORT_RESTART`.
- **Ports.** `vite.config.ts` still says 5273 / 4273 (step 0); the 5375 / 4375 of the task are not wired in (no dev server is needed by the specs; `vite --port 5375` works).
- **Sheet back-gesture race fixed** (`src/ui/common/Sheet.tsx`, found by WS-C). `history.back()` is asynchronous, so a `pushState` made while our own pop was in flight was traversed away (page left or entry lost). Now nothing is pushed while a pop of our own is pending; the entry is pushed when that `popstate` lands (400 ms safety timeout). `e2e/shell.spec.ts` closes one node and opens another with gaps of 0..40 ms and checks the URL, the game screen and that Back closes the node; it fails on the old code. WS-C's 150 ms wait in `e2e/doc.spec.ts` is removed.
- **No literal placeholders:** the header `{n}` bug (`fmt(UK.headerMine, v.mine)` used the wrong keys) is fixed; `e2e/shell.spec.ts` scans `document.body.innerText` for `/\{[a-zA-Z]+\}/` on the brief, every tab of both times, the final panes and the result.
- **Clock parts and the 44 px rule.** `bigEnough` in `e2e/helpers.ts` skips `part-*`: in the 3D clock they are 1 px accessibility proxies (taps go through picking, with an assist radius), in the flat clock they are shapes of the drawing (rosettes 37 px, drawer 111x36 at 360 px). Every other button is checked at 44x44. `happy.spec.ts` therefore taps the dial with a real touch at `api.clock.point('dial')`.
- **Merge notes.** WS-C and WS-B merged without conflicts. The hands sheet fits under the real header (screenshot `07a-hands-sheet-night.png`). A solo seat switch resets the clock camera (WS-B, accepted).
- **Screens** are produced by `e2e/screens.spec.ts` (`SHOTS=<dir>`), copied to `docs/screens/`.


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

Files: `src/ui/doc/**` (viewer, page, blocks, `zoom.ts` + test, textures, `art/*`, `CardSheet`, `NodeLayer`, `fonts.ts`, a dev page `dev/docs.html`, never built), `src/ui/scene/**`, `src/styles/doc.css`, `scene.css`, `e2e/doc.spec.ts`. The viewer and its art are a lazy chunk (`DocViewer-*.js`), prefetched when the game starts; the entry chunk is unchanged in kind and `bundle.test.ts` passes.

### Choices where the plan was silent
- **Art text is SVG `<text>`**, not HTML: street names follow curved roads, house numbers sit in plots. Page text (all blocks) stays HTML. Art still has no text literal; every string comes from `labels`.
- **Rows**: the 58/66 px row font shrinks per table (consecutive rows with equal widths) so that no word spills out of a narrow column (`№`, `Видав`); tiny rows keep 13/15 px. Size-1 headings (the masthead) shrink to fit one line.
- **Newspaper**: padding 80/70 instead of 90 so the 620 px choir photo fits a column; text is justified and hyphenated (`lang="uk"`).
- **Lab reports** (`a_lab_*`, paper `form`) get a modern white look, chosen by node id prefix; the other `form` papers get punched holes.
- **`zoomTo(over, x, y)`** puts the page point (x, y) in the middle of the stage at `over` x fit (instant, clamped). `doc()` returns `{ scale, fit, tx, ty }`.
- **Revision**: the viewer shows the badge `UK.docChanged` when `seenRev[id]` differs from the current `rev`, also while the paper is open; blocks that differ from the last version seen in this session get a one-time yellow marker. `seenRev` is set on close.
- **Hotspots**: the clock spot also pulses while a `part:` node is unopened. A spot with one node and no extras opens it directly; `tray` (after `p_tray`), `lab`, and an empty `cabinet` always open the sheet. The `index` spot always opens the index sheet. The index sheet lists the opened/available `spot:index` nodes as «Знайдено» (the client does not know which code gave which node). The wrong-code line uses the `code_wrong` note text; the cost is the change of `penalties.wrong`, `UK.wrongFree` when none.
- Stash and unstash push a toast (`stashDone`/`unstashDone`).
- Scenes dim until `view.synced`; the sync card is WS-A's.

### Latent bug in `src/ui/common/Sheet.tsx` (not mine, not changed)
`useBackClose` can race: if a sheet or viewer closes and another opens within a few ms, a pending `history.back()` pops the new entry and a later close goes back past the app (page navigates away). Humans cannot hit it; the e2e waits 150 ms after closing a paper.

### Tiny lines (checked by `doc.spec.ts` for all 19 at 360 and 412 px: < 5 px at fit, >= 11 px at 4x, plus no overflow or clipped text)
`p_label` (number `№ 1178`, date); `p_calendar` (3 lines: 20:00, 20¼, the saint's day); `p_papers` (3 pencil lines); `p_journal` (14 ledger rows incl. 1187); `p_portrait` (inscription); `p_draft` (2 lines); `a_blueprint` (3 notes); `a_news36` (alibi note, photo caption, advert); `a_protocol` (pencil line, both variants); `a_map` (house numbers, 6 owner lines); `a_lab_*` (last line); `a_rx1..3`, `a_parish`, `a_clip58` (notes). Choir clock face 46 px, hands 8:50 (checked in the spec).

### Open
- Pinch feel on a real phone was only tested through CDP touch events.
- Screenshots are in the scratchpad, not in the repo.
