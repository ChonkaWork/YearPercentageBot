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

## V4 (Bots, sim, balance, solo session)

Numbers: `docs/BALANCE-V2.md` / `docs/balance-v2.json` (3000 strong-vs-strong games, variants 600 games each, strong vs greedy 600, greedy vs random 300).
22 of 27 targets pass. Strong bot: 95% vs greedy, greedy 100% vs random, about 0.36 s per strong-vs-strong game on one core.

### Tuned constants (all through `TUNED2` in `src/engine2/tuning.ts`; V7 copies them into `constants2.ts` and the section 9 texts)

| Constant | Plan | Tuned | Why |
|---|---|---|---|
| `NET_SCALE` | 2 5 8 12 16 21 27 33 40 | 2 5 9 14 19 24 29 34 39 | Flatter top, richer middle: networks 37-39% of positive points and lines at 32.5% (N8), a smaller premium for the three-way merges of the station specials. `[2]`, `[3]` stay because the existing `fixtures.engine.test.ts` asserts 5+2+2. Convex, increments 2..5, equal to `4(n-1)` only at n = 7. |
| `QUEST_FIRST` | 6 | 7 | Quests 15.5% of points, noQuests loses to the standard bot 60% (N18). |
| `QUEST_N.fiveStops`, `threeTransfers`, `longBoth` | 5, 3, 6 | 7, 5, 8 | Strong bots build big networks; the largest allowed steps (+-2). `tidyPieces` stays 12 (the existing `tuning.test.ts` asserts the plan value). |
| `RAIL_WEIGHTS.railT`, `ROAD_WEIGHTS.roadT`, `FREE_WEIGHTS.T` | 2 | 3 | N20: a wand face was worth +6 points over a plain game; more T pieces on the dice bring it to +3.3. |
| `MAGIC2_WEIGHTS.via` | 2 | 1 | The viaduct was the weakest magic face; the face table in the report shows the stations and the viaduct are within -1.2..0 points, owl +2.2, wand +3.3. |
| bot weights | `specialHold 2.2`, `quest 0.6` | `5.5`, `1.1` | First special in round 2.9 on average instead of round 1 (N14); quests are pursued. |

`SPECIALS_PER_GAME` stays 3 (4 was no better for N13 and breaks N12). Everything else of 5.5 is at its plan value.

### Targets that miss, and why (kept as measured)

- **N13 (kind shares) and N15 (noSpecials 88%).** `kingsX` and `kazan` are used in 93% of games, `twinRail`/`twinRoad` in 13%. The marginal power of each special
  (one bot may place only that kind, against a bot with no special) is `kazan` 72%, `kingsX` 71%, `twinRail` 65%, `twinRoad` 62%, `weave` 61%, `duo` 58% win share,
  and all three together 90%. The two three-exit stations are worth about four ordinary pieces each. No allowed number moves them (dice weights, `NET_SCALE`,
  ribbons, `SPECIALS_PER_GAME`, bot weights were tried); a rule change is needed. See `docs/requests/v2-v4-specials-and-quests.md`.
- **N22 and N23 (quests).** With strong bots `threeTransfers` (99%), `crossTown` (97%), `fourSides` (97%), `fiveStops` (91%) are too easy and `tidy` (14%), `express`
  and `nightBus` (21-22%) too hard; the named-pair quests need a rail-only or road-only path, which bots that build mixed networks rarely walk.
  `heart` is fulfilled by both players in the same round in 81% of the games where both fulfil it (identical dice). Thresholds went to their allowed limits.
  5.5 says to drop such quests from `QUEST_IDS`; V4 did not, because the existing `quests.test.ts` asserts all ten ids are in the pool and appear in 300 draws.
  Recommended removal (leaves 7): `threeTransfers`, `crossTown`, `tidy`. See the request file.
- **N24.** Mean scoring networks 1.06 (target 1.2-2.2): strong bots merge everything into one network (largest network 7.3 exits, all ten in 1.5% of games, both fine).
  Making small networks more valuable would break the existing fixtures test and the convexity rule.

