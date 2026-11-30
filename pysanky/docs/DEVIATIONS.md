# Deviations from docs/PLAN.md

Each builder appends a section. Nothing here changes rules, numbers or copy.

## WS-A (the table: game screen and the pysanky)

- **Dependencies:** none added.
- **`src/art/motifs.tsx`, not `motifs.ts`:** the motif drawings are JSX. `MOTIF_DRAW` keeps the planned shape (`(palette) => ReactNode`, with an optional second argument for the hatch lines). `motifs.test.ts` stays a `.ts` file.
- **Belt curve:** a band's control point is `y + k(y)` as in 10.2, but the motifs sit on the real curve (displacement `k/2 * (1 - ((x-50)/50)^2)`) and are turned with its slope, so they follow the band exactly. Tier 2 motifs sit at x = 20, 50, 80 (a 30 px tile would overlap at 22/78). Tier 2 caps and the filler both use `a2` as written; the cap is separated from the filler by a rule. The tier 3 medallion fills `a1` at 50 % instead of 35 % (35 % was muddy on yellow and green); the sun is drawn at 35 px and the other motifs at 40 px so that the rays stay inside the oval.
- **Card geometry:** `cardH = clamp(74, floor((H - 334) / 3), 112)` (plan: 318). The 8 px embroidery strip and the gaps inside the stack of rows take 16 px more than the plan's budget; this gives 76 at 360x560, 102 at 360x640 and 112 on a Pixel 7. In hot seat the 16 px banner strip above the action bar takes a further 20 px from the cards. Cost pips on a card are 21 px wide (sign 9 px + number) so that four fit in 93 px.
- **Bank jars:** the jar count is a badge on the jar's bottom-right corner, not a number to its left (a 44 px jar plus a number do not fit six to a 336 px row).
- **Patron chips:** the renown star sits on the portrait's corner, and the wishes are slim egg-pips (3 per row, up to 2 rows) so that five wishes (Madame Jacqueline) fit a 112x48 chip.
- **State:** the table's ui state is the marked block in `src/state/store.ts` as planned (`pick`, `gameSheet`, `seen`, `marks`, `peek`). `seen` is a per-seat map (not one number) so that hot seat can show «what changed» for whoever receives the phone. Besides the planned «my turn after the other seat's turn» rule, the marks also appear when a reply arrives with no view in between (a bot with zero delay, tests).
- **Integration edits to step 0's files:** `src/App.tsx` (the `GameScreen` import), `src/main.tsx` (imports `game.css`; `?debug&gallery` renders the gallery instead of the app), `src/state/store.ts` (the WS-A block). `src/game/debugApi.ts` is untouched: `GameScreen.tsx` sets `debugHooks.ui` as a side effect of being imported.
- **Toasts:** the table pushes only its own toasts (take refusals, `toastWaxOnly`, `hotseatPeekHint`). `toastYourTurn`, the visitor, last-round and blind-draw toasts belong to WS-B's `toasts.ts`; the vibration is already in step 0's `sessionHost`.
- **Motion:** the jar lift, the sheets, the «what changed» ring (2 x 600 ms), the bank badges and the opponent strip flash are in. The flying jar and card animations of 10.5 (a taken jar flies to my table, a painted card flies to my table, a refill deals in) are not built: the state frame is shown at once. `prefers-reduced-motion` is honoured by base.css and by the ring rule.
- **Hold-to-peek:** a tap on a face-down basket card opens its sheet from the `click` event (opening it on `pointerup` let the synthesised click hit the new sheet's backdrop and close it); a press held 250 ms or more only peeks.
- **Gallery:** `?debug&gallery` (it needs `?debug`, as planned). The screenshot is `docs/screens/gallery.png`. Besides the 65 eggs it shows jars, wax, pips, signs, card backs, icons and the eight visitors.
