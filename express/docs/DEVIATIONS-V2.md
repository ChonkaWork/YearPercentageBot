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

## V1 (Engine 2)

1. **`randomRound2` lives in `engine2/random.ts`; `testkit.ts` re-exports it.** Plan 4.3 puts it in `testkit.ts`, but `testkit.ts`
   imports vitest (`usePlanDefaults2`, as v1's testkit does) and `game2/devSession.ts` needs `randomRound2` in production code.
   `index.ts` exports it from `random.ts`; tests may import it from either file. `testkit.ts` is not exported by the index.
2. **`FIXTURE_BOARD` legality is asserted in `src/content2/fixtures.engine.test.ts`**, not in `engine2/`: engine2 tests may not import
   `content2` (import rules), content2 may import engine2. It is a new file; no existing test was touched. The engine keeps its own
   copy of the fixture layout (`fixtureLayout()` in `layout.ts`, also the `drawLayout` fallback) and of the place-to-net table
   (`PLACE_NET`); the test asserts equality with `FIXTURE_LAYOUT`.
3. **`applyIntent2` `ready` is idempotent**: a second `ready` from a seat that is already ready returns `ok` with the unchanged
   state (a double tap must not produce an error toast). `ready` outside `sealed` is `wrong_phase`.
4. **`pending` stores the canonical orientation** of each action (the piece is stored canonically, the action in `pending` matches it,
   so undo and `decodeGame2` can find the piece by cell). The action a client sends may use any orientation of the same layout.
5. **`analyze2` details the plan leaves open**: `comps` hold only components that contain at least one piece group (an exit slot with
   nothing attached is not a component; `exitComp` is -1 for it); `comps` are ordered by the lowest cell they hold. With `only`,
   groups without an exit of that net do not exist (`compOf` returns -1) and `loose`, `lit`, `cycles` are computed on the restricted
   graph. `cycles` is `edges - nodes + components` of the group graph without slot nodes.
6. **`diffLinks` tie-break**: a new component is split into the parts that were separate before (an exit that had nothing attached
   is a part of its own). Parts are ordered by size, then "had nothing attached before" first (that is the newly joined exit),
   then lowest slot. Every part except the largest links from its lowest slot to the nearest exit outside the part, at most two links.
7. **Routes**: a route from a slot to the same slot is `null`. `{ cell }` endpoints start (or end) at the centre of the cell at any
   of its groups. `station` on a step means the traversed group is a station group. Stops of `buildPath2` are at the outer end of an
   edge stub, at the middle of every station traversal, and at the cell centre where a route starts or ends inside a station cell.
   The `via` kind is never a station.
8. **`tuning.ts`** also carries `LINE_POINT`, `CASTLE_CELL`, `LOOSE2`, `SPECIALS_PER_ROUND` (not tunable per 5.5, but read through
   one path), `TUNED2` (empty patch for V4), `applyTuning2` and `netPoints(n)` (clamped table lookup).
9. **Extra exports** beyond the plan, all inside engine2: `freshPlayer2`, `shapeOf`/`dirBetween`/`opposite` (board.ts, cached per-orientation
   exit tables used by the fast paths), `buildGraph` (graph.ts, group graph), `PLACE_NET`, `APART_PAIRS`, `netPatternOk`,
   `fixtureLayout`, `LONGEST_CAP`, `lastLongestExpansions`.

## V2 (Hub and client shell)

1. **`src/engine2/serialize.ts` is a placeholder** (throws `not implemented`). The import rules let `onlineSession.ts` reach only
   `engine2/serialize`, which does not exist until V1 lands. V1 owns the file: on merge take V1's version (same exports,
   `encodeGame2`/`decodeGame2`). `onlineSession` wraps the call in try/catch (a throwing decoder makes the frame invalid).
   `onlineSession2.test.ts` mocks the module, so it passes with the placeholder and with V1's version.
2. **Shell widgets live in `src/game2/shellBits.tsx`, not in `ui2`** (`RulesSwitch`, `HintsRow`, `roomBadgeText`, `nightName`),
   and the v1 screens get them through re-exports of `game/sessionHost.ts`. Reason: `imports.test.ts` lets `ui` import only
   `game` (never `game2`, `ui2` or `content2`) and 8.0 forbids editing that test. Same reason for `src/styles/shell2.css`
   (compact switch; keeps the Title inside 360x640), imported by `main.tsx`.
3. **`?rules=night|pax` is applied in `main.tsx`** by writing `settings.ruleset` (so it is stored like a click on the switch), not as
   a non-persistent override. `activeRuleset()` in `host2.ts` reads the setting.