### Other deviations and notes

1. `Weights2` gained optional fields: `net` (multiplier of the network points now, for `longOnly`/`castleOnly`), `noSpecials`, `railOnly`, `specialKinds` (experiments). `variants.ts` follows the table of 5.2.
2. The bots use only information a player has: my board, and the opponent's board through `redactFor2` (so the ribbon term sees last round's lines only).
3. Evaluation simplifications of 5.1: a loose end is "permanent" (weight 1 in every round) when it faces an occupied cell's blank side; the dead-pocket rule is not implemented.
   Network potential walks empty cells with one BFS per net from the open ends of the best network (a net change costs `transferCost`).
4. `strong`: the beam expands the dice only; specials are expanded at the root (best 12) and, for the best 4 finished boards, as a last step followed by a greedy fill of dice a special may have opened.
   Seeded noise is a hash of the board key, the game seed, the round and the seat, so equal boards get equal noise.
5. `random` is the engine's `randomRound2`.
6. `localSession2` writes its own envelope under `chuh.solo2` / `chuh.solo2.<slot>` (state/persistence has no `solo2` key base), same envelope shape and version.
   The bot sends `ready` with no delay in `sealed`; all other intents 500-900 ms apart (0 when `fast`).
7. `scripts/balance2.ts` takes `--only <tags>` and the `CHUH2_TUNING` / `CHUH2_WEIGHTS` environment overrides (`scripts/lib2/env2.ts`); `scripts/special-power2.ts` measures the per-special table.
   A variant match uses the same seed in both seat orders (game i: seed `seedBase + floor(i/2)`, subject in seat `i % 2`).
8. N10 counts games where the networks stage (after castle and networks) has a strict leader who does not end as the winner (a tie counts as not winning); N11 compares the sign of the lead before and after the loose-end stage.
9. The report has one extra table (`Magic face power`), used for N20 and the per-face neutrality check.

## V7 (Integration, e2e, final balance, delivery)

