# Deviations from PLAN-V2 (what, why)

## V0 (Foundation)

1. **`Settings` night fields are optional and omitted by default** (plan 3.4: `ruleset`, `hints`, `seenHowTo2` with defaults).
   The existing `settings.test.ts` asserts `defaultSettings()` and `sanitizeSettings(raw)` with `toEqual` against an object
   without these keys, and 8.0 forbids editing it. So the fields are `ruleset?`, `hints?`, `seenHowTo2?`, stored only when
   they differ from the default ("absent means pax / true / false"). Read them through `rulesetOf(s)`, `hintsOn(s)`,
   `seenHowTo2Of(s)` exported from `src/state/settings.ts` (import from `../state/settings`; `state/index.ts` is not a V0 file
   and was left alone). Writing is unchanged: `updateSettings({ ruleset: 'night' })`; writing a default value clears the field.
2. **`RoomView` is generic, default `GameState`** (plan 3.2: `game: AnyGame | null`). Widening the field broke the type check of
   the existing `server/*.test.ts`, which read `room.game` as a `GameState`. Now `RoomView<G = GameState>`, plus
   `RoomView2 = RoomView<Game2State> & { rules: 'night' }` and `nightRoomOf(room: RoomView): RoomView2 | null`. The wire frame is
   exactly as in the plan (a night room puts the `Game2State`, `v: 2`, into `game` and sets `rules: 'night'`); only the static
   type differs. V2 (hub) builds night frames with a cast to `RoomView`; `onlineSession.ts` narrows with `nightRoomOf`.
3. **`UK2` holds only the strings of section 9** (nested: `err2`, `set`, `hint`, `kind`, `face`, `questTitle`, `questDesc`).
   `content2` may import only `content/places` from `content`, so it cannot reuse `fmt`/`UK`; it has its own `fmt2`, and
   `errorText2(e)` returns `null` for errors whose text lives in v1 (`must_place`, `die_used`, `generic`...): the UI then
   falls back to v1's `errorText`. The how-to cards are a function `howTo2Cards()` and quest descriptions embed numbers
   (as words, from the constants) so they follow V7's final constants. Piece names come from the table of 2.2, magic faces from 2.3.
4. **Stubs live in `engine2/index.ts`** together with the types the plan declares inside later files (`Comp`, `Analysis2`,
   `BoardScore`, `PlaceCheck`, `Endpoint`, `Step2`, `VehiclePath`, `Link`, `BoardEvents`) plus an alias `EdgeStep2 = Step2 & { edge?: 'in' | 'out' }`.
   V1 replaces each stub block by `export * from './<file>'` and keeps the signatures. `QUEST_IDS` and `QUEST_GROUP` are real
   data in the stub (pure constants), not throwing stubs.
5. **`imports.test.ts`** also enforces the narrow rules of 3.5: `engine2` may import only `engine/path`, `content2` only
   `content/places`, `session/localSession2.ts` only `shared/engine2/content2/ai2/state`, `onlineSession.ts` additionally
   `engine2/serialize`; React is allowed in `ui2` and `game2`; `game` may import `game2`; the purity rule covers the four `*2` folders.
6. `FIXTURE_BOARD` has 20 pieces (plan: about 16), built over 5 rounds respecting the per-round limits; it also exports
   `FIXTURE_LOOSE` (the one loose end: cell 23, south).

## V3 (Drawing kit)

1. **`SFX_NAMES` / `SFX_RECIPES` stay at the 19 v1 names.** The unedited v1 test `audio.test.ts` pins both at exactly 19, so the five night sounds
   (`horn`, `drum`, `stamp`, `minus`, `seal`) live in a second table `SFX_RECIPES2` / `SFX_NAMES2` in `src/audio/sfx2.ts`. `SfxName` is the union
   `SfxName1 | SfxName2` (`index.ts`); `playSfxRecipe` looks in the v1 table first, then the night table. `playSfx(name)` works for all 24.
2. **`hum`** is `AudioManager.hum` (same interface as `chuff`), recipe in `src/audio/hum.ts`; the manager logs `hum:start` / `hum:stop` and ducks music like a near chuff.
   `fakeAudio.ts` needed no change (the existing fake nodes cover the voice).
3. **`night.css` must be imported by `main.tsx`** (V2's shell edit, see `docs/requests/v2-v3-night-css.md`): `imports.test.ts` forbids components from importing styles.
4. **Dice component is `DiceRow2`** (file `Dice2.tsx`): the name `Dice2` is the shared type of the four faces. `SpecialsRow` shows `specialsCountText(specialsUsed.length)`, i.e. used of three.
5. **`litWindows` default** is computed by a small local graph walk (`ui2/board/litWindows.ts`) because `analyze2` is a stub; callers that hold an `Analysis2` pass `litWindows`. V7: either keep it or pass `analyze2(...).lit` everywhere; a test pins it to the fixture board (cells 16 and 23).
6. **`ghost2` takes legality through `GhostCtx.canPlace`** (default: the engine's `canPlace2`). Tests use a local fake of the 2.5 rule. **V7 must re-run "legal dots equal cells where canPlace2 is ok"**:
   `ghost2.test.ts` has a block `describe.skipIf(!engineReady)` that runs it, and a fake-vs-real agreement check, automatically once `canPlace2` stops throwing; confirm it is not skipped after the merge.
7. **Vehicle paths** use local fixtures (`vehicles/vehicleFixtures.ts`: `fixturePath`, `fixtureTransferPath` and friends) until V1's `buildPath2` lands. `targetMs` means "from start until the arrival event" (departure, ride and transfer holds included).
   `vehicleRun` fires exactly one arrival sound (`whistle` on rail, `horn` on road); the `bell` is left to the caller (the link director plays it at the pop).
8. **Bus is a side view** mirrored vertically by `VehicleLayer` when it heads west (wheels stay down); `VehicleLayer` renders both bodies per sprite and shows the one of the current net (so the swap needs no React re-render).
9. Extra `Board2Props` (additive): `testId`, `names`, `labelSlot`, `onExit`, `onCellDown`, `svgRef`, `className`, `playArea`. Exit signs always carry `data-testid="exit-<slot>"`.
