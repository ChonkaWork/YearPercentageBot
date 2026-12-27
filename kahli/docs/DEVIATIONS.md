# Deviations from docs/PLAN.md

Rules, numbers and copy (`rules.ts`, `uk.ts`, `types.ts`, `wire.ts`, the engine and the bots) are unchanged. No bug was found in the given engine or bots.

## Step 0

1. **Extra stub files.** Besides the stubs of section 15, step 0 leaves `src/ui/screens/HowToSheet.tsx` (a plain list of the five pages; `App.tsx` imports it), `src/ui/game/TilingOverlay.tsx` (renders nothing; WS-A's `GameScreen` mounts it), `src/game/toasts.ts` (`installToasts()` does nothing; WS-C fills it), `src/art/Gallery.tsx` (a one-line page for `?debug&gallery`) and empty `src/styles/{game,tiling,reveal,shell,tips}.css` so that `main.tsx` never has to change.
2. **Rejected intents are toasted by `sessionHost.ts`** (`errorText(lastError)`, as pysanky), not by `toasts.ts`. 9.3 lists it with the toasts; the pure `toastsFor` of WS-C should leave that one out.
3. **`debugApi.ts` hooks.** `debugHooks.ui` holds the stubs of `select / target / confirm / undo / open / hints / state`; WS-A fills the first five and `state`, WS-C fills `hints` with `Object.assign(debugHooks.ui, { ... })`. `debugHooks.tilingSkip` and `debugHooks.revealSkip` are WS-B's.
4. **`Session.create(name, free)`** for the local session: `free` comes from the options (`createLocalSession({ free })`) when given, else from the argument. A resumed local game keeps the stove it was saved with.
5. **Hot seat, wall phase:** the session's `seat` is the first seat with a `toPlace` (5.6), so after a place the view switches to the other seat when it also waits.
6. **Test-only additions:** `server/testkit.ts` drives the wall phase too (`botIntent` answers a `place`); `e2e/step0.spec.ts` is the step-0 smoke (two phones with a hub restart and a reload on both stoves, and the six local URL shortcuts). It uses two own hubs on `E2E_PORT + 1` and `+ 2` (4296 and 4297 by default).
7. **Title stub:** `hints-toggle` writes `off` / `on` to `kahli.hints`; WS-C owns the real format of that key and replaces the stub.

## WS-A (art and the table)

8. **Art follows the approved sketch, not the numbers of 10.2.** Motif shapes (bird, flower, deer, fish, vase), frames (inset 5, stroke 1.2; rope 1.7; the wavy frame is a real wave path; the vase frame is two thin lines), the glaze (white sheen 36% along the diagonal, a dark lower-right edge up to 24%, one highlight ellipse at 42%) and the body (corners moved by about ±0.55 px, radius 5) are those of `kahli-plytky.png`. The picture turn is ±2.5° (spec ±3°). The faint (empty stove) tile uses the glaze colour at 50% (cream: `#fff8e8` at 75%, so that it shows on clay). The rooster is the sketch's token.
9. **`my-score` lives in the top bar**, next to the opponent's, as in the sketch (`kahli-ekran.png`), not in the shard zone; the shard row's right side holds its label and the running penalty (`penalty`). Tile sizes in the opponent miniature follow the strip height (8 px and up) instead of a fixed 9 px.
10. **Vertical budget.** Zone heights are tighter than 3.3 (top bar 28, trays with a 14 px label line, middle 46, action bar 50, shard block 46) so that rows keep 44 px at 360x560; `P = clamp(36, floor((H - 340) / 5), 50)` as written.
11. **`btn-bag`** is a 44x44 button whose visible chip is 44x24 on the trays' label line; its box reaches 20 px up into the corner of the opponent strip.
12. **Hot-seat banner** (`hotseatBanner`) sits on the trays' label line (between «Лотки» and the bag chip) instead of a strip above the action bar: a strip costs 21 px and shrinks the shelf rows below 44 px at 360x560. The chip reads `turnYours` in hot seat (the banner names the player) and the scores show numbers only.
13. **The action bar** is 54 px at 360x560 and steps its font down from 13.5 to 10.5 px so that a two-sentence preview (up to four lines) never clips; while a target is chosen it borrows up to 18 px from the opponent strip on taller screens. The strip is 52 px minimum, its miniature cell 8 to 15 px (grows with the height); from 166 px it shows the whole board at 20 px cells.
14. **Centre strip, five kinds + rooster:** the group buttons shrink from 44 to 40 px wide (tile 30, count beside it); at four or more groups the rooster caption is dropped.
15. **Not done:** the flight of tiles from the source to their cells (10.5) is a 250 ms settle-in of the arriving tile instead; no `vibrate(20)` on my own break; the «glaze sweep» of a tile set into the stove belongs to the tiling overlay (WS-B). The `?debug&gallery` screenshot is in the scratch folder, not in `docs/screens/` (WS-C's folder).

## WS-B

1. **Files.** Besides the files of section 15: `src/game/tilingControl.ts` (the snapshot hook, the skip, the store plumbing; with `tilingControl.test.ts`) and `src/ui/screens/StoveMini.tsx` (a finished stove for the reveal and the table). `store.test.ts` (step 0) now calls `setTiling({} as never)` because `TilingState` has a real type.
2. **The playback lives in the store (`tiling`), not in the component.** The overlay is mounted by `GameScreen` and again by `ResultScreen` (the last round ends in `done`, which `App` routes to the result). The script is a function of `base` (the last draft view) and `view` (the newest); the overlay remembers played steps by `stepKey`, so the script can grow while players choose columns. `tilingScript(prev, next, order?)` takes an optional order (hot seat: the round's opener first). `TilingStep` additions: `floor` carries `rowDone` and `stays`; `choose` is also used, without a timer, for the opponent's pending choice (the overlay then shows `hintPlaceWait`); `board` is a zero-time marker.
3. **`tilingStays` is left out of the last round** (the game is over, there is no next round to wait for).
4. **Reveal and result stoves are `StoveMini`, not `BoardView`**: the shelves no longer matter there. Reveal cells are up to 30 px, the table's 22 px (26 px when the screen is at least 620 px high).
5. **Toasts.** The overlay itself pushes `tilingNextRound(You)` (on the `next` step) and `toastLastRound(You)` (when it reaches the tile that completes the row, as 9.3 asks). WS-C's `toasts.ts` must not toast a `last` entry again.
6. **Extra test ids:** `reveal-screen`, `reveal-side-<seat>`, `reveal-score-<seat>`, `reveal-headline`, `result-headline`, `result-col-<seat>`, `result-table`, `result-total-<seat>`. `btn-skip` is also the reveal's skip.
7. **The chooser reuses `BoardView`'s test ids** (`shelf-<i>`, `cell-<r>-<c>`, `floor`, `penalty`) while `my-board` is still mounted under the overlay: tests must scope them (`place-chooser >> cell-1-2`). `btn-confirm` is the chooser's confirm, as 5.3 says; the game screen shows none in the wall phase.
8. **After a reload** in the wall phase there is no `prev` view, so the chooser opens directly and a placed tile is not replayed (6, "Reconnect or reload"). `?bot=` / `?hotseat` URLs always start a new game; a reload test must go through the Title's `btn-resume`.
9. **Seen in WS-A's `BoardView` (not touched):** in the chooser (`onCell` given, free stove) the empty cells paint on the `.btn-cell` button too (`cls` is put on both), so the rows look fused into one clay block.