1. **Final constants live in `src/shared/constants2.ts`** (V4's `TUNED2` is now empty; `engine2/tuning.ts` keeps `TUNING2`, `applyTuning2` and `netPoints` and starts from the constants). Final values: `NET_SCALE` 0 0 2 5 9 14 19 24 29 34 39, `QUEST_FIRST` 7 (`QUEST_SECOND` 3), `QUEST_N` fiveStops 7 and longBoth 8, the three T weights (`railT`, `roadT`, free `T`) 3, `MAGIC2_WEIGHTS.via` 1; everything else is at the plan value of 4.2. Every number in `uk2.ts` (how-to cards, quest texts, rewards, specials count) is computed from these constants. The scale equals `4 * (n - 1)` at n = 7 only, which 5.5 allows (at most one n); `ruleset.test.ts` asserts exactly that.
2. **Quest pool is seven, not ten.** `threeTransfers`, `crossTown` and `tidy` were removed everywhere (the `QuestId` union in `shared/types2.ts`, `QUEST_IDS`/`QUEST_GROUP`, `engine2/quests.ts`, the bot's `ai2/fast.ts`, `engine2/serialize.ts`, `uk2.ts`, the quest icons, `QUEST_N.threeTransfers` and `QUEST_N.tidyPieces`), as V4 recommended (data: 99%, 97% and 14% of games). Seven remain, three are drawn per game (`express`, `nightBus`, `fiveStops`, `fourSides`, `heart`, `ring`, `longBoth`; the A/B groups of 2.8 now hold `express`/`nightBus` and `fiveStops`/`fourSides`). Tests that named a removed quest use another one; `shared/types2.ts` was edited by V7 for this (the plan froze it after V0; this is the integration pass the plan allows). `PLAN-V2.md` still says ten; this section is the authority.
3. **Existing tests edited by V7** (allowed for integration): `scoring.test.ts` keeps its plan scale as a local table (it runs under `usePlanDefaults2`), `tuning.test.ts` and `ruleset.test.ts` follow the final constants, `uk2.test.ts` counts seven quests, `quests.test.ts`/`game.test.ts`/`fixtures.engine.test.ts` no longer name the removed quests. `usePlanDefaults2()` in `testkit.ts` carries the plan numbers (quest numbers without the removed ones).
4. **Final balance (3000 strong-vs-strong games, `npm run sim2`, `docs/BALANCE-V2.md`)**: 21 of 27 targets pass. Misses, kept as measured and not chased: N13 and N15 (the two station specials `kingsX`, `kazan` are used in 93% of games and a bot without specials loses 87%; V4's request `v2-v4-specials-and-quests.md` explains that only a rule change moves this; no simple clearly-better tweak exists, so the six specials are unchanged), N20 (wand +5.26 against the +-5 band: the same size as the sampling error of 500 games, owl +3.2), N22 (`express` 20.7% and `nightBus` 22.3% just under 25%, `fiveStops` 91.1% just over 90%, `fourSides` 95.2%; the pool cannot shrink below seven and `QUEST_N.fiveStops` is at its +-2 limit), N23 (`heart` 79% same-round, structural: identical dice), N24 (mean scoring networks 1.06: bots merge everything into one network). Highlights: seat 0 wins 51.5%, mean total 60.7 (sd 10.2), decided by under 5 points 30%, ties 3.3%, networks / lines / castle / quests 39.7 / 33.1 / 12.8 / 14.4% of the positive points, strong beats greedy 95.3%, greedy beats random 100%, full castle in 35% of games, no die face skipped more than 0.9%.
5. **Reveal and play length** (hub game, two Pixel-7-sized browser contexts, strong-bot-free scripted human: 4 s of "thinking" per piece plus real taps): 20-22 s per round, 143 s for the seven rounds of pure mechanics; with the 15-25 s of real deliberation per piece that a couple takes, the same seven rounds come to 12-18 minutes, which is the 15-20 minute design target. The reveal from both ready to the end takes 39-47 s (nominal script length over 40 strong-bot games: 42.5 s median, 46.5 s max; plan 40-65 s).
6. **Profile statistics are not recorded for night games** (V6 note 10): the best total of the two rulesets would mix; the v1 profile keeps counting «Пасажири» only.
7. **`litWindows`** (V3 note 5): kept as the local graph walk in `ui2/board/litWindows.ts` (pinned to the fixture board by its test); the two `ghost2` engine-parity tests are no longer skipped (verified, 15 of 15 run).
8. **e2e**: `e2e/helpers2.ts` and seven `e2e/v2-*.spec.ts` files (solo, hidden, hub-game, link, reveal, reconnect, mixed-lobby, layout; the layout spec carries `@portrait @small`). The results screen at 360x640 scrolls vertically (the winner, both boards and the rematch button are on the first screen, the ledger and «На головну» below); the layout spec checks horizontal overflow everywhere and the viewport for the first-screen controls. The v1 specs are unchanged.
9. **`playwright.config.ts`** (a v1 file, one line): the e2e hub is now started on an emptied `.rooms-e2e`. The hub restores its rooms from that folder and refuses `create` at `WIRE_LIMITS.rooms` (20) open rooms, so two suite runs in a row (about 10 rooms per run with the night specs) ended with «Щось пішло не так» on the second run. Specs are unchanged.

## Класичні правила

The night mode was reworked so that its **mechanics** follow the original roll-and-write railway game one to one. Name, look, art, the night/HP atmosphere, place names and wording stay ours. «Пасажири» is untouched. Where this section disagrees with `PLAN-V2.md` or the sections above, this section wins.

**What changed**

- Board: 7x7 as before, a fixed layout of 12 exits for both players (3 per side at index 1, 3 and 5: top and bottom road, rail, road; left and right rail, road, rail; 6 road and 6 rail). Two place names were added in the existing style (`hagrid` «Хатина Геґріда», rail; `honey` «Медові руці», road). The random layout, `APART_PAIRS` and the layout rules of PLAN 2.1 are gone.
- Dice: three identical route dice (each face once: road straight, curve, T; rail straight, curve, T) and one special die (overpass `via`, straight station `stS`, curve station `stC`). The free die, the owl, the wand and the picker are gone. A die is exactly its face. `Dice2` is `{ routes, special }`.
- Specials: six new ones replace the old six (`roadFork`, `railFork`, `roadCross`, `railCross`, `stCorner`, `stThrough`; all ends are joined in the tile, the four with both nets are stations). Still at most 1 per round, 3 per game, each once, in any round.
- Placement: a piece needs at least one end joined to an exit or a drawn end of the same net. Mismatched ends are no longer rejected (`mismatch` is removed from `IntentError2`); they just do not join.
- Scoring, at the end only: networks by the table 0 0 4 8 12 16 20 24 28 32 36 40 45 (index = distinct exits) + longest road + longest rail + centre (1 per filled cell of rows 2-4, columns 2-4) - errors. Tie: fewer errors, else shared win.
- Longest line is now a longest **trail** (`engine2/longest.ts`): each segment (a joined pair of ends) once, passing a cell again along other segments counts again (a crossroads counts twice), stations do not break it, an overpass keeps its two lines apart. Expansion cap 200000 as before.
- Removed: quests, ribbons, the castle bonus and lit-window rule, `NET_SCALE`, `RIBBON*`, `QUEST_*`, `LOOSE2`, the tuning layer (`engine2/tuning.ts`; the rules have no tunables), the quest strip, quest sheets, quest and ribbon reveal steps. The reveal ledger is Мережі, Найдовше шосе, Найдовша залізниця, Центр, Помилки, Разом. The castle picture stays as the look of the centre; its windows glow where a central cell is filled.
- Bots (`ai2`): the evaluator values networks (with the potential of joining more exits), both longest trails, the centre and errors; the ribbon, castle and quest terms are gone. Variants: `netOnly`, `longOnly`, `centreOnly`, `tidyOnly`, `noSpecials`, `earlySpecials`. `docs/BALANCE-V2.md` is regenerated.
- Saves: a night save or room file carries `NIGHT_RULES_REV` (`shared/constants2.ts`, now 3); an older or missing one is dropped and a new game starts (`localSession2.ts`, `server/rooms.ts` / `store.ts`; `decodeGame2` also rejects the old shape). «Пасажири» saves are unaffected.

**Interpretations (the rulebook is silent or the owner remembered the FAQ)**

1. **Special-die faces.** The rulebook shows the three kinds but not their counts; the die has two faces of each (`SPECIAL_DIE_FACES` in `shared/constants2.ts`, marked as assumed).
2. **Mismatch placement.** Per the publisher's FAQ as the owner remembers it, a route may sit next to a route of the other type or next to an exit of the other type as long as one of its ends is legally joined. The unjoined ends cost an error at the end.
3. **Wrong-type exit is an error.** An end facing a board exit of the other net is an error; an end facing the plain edge where there is no exit is not; an end facing an empty cell, a blank side or an end of the other net is an error.
4. **Closed lines.** A longest line that returns to its start cell counts that cell once (a loop of 12 cells scores 12): the two ends of a line are part passages that join into one. An open line scores its segments plus one (a straight run of 3 cells scores 3).
5. **A station in the middle of a line** does not break the line of either net: the line passes between two ends of its own net in the same tile, and the station tile counts for both lines.
6. **Special-die kinds on the die are fixed**; the roll is per round and the same for both players (`rollRound2(seed, round)`), as before.

**Bots and balance under the classic rules** (3000 strong-vs-strong games, `docs/BALANCE-V2.md`): seat 0 wins 49.2%, mean total 51.3 (sd 5.3), decided by under 5 points 55%, exact ties 6.5%, strong beats greedy 95.5%, greedy beats random 100%. One target is missed and left as measured: the bot rarely draws the two crossroads specials (`roadCross`, `railCross` in 12% of player-games against 64-72% for the station specials), because its evaluation does not value a crossing line passing a cell twice ahead of time. This is a bot weakness, not a rule problem.

## Доповнення: річки й озера

Two optional expansions of «Нічний рейс», **Rivers** («Річки») and **Lakes** («Озера»), follow the base-game owner's blue-edition rulebook. As with the base mode the mechanics follow the original and the presentation (names, look, art) is ours. «Пасажири» is untouched. This section is the authority on the expansions; the section «Класичні правила» above still describes the base rules, which are unchanged when both expansions are off.

**What was added**

- Toggles: `Expansions { rivers, lakes }`, both off by default, chosen by whoever creates the game (the Title for a solo game, the Title or the Lobby for a room; `settings.expRivers` / `settings.expLakes`, shown only while «Нічний рейс» is selected). They are stored in the game state (`Game2State.expansions`), so both players see them, a rematch keeps them and a restored room or solo save keeps them. The hub carries them as `exp` on the `create` frame and on the open-room list, and a room file may carry `exp` (a file without it reads the game's own field, else both off). `decodeGame2` of a save without the field gives both off (`NIGHT_RULES_REV` stays 3: old saves still load).
- Length: with any expansion on a game lasts **6 rounds** (`roundsFor` / `roundsOf`, `ROUNDS_EXPANSION`), and the per-round tables of the bots shift so the last round is as late as the 7th of a base game.
- Dice: each expansion adds **2 dice** rolled with the four base dice and shared by both players: dice 4 and 5 are the river dice, 6 and 7 the lake dice (`Dice2.rivers`, `Dice2.lakes`). They come from their own random streams (`hash32(seed, 3|4, round)`), so the base dice of a seed are the same with or without an expansion. Drawing an expansion die is **optional** (any or all may be skipped; `done` does not wait for them and does not count them in `skipped`), each may still be drawn at most once, and the four base dice keep their must-draw rule. `Action2` die indexes are 0..7.
- Kinds: `riverS riverC bridgeRoad bridgeRail` and `lakeB lakeC lakeT pierBoth pierRail pierRoad`, plus `lakeF` (water on all four sides, made only by the auto-fill, on no die). Exits now carry a `Wire` (`rail | road | river | lake`); `Net` is still rail or road.
- Scoring: total = networks + longest road + longest rail + centre − errors + river + lake. `Final2.river` and `Final2.lake` exist only when the expansion is on. Ties are as before (fewer errors, then shared).
- UI: toggles on the Title and Lobby (`exp-rivers`, `exp-lakes`); the expansion dice sit in a second row of the tray in water blue with a dashed edge and the label «Доповнення · можна пропустити» (`die2-4..7`, `dice2-exp`); water tiles, rivers, bridges and piers in the night style; rows «Річка» and «Озеро» in the notebook, the reveal ledger (a river step and a lake step per seat after the centre and before the errors) and the results; two more how-to cards (8 in all); the sealed overlay says «Шість раундів позаду».
- Bots: the evaluator values the best river and the smallest lake (and the errors, and the networks that lakes join), the beam search plays the route dice as before, and the expansion dice are drawn last, only when a placement improves the evaluation by more than `expMin` (0.05); otherwise they are skipped. The bots' own board model (`ai2/fast.ts`) mirrors the water auto-fill (cross-checked against the engine in `fast.test.ts`).

**Rivers: what the rulebook gives and what we decided**

1. **Face counts of the river die are assumed.** The rulebook shows four faces (straight river, curved river, a straight river crossing a straight road, a straight river crossing a straight rail) but not how many faces carry each. `RIVER_DIE_FACES` (`shared/constants2.ts`, marked as assumed): straight x2, curve x2, road bridge x1, rail bridge x1. Both river dice are alike.
2. **A river needs no link; a bridge does.** A river piece may go on any empty cell. A bridge follows the connection rule of its route net and either part may provide the link: it needs one end joined, a river end to a river end, or its road (rail) end to an exit or a road (rail) end. A bridge alone in the middle of an empty board is refused (`no_link`). Interpretation of «the river part or the route part may provide the connection».
3. **River ends join only river ends.** Never a road, a rail, a station or an exit. The river and the route of a bridge do not join each other (they are two groups of the tile, as in the viaduct).
4. **Errors.** Every river end that is not joined to another river end counts as an error unless it faces the plain board edge. **A river end that faces an exit is an error** (it cannot join the exit) and does not count as reaching the edge. Interpretation. A route end facing a river end is an error as before (a mismatch). Rivers still count their ends in `routeErrors`.
5. **Scoring.** Each river tile has exactly two river ends, so a joined river system is a path or a loop (no branches). The best single system scores one point per cell plus 3 when **both ends are on the plain board edge**; a loop has no ends and no bonus; a path of one tile with both ends on the edge scores 1 + 3. Ties go to the lowest cell number. The bots also credit a path with one end on the edge a little while rounds remain (it may still reach the other one), never in the last round.

**Lakes: the faces, and what we decided**

6. **Faces of the lake die** (six faces, each once; checked against `r16-dice.png` and `r16-lakes-zoom2.png`): three shapes, `lakeB` (water on 1 side, a small bay), `lakeC` (water on 2 adjacent sides) and `lakeT` (water on 3 sides, a peninsula of land on the fourth); and three piers, `pierBoth` (a station on the shore with a rail stem and a road stem), `pierRail` (a rail stem only), `pierRoad` (a road stem only), each with water on **one** side. In the picture the water of the first pier seems to run round two sides of the station; we kept water on one side, as the task states. The stems of `pierBoth` are on two adjacent sides (rail north, road west at rot 0, water south), `pierRail` and `pierRoad` have their stem opposite the water. A pier is drawn as a station standing on the water.
7. **Water sides.** Lake cells join where their water sides face each other (a pier's water side included). A free water side (one that faces no water) is not an error. A road or rail end that faces water is an error as any mismatch, a river end that faces water too.
8. **Placement.** The three lake shapes need no joined end. A pier follows the rules of its stem's net and, as a bridge, may also be joined through its water: it needs its stem joined to an exit or a route end of its net, **or** its water side joined to water. Interpretation (the rulebook says lake tiles need not connect and that a pier's stem follows the normal rules of its net). Because the expansion dice are optional, no player can be stuck by a pier without a legal place.
9. **Auto-fill.** An empty cell with free water sides of lake cells on 3 of its sides is filled at once with a full water cell (`lakeF`), and the fill repeats while a new cell qualifies (a cascade). The board edge never counts as water, so a corner cell cannot be filled and an edge cell needs all three of its neighbours. The fill is not a die and costs nothing; the filled cell is occupied (nothing can be drawn there), counts in the centre score and in the lake. The fill is a pure function of the other pieces (`withAutoFill`): every `lakeF` is dropped and recomputed after each placement or undo, a cell keeps the round it was filled in, and an opponent's fills of the current round are hidden with the rest of that round. The engine, the bots' board model and the link director all use the same rule.
10. **Networks.** A pier is a node of the network graph that joins its stem(s) and the lake: every road and rail network attached to the same lake through piers is **one** network for the exit score (a pier with both stems also joins rail and road, as any station). Vehicles still run only on rail and road, so a link made through a lake has no run (it is shown as a plain «mixed» link), and the reveal wave of such a network lights up the lake cells too.
11. **Scoring.** One point per cell of your **smallest** lake; pier cells and filled cells count as lake cells (interpretation). A lone pier or shape is a lake of one cell. No lake scores 0, so the best play is one big lake or several that all grow.

**Other decisions**

12. The longest road and rail are unaffected: a pier is a dead end for its net (the lake does not carry a line on), and a bridge keeps the river and the route apart.
13. The ledger and the reveal show a river step and a lake step per seat, after the centre and before the errors (the sting stays last), only for the expansions that are on.
14. Bot balance with the expansions is in `docs/BALANCE-V2.md`, section «Доповнення: річки й озера» (`npm run sim2:exp`).