4. **`HowTo2Screen`, `Game2Screen`, `Results2Screen` are placeholders** in `src/ui2/screens/` (HowTo2 is V5's file; V2 created it so
   `App.tsx` can mount it). The first start of a night game opens `howto2` once (`seenHowTo2`), then `game2`.
5. **Solo save key `chuh.solo2`** is computed in `host2.ts` (`solo2Key()`, with the `?slot=` suffix) because `state/persistence.ts`
   `KEY_BASE` is not a V2 file. Title `btn-resume` shows for the selected ruleset only (night: `chuh.solo2`, pax: `chuh.solo`).
6. `onlineSession.create(name, o)` also accepts a bare `MapMode` as `o` (v1 signature and tests). A night create frame carries
   `rules: 'night'` and no `mapMode`; the hub stores `mapMode: 'same'` for night rooms and the lobby hides the map control for them.
7. `RoomsOptions.rulesets?: { pax?, night? }` (any `ServerRuleset`) is the test hook of 8.3; `startHub` does not forward it.
   `hub.ts` is unchanged.
8. Night intents in a night room travel as `intent2`; a malformed `intent2` body is `bad_frame` like a malformed `intent`;
   the wrong frame type for the room's ruleset is `bad_intent`.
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

## V5 (Game 2 screen, link moment, notebook, how-to)

1. **`src/main.tsx` imports `styles/game2.css`** (one additive line, like V3's `night.css`): `imports.test.ts` forbids components from importing styles, and `game2.css` is V5's file (plan 8.6) but only `main.tsx` can load it.
2. **`host2.startSolo2` falls back to `game2/devSession.ts`** while V4's `createLocalSession2` still throws "not implemented" (plan 8.6 asks for `devSession.ts`; the fallback makes it reachable without editing V2's `sessionHost`). The dev session has no save (no `chuh.solo2`) and a random-play opponent. **V7 deletes `devSession.ts` and the `catch` in `startSolo2`.**
3. **`playRound()` of the debug API plays `randomRound2`, not the strong bot** (`ai2` does not exist on this base). `TODO(V7)` in `debugApi2.ts`: swap for V4's bot call. Extra debug call `playToSealed()` (not in 7.4) stops in `sealed` so a test can look at the overlay.
4. **`<SealedSlot />` is a stand-in in `src/game2/sealedStub.tsx`** (no props, reads `useGame().session2`, test ids `sealed-overlay`, `btn-ready`, `ready-opp`). V6/V7: change the single import in `Game2Screen.tsx` to `ui2/reveal` and delete the stub (and its `.sealed-stub` rules in `game2.css`). `registerRevealDebug({ reveal, revealSkip })` is exported from `game2/debugApi2.ts`; until called, `reveal()` answers `{ step: 0, total: 0, done: false, cat: null, running: [0, 0] }`.
5. **Link director details.** `RoundEndInfo` has `last` (not `final`: the no-leaks guard rejects the key `final`) and `oppBoard` (layout and the opponent's pieces after the round, so the runtime can draw their route highlights). `Play.link` is null for a castle-only flash. The vehicle rides from `slots[0]` (the newly joined exit) to `slots[1]`, so the first leg can be the road one (the bus leaves first and the train takes over at the transfer). `__chuh.v2.links()` leaves out castle-only plays.
6. **The director and the runtime are singletons of `game2/host2.ts`** (`linkRuntime`, `onLinkEvents`, `linkLog`), fed by `handleSnapshot2` for every night snapshot; the frame loop (`requestAnimationFrame`) starts with the first night snapshot. `clearHost2` resets both.
7. **Layout numbers.** Quest strip 40 px high (plan 36) and tray tiles of the specials row 42 px (plan 44) so every control is at least 40 px and the specials row plus its count fits 340 px. The board is 344 px at 360x640 (412 px wide: 396). The top bar keeps the round label, the notebook button and the menu button in one row (buttons 40x40).
8. **Done indicator** is `n/4` next to the quill (n = `pendingCount`, capped at 4: a special adds a fifth action) and a wax seal when done; the v1 text «малює…» is only in the tooltip.
9. **Kind picker** (`kind2-*`) closes after a kind is chosen (a wand shows nine kinds and would cover the board); tapping the die again reopens it; the hint line then names the chosen kind.
10. **Notebook**: unfulfilled quests show «не виконано» (v1 text `revQuestNone`), not a percentage; the six rows are buttons (`nb-<category>`) that are disabled when there is nothing to highlight. `notebookRows` lives in `ui2/components/notebookModel.ts` (pure, tested). The notebook sheet is the v1 parchment `Sheet`.
11. **Menu in the game**: `btn-menu`, `btn-menu-settings`, `btn-menu-howto` (opens `howto2`), `btn-home` (same ids as v1; plan 7.1 lists none).
12. The opponent's mini board is the `board2-opp-mini` button (as v1's `board-opp-mini`); the pieces of the current round are absent from the data (redaction) and the new ones draw in (120 ms stagger) at round end; `board2-opp-full` and the title use `oppFullTitle`.
## V6 (Sealed phase, reveal, results)

1. **`reveal.css` must be imported by `main.tsx`** (`imports.test.ts` forbids components from importing styles), see
   `docs/requests/v2-v6-reveal-css.md`: add `import './styles/reveal.css';` after the `night.css` import. Without it the overlay, the
   reveal and the results render unstyled.
2. **`registerRevealDebug` is not on this base.** V5's `debugApi2.ts` is a stub here. The two debug methods are implemented as
   `revealDebug` (`src/game2/revealFlow.ts`, `reveal()` and `revealSkip()`, backed by the player of the mounted results screen) and the
   registration lives in one place, `src/game2/revealDebug.ts` (`registerReveal()`, called once by `Results2Screen`). After V5 merges, replace
   its body by `registerRevealDebug(revealDebug)` (the file says so). The call is a no-op until then.
3. **`SealedSlot` / `SealedOverlay` take no props**: they read `session2` from the store and send `{ t: 'ready' }` through `send2`.
   `SealedSlot` renders `SealedOverlay` only while the phase is `sealed`, so V5 mounts `<SealedSlot />` unconditionally.
4. **Who plays the reveal** (`src/game2/revealFlow.ts`): a store subscription (installed when the module is first imported, which the results
   screen does at app start) records `sealed -> over` for one game seed; `Results2Screen` plays the reveal only then. A page that loads into an
   already finished game shows the results at once with `btn-replay`. It does not depend on V5 mounting the overlay.
5. **Script additions (all additive to the plan's types):** `RevealVisual.network` has `exitAt` (wave distance of each exit's cell, so the signs
   light when the glow reaches them); `RevealVisual.total` carries `winner`, `viewer` and `totals` (the player needs them for `win`/`lose`
   and the panel). Castle windows are ordered centre first. `ledger` values are by absolute seat (not viewer-first), like `delta` and `running`.
   The «Мережі» ledger value is cumulative over the seat's network steps; the loose row value is `-count`. A seat with no network gets
   one `networksRest` step with `count: 0`. The reduced script has no rides (`ride: null`).
6. **Player additions:** `view()` (the stage state, a new object only when something visible changed, used with `useSyncExternalStore`),
   `script()`, and the option `startDone` (finished state without a sound, used for a reload). A tap jumps to the last 350 ms of the step
   (the end state stays visible, the ledger has landed) and a second tap moves on; `skip` and `fast` finish at once and fire `win`/`lose`
   once. The ledger row lands before the end of its step (`landAt`), not at the end, so the counter and the ledger agree.
   `ledger` «Разом» shows `null` until the first row has landed, then the running sum.
7. **Sounds:** castle `tick` per window and `chime` for a full castle, exit `bell` dings in the wave, `tick` per line cell (from the vehicle's cell),
   `stamp` when a counter lands (not in ribbons, where the two ribbon stamps are the landing and each follows a `drum`), `minus` per loose end,
   `chime` for «no loose ends», `fanfare` per quest row somebody fulfilled, `win`/`lose` (a tie sounds as `win`, as in v1). The opening `drum`
   roll is played by the results screen when the reveal starts, not by the player.
8. **Layout at 360x640:** the stage board is `min(100vw - 16px, 100dvh - 338px)` (302 px at 360x640, plan: `100dvh - 300px`) so that R7 holds
   (the whole ledger is visible under the board with no scroll). Larger phones use the full width. The two small boards of the ribbons, quests
   and total stages are about 137 px at 360 wide. Landscape: stage left, ledger right (`min-aspect-ratio: 1/1`).
9. **Strings:** no new strings; the lead is shown with a crown and a highlighted column, not text. Quest cells use `revQuestFirst`/`revQuestSecond`.
10. **Profile stats are not recorded** for night games (v1's results screen calls `recordGame`; the `best score` of a night total would mix with
   pax scores). V7 decides whether the profile should count them.
11. Vehicles on the stage are drawn at 1.7x (`sprite.scale`) because the stage board is the whole show; the cell highlight is steady (no pulse),
   the loose ends flash red (ring, cell outline, a short red inner glow on the board) on top of the buffer mark.
12. The tests that render components use `react-dom/server` inside `*.test.ts` files (the vitest include is `*.test.ts` only, no DOM).
