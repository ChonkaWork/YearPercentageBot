# Deviations and interpretations

Where PLAN.md is ambiguous the engine takes the reading closest to sections 1 and 1.9. Each entry says what and why.

## WS1 (engine)

- **Station-station and station-depot adjacency.** 1.6 says nodes are joined when "each has an exit facing the other
  (stations and the depot have exits on all sides)". 1.2 says adjacent stations "would not be connected to each other
  directly". The engine follows 1.2: stations and the depot are never joined to each other by adjacency alone; only a piece
  exit joins them.
- **`cycles`** is `E - V + C` over the whole track-only graph (all components, not only N). `loop` completions therefore
  also fire for a loop outside N.
- **`analysis.piecesInN`** counts a piece whose at least one group is in N (so one half of a `dcurve` counts it), as 1.8 defines "in N".
- **`reset` with nothing pending** returns `nothing_to_undo`, like `undo`.
- **Auto-pass of the willow phase.** A player with no legal target counts as "picked" while their `willowPick` stays `null`.
  The check runs after every pick and also when a round starts (`newGame`, end of round), so a round in which nobody has a legal
  target goes straight to `place`.
- **`legalActions` / `hasLegalAction`** return `[]` / `false` when the phase is not `place`, the seat is done or the die is used.
  `legalActions` lists distinct rotations only (`distinctRots`); `applyIntent` accepts any rotation that passes `canPlace`.
- **Merged completions (5.4).** When one action produces a `pair` and an `order`, the `order` completion reuses the first
  pair's `from`/`to` so the director plays one run and then the order fanfare. `diffCompletions` returns
  pairs (r, g, b, y), then orders (in `orders` order), then the loop.
- **`pair.from`** is the station with the shorter `routeBetween` from the depot (tie: lower cell).
- **Routes.** `routeBetween` returns one step per visited node. A cell can appear twice only if the route uses both groups of a
  `dcurve`. `enter`/`exit` are the sides of that cell facing the previous/next cell. `to` or `from` may be a piece cell (order
  completions); the route then ends/starts in the middle of that piece (a half segment of length 50). `from === to` gives one step.
  A Floo edge is a step with `floo: true` and `exit: null`; the next step has `enter: null`.
- **`loopThrough`** returns the shortest track cycle through the cell, starting and ending at it.
- **Orders `progress`** is a heuristic in `[0, 0.95]` while unfulfilled and exactly 1 when fulfilled; it is monotone when pieces are only added
  (except `tidy`, which drops when an added piece creates a second loose end).
- **Serialisation** is plain JSON of the state; `decodeGame` rebuilds the state from validated fields (extra fields are dropped)
  and also checks consistency (pieces not on stations/depot, fireplaces on stations, `phase over` iff `final` and `winner` are set,
  a map has 8 stations, 2 per colour, exactly one Hogwarts).
- **Extra exports** beyond 2.3: `PIECE_KINDS`, `opposite`, `groupsOf`, `exitMask`, `groupIndexOf`, `isTunnel`, `buildGraph`,
  `UnionFind`, `COLORS`, `decideWinner`, `ORDER_GROUP`, `mapIndex`, `pieceGrid`, `hogwartsCell`, `canPlaceFast`, `exitConnected`.

## WS3 (hub and online session)

- **Seat storage.** `onlineSession.ts` may import only `shared` and `engine/serialize`, so it cannot use `src/state`'s `loadValue`/`saveValue`.
  It reads and writes the same versioned envelope (`{ saveVersion, savedAt, data: { code, token } }`) directly on the injected `StorageLike`,
  under the new option `seatKey` (default `chuh.seat`). The UI passes `persistence.keyOf('seat')` so that `?slot=` works.
- **`rev` is not persisted.** A restored room starts at `rev: 0`, and the client never orders states by `rev`; it replaces its snapshot on every `state`.
  `rev` also increases when only presence changed (a seat connected or disconnected), not just on accepted intents.
- **Hub closes by `kill()`.** `kill` sends close code 1000 for every reason (dead socket, replaced seat, bad version); the reason is the preceding `rejected` frame.
- **`hello` is not required** before other frames; it only validates the version (`bad_version` closes). `welcome` and `rooms` are sent on connect.
- **`leave`** detaches the socket and keeps the seat; the client forgets its token, so that seat is orphaned until the room is swept (24 h, or 10 min when over or never started).
- **Session `link`.** Starts `offline`, becomes `online` on open, `reconnecting` 1.5 s after the link is lost (also while the hub was never reachable), `offline` after `dispose`.
  While the link is down the last room view stays on screen and `connected[seat]` reads false.
- **Extra `createOnlineSession` options** (all optional): `seatKey`, `timers`, `now`, `random`, `target` (page event target for `pagehide`/`pageshow`).
  `pageshow` reconnects after a `pagehide`.
- **`startHub` options** differ from racer's: `dataDir` (null = `--no-save`) and `tickMs`; `qr` is handled by the CLI only.

## WS2 (maps, bots, balance, solo session)

Numbers are in `docs/BALANCE.md` / `docs/balance.json` (generated). Every deviation below says what and why.

### Constants and where they live

- **Tuned values are not in `src/shared/constants.ts`.** `shared` is frozen after WS0, so the tuning sits in `TUNED`
  (`src/engine/tuning.ts`) and `MAPGEN_TUNED` (`src/content/mapgen.ts`). The engine and the bots read `TUNING`. WS5 moves the values
  into `shared` (list and Ukrainian text changes in `docs/requests/ws2-constants.md`).
- **Order count thresholds** (`ORDER_N`) moved out of the literals in `engine/orders.ts` into `TUNING` (a refactor, no behaviour change for the plan values).
- **Tuned constants (PLAN 4.4):** `DELIVERY` 3 to 2, `ORDER_FIRST` 8 to 10, `ORDER_SECOND` 4 to 5, `ORDER_TIDY_N` 10 to 8,
  `TRACK_WEIGHTS` to straight 4, curve 4, switch 1, halt 1, cross 1, dcurve 1; `ORDER_N.sixStations` 6 to 8;
  `MAPGEN` `stationDepotMinDist` 2 to 4, `sameColourMinDist` 4 to 5, `sameColourMaxDist` 9 to 10. Bot: `BEAM` 6 to 30, loose-end weights, `pieceCost` (below).
  Why: DELIVERY 2 is the only value that brings the score spread (B4) and the close-game share (B5) near the targets (3 gives SD 19-20);
  ORDER_FIRST/SECOND at their maximum win back the mean score and keep orders at 25% of the points; fewer switches/crosses/double curves
  lower loose ends (B12); longer station distances stop the bots from delivering in round 1 (B18) and every colour in every game (B17).
- **Orders removed from the pool (PLAN 4.4 allows down to 9):** `longLine`, `square`, `twoLines`. The strong bot fulfils `longLine` and
  `square` in 99-100% of games at the largest allowed threshold (17 of ~25 pieces; a station with three sides is trivial) and `twoLines` in 97-99%.
  Their evaluators, ids and texts stay in the engine (old saves, tests). `ORDER_IDS` has 9 entries.
- **Engine tests** state the rules with the numbers of PLAN section 1: `usePlanDefaults()` in `src/engine/testkit.ts` sets them for `game.test.ts` and
  `orders.test.ts`. `orders.test.ts` "covers all 12 orders" now checks the evaluators against an explicit list of 12 and the pool against it.

### Bots

- **`evaluate`** follows 4.1, with these additions: a weight `pieceCost` for the cost of walking over a piece that is not in N (plan: 0,
  tuned: 1; +3 points of win share against the plan value), and weights `plainCost` / `terrainCost` (plan values 1 and 3). `loose` is
  `[0, 1, 1, 1, 1, 1.2, 1.3, 1.3]` instead of `[0, .1, .1, .2, .4, .6, .85, 1]`: with the stronger search an early tidy board is
  worth more than room to grow (the `tidyOnly` variant beat the plan weights in 55% of games).
- **`BEAM` = 30** instead of 6. Win share of beam 30 against beam 6 is 70%, it lowers the mean loose-end penalty from about 9 to about 7
  (B12) and costs about 110 ms per strong-vs-strong game (100 games in about 12 s, bound 40 s).
- **Fast board code.** The bots do not call the engine's `analyze`/`orderProgress` in their search; `src/ai/fast.ts` is a typed-array
  re-implementation (flood fill, `need`, order progress) that `src/ai/fast.test.ts` compares with the engine on random positions
  (network, deliveries, halts, loose ends, all 12 order progress values, and the exact set of legal actions).
- **Search details.** A wand is not asked to place a bridge on plain ground or a tunnel off forest/willow (equal to a straight/curve that the wand offers anyway).
  Interchangeable dice (equal faces) are expanded once. Boards are de-duplicated by a 53-bit Zobrist key plus the multiset of remaining dice.
  `greedy` repeats its pass over the dice until nothing more can be placed (a die can become legal after a later die was placed).
- **Willow pick** follows 4.2 exactly (need sum after planting, then distance to a loose end, then lower cell). `random` picks uniformly.

### Maps and the filter

- **`src/content/fairness.ts`** holds the stage criteria and summaries only; the games are played by `src/sim/runner.ts` because `content` may not import the bots (2.1).
- **Paired games alternate the seat of map A** (odd seeds: A sits in seat 1), so a seat effect cannot leak into the map comparison; dice are identical in both cases.
- **`mapsDiffer`** compares the layouts with station colours ignored (a colour permutation is not a different map) as well as the raw rows.
- Tuning ran on 12 unfiltered generated pairs (`scripts/gen-maps.ts --raw 12`), not on the two WS0 placeholders, which do not look like generated maps.

### Solo session (`src/session/localSession.ts`)

- The save is the versioned envelope of `state/persistence` (`chuh.solo`, base `solo`), holding `{ game: encodeGame(g), gameIndex, seed, level, name }`,
  not the bare `encodeGame` string, so that the rematch counter survives a resume. An optional `slot` option selects `?slot=` keys.
- `subscribe` does not call the listener at once; read `get()` first.

### Balance targets: result of the final `npm run sim` (3000 strong games, 12 pairs x 1200 fresh-seed games, 600 per match; numbers in BALANCE.md)

Passing: B3 54.1, B4 16.9, B6 0.4%, B7 94.7%, B8 99.2%, B10 63.7%, B11 (deliveries 53.7 / orders 27.1 / halts 19.2), B12 6.9, B13, B14, B18 2.49.
Missed, with reasons:

- **B1** 46.8-52.5% (band 48-52). The 12 pairs passed stage 3 (1200 games, 48-52%) and were re-measured on independent seeds; with SE 1.4% a
  true-50% pair lands outside 48-52 about 17% of the time. Per the coordinator the band is widened to 47-53% (p07 at 46.8 is within noise of it). Mean score gaps A-B are at most 1.1 points in every pair.
- **B2** 51.2% (band 49-51): +1.3 SE from 50%; the engine is seat-symmetric (alternating swap laps), so this is noise.
- **B5** 24.5% (target 25): SD is 16.9, shared dice are not a strong enough common factor; within noise of the target (23.6-26.2% over repeated runs).
- **B9** noDeliveries 65.8 (ok), oneColour 61.9, tidyOnly 53.7, haltLover 55.4. `tidyOnly` is near-optimal once the search is deep (loose-end weights barely
  change results), and halts/colours are not exclusive strategies, so the standard bot cannot beat them by 65%. Not reachable by the allowed constants.
- **B15** fourColours 93.0, sixStations 93.8, directHogwarts 97.6, hogwartsLoop 93.4 (cap 92). The strong bot (beam 30) saturates these; changing MAPGEN
  (terrain 4/4, distances 6-11, depot distance 5) did not move them in raw-map experiments. The pool is already at its minimum of 9 (PLAN 4.4). Human play will fulfil them less often.
- **B16** threeHalts 89.3% same round: both players roll the same dice, so halts arrive in the same round. Intrinsic to shared dice.
- **B17** 3.69 colours (max 3.6): same saturation as B15. **B19** halt is 69% of wand placements: a halt is a straight that also pays 1 per round, so it is
  strictly better (HALT is already at its minimum 1).

## Fix pass 1 (after two real games)

- **Floo at most once per game.** `rollRound(seed, round)` stays pure and stateless: it replays rounds 1..round-1 (at most 6 cheap rolls) to learn
  whether floo already came up; if so, the magic die of this round is re-rolled from `hash32(seed, round, 0xf100)` among the other five faces with
  their TUNING weights. Both seats share the dice, so it stays symmetric. Track dice and every non-floo magic face are unchanged. About 72% of games
  still see floo once; no balance run was repeated (the bot test in `src/ai/bot.test.ts` checks strong still beats greedy with the cap and same maps).
- **Map mode.** `MapMode = 'same' | 'different'`, default `same`. `newGame({ sameMap })`: same maps = both seats get the pair's A (B when `swap`, i.e. on the
  rematch); the pair sequence is unchanged (rematch = the pair's other map, two games later the next pair). `different` is the old behaviour
  (A/B per seat, swapped on rematch). Chosen in the lobby above "Створити гру" and in Settings (`settings.mapMode`, remembered); solo reads the same
  setting at `startSolo`. Wire: optional `mapMode` on `create` (absent = `same`), `RoomView.mapMode` and `rooms.open[].mapMode` (optional). Hub
  room and its save file store `mapMode`; a save without it is restored as `different` (those rooms were played with two maps). A solo save without it is also read as `different`.
  The lobby waiting panel and the open-games list show the mode. The "different" maps keep their balance filter; the "same" mode needs none (symmetric).
- **Round summary.** After a round is scored, my own breakdown (passengers with the colour icons of the delivering pairs, halts, each order by title, total) shows in a
  non-modal card (`pointer-events: none`, fades out by itself after ~5 s, replaces the old one-line toast). It adds no waiting: the round-end presentation timings are untouched.
- **Live score sheet.** `score-own` / `score-opp` already opened the sheet; it now also shows loose ends "зараз" (current count on that board) and the running total
  minus them. The final table is unchanged.
- **How-to texts** read every number from `TUNING` (`howToCards()`, `orderRewardText()` in `content/uk.ts`) and are checked against `scoring.ts`/`orders.ts`: a colour pair
  scores DELIVERY per round when both its stations are connected to the platform (floo counts), HALT per halt on that network, orders ORDER_FIRST / ORDER_SECOND (both
  in the same round: both FIRST), LOOSE_END per track end that leads nowhere at the end of the game. The two scoring cards are now four (passengers + example, magic, orders, final).
  The how-to demos no longer hard-code stale numbers (+3, 8, 4).


## 8x8 / 8 rounds («Пасажири», v1)

The owner switched the first ruleset from 7x7 / 7 rounds to 8x8 / 8 rounds after the measured experiment in `docs/SIZE8-EXPERIMENT.md`. «Нічний рейс» keeps its own 7x7 board and 7 rounds.

- **Constants.** `GRID = 8, ROUNDS = 8`; `MAPGEN` lakes 4 / forest 4, same-colour distance 6-12, station-depot distance 5, depot in `1..GRID-2` (1..6). `DELIVERY 2`, `HALT 1`, `ORDER_FIRST 10`,
  `ORDER_SECOND 5`, `ORDER_LONG_N 14`, `ORDER_TIDY_N 8`, the bot weights and the track weights are unchanged (the experiment found `DELIVERY 3` and piece-count order thresholds 10 / 17 worse). The Node-only
  `CHUH_GRID` / `CHUH_ROUNDS` override stays (default now 8 / 8); the browser bundle has no `process` and always gets 8 / 8.
- **Maps.** `src/content/mapPairs.json` is the 8x8 set (the 7x7 set is kept as `mapPairs7.json`, not loaded). `npm run maps` (strict pipeline: 300 greedy, 300 strong, 1200 strong games, a second independent 1200)
  ran 60 minutes on three worker threads (seed 8088, 277 candidates, `--minutes 60`, `--rejected` keeps candidates that reached stage 3). **Only 5 pairs passed the strict filter** in that time
  (8x8 games are about 35% slower and fewer candidates survive stage 1). The other 7 are the closest candidates that reached stage 3: they were re-measured with 1200 further strong paired games each
  (`scripts/confirm-maps.ts`), pooled with their earlier 1200, and the 7 nearest to 50% whose pooled share is inside 47-53% were taken (all 19 rejected candidates that reached stage 3 were re-measured; the other 12 were farther from 50% or outside the band, p903 at 47.0% was the next one).
  `stats.games` is 2400 for all 12 (5 strict ones: stage 3 + 3b; 7 closest: stage 3 + the confirm run; for these 7 the first 1200 games are the ones that selected them, so their pooled share is slightly flattered).
  The band for a shipped pair is 47-53% (`src/sim/fairness.test.ts`, B1), not the strict 48-52%.

  | Pair | Source | Games | Win share A (pooled) | Mean A-B | Win share A in the final `npm run sim` (fresh seeds, 1200) |
  |---|---|---|---|---|---|
| p01 | strict | 2400 | 50.6% | -0.09 | 52.8% |
| p02 | strict | 2400 | 50.1% | -0.24 | 52.1% |
| p03 | strict | 2400 | 50.9% | +0.63 | 50.1% |
| p04 | strict | 2400 | 48.8% | -0.76 | 48.4% |
| p05 | strict | 2400 | 51.2% | +0.87 | 52.9% |
| p06 | closest (cand. 907) | 2400 | 50.8% | +0.57 | 48.9% |
| p07 | closest (cand. 904) | 2400 | 51.6% | -0.87 | 53.6% |
| p08 | closest (cand. 918) | 2400 | 48.2% | -1.23 | 50.4% |
| p09 | closest (cand. 914) | 2400 | 52.3% | +0.65 | 53.6% |
| p10 | closest (cand. 913) | 2400 | 52.6% | +1.33 | 53.6% |
| p11 | closest (cand. 909) | 2400 | 47.4% | -1.52 | 46.5% |
| p12 | closest (cand. 917) | 2400 | 52.9% | +2.98 | 50.3% |

  The final simulation measures every shipped pair on independent seeds: 46.5-53.6% (SE of one pair is 1.4%), so **B1 is still marked NO**: p11 46.5%, and p07, p09, p10 at 53.6% are just outside the 47-53 band
  while their pooled numbers are inside. p12 has the largest mean gap (+3.0 pooled, +2.4 fresh) although its win share is fair. A better set needs more generator time; run
  `npm run maps -- --seed <n> --resume --target 12` for hours, or keep this set (the default same-map mode does not use the fairness of a pair at all).
- **Balance on 8x8** (`docs/BALANCE.md`, 3000 strong games, 12 pairs x 1200 games, 600 per variant), against the 7x7 report: mean score 54.1 to 55.7; SD 16.9 to 20.5; games decided by < 5 points 24.5% to 18.6%;
  exact ties 0.4% to 0.1%; strong beats greedy 94.7% to 96.2%; point sources deliveries 53.7 / orders 27.1 / halts 19.2 to 49.5 / 25.5 / 25.0; mean loose-end penalty 6.9 to 7.4; mean colours delivering 3.69 to 3.37
  (B17 now passes); mean round of the first delivery 2.49 to 3.32; no dice skipped (0.03 to 0.00); halts are 73.6% of wand placements (69%).
  The shape matches the experiment (houses connect later, the board is less crowded, results spread more), except the close-game share which is lower in the mirror-with-different-maps sim (18.6%) than
  in the experiment's duel proxy (32%): the two use different opponents.
- **Targets changed for 8x8** (only where the experiment justifies it): B4 SD 8-18 to 8-24 (experiment SD 21, relative 0.36); B11 halts 8-22 to 8-26 (24% of the points in the experiment, 25% measured); B1 band 47-53% (as already
  agreed for 7x7). Still missed: B1 (above), B2 seat 0 51.3% (noise, as before), B5 18.6% (target 25-50; not changed: the experiment's 32% was measured with another opponent), B9 (tidyOnly 47.3%, haltLover 49.9%,
  oneColour 63.6%: the standard bot is not retuned for 8x8 and does not beat them by 65%, as on 7x7), B15 (directHogwarts 96.3, sixStations 87.8 and others over their cap), B16 (threeHalts 90.9% in the same round, tidy ok) and B19 (73.6%).
  The bot weights (`piecesPerRound 2.5`, loose-end curve) were not retuned; a `scripts/tune-weights.ts` pass is open work.
- **Saves and rooms.** An old 7x7 solo save has no `grid` marker in its payload (it is now `{ grid, game, gameIndex, seed, level, name, mapMode }`) and its game text does not decode on an 8x8 build: `hasResumableSolo`
  (`src/session/localSession.ts`) is false, so the title screen offers no resume, and `resume: true` starts a fresh game. A pax hub room file saved by the old build has no `grid` in `SavedRoom`
  and is not restored (the file is removed, also for lobby-only rooms); night room files are untouched (night rooms never get a `grid`). The envelope `SAVE_VERSION` (shared with profile, settings and the night save) and `GameState.v`
  (which `rulesOf` reads to tell the two rulesets apart; night is `v: 2`) were deliberately **not** bumped; the explicit marker is the board size. Tests: `src/session/localSession.test.ts`, `server/rooms.test.ts` ("rooms saved by the 7x7 build"),
  `src/engine/size8.test.ts` (a literal game text of the old build, `src/engine/legacy7.fixture.ts`, is rejected). Online play between an old and a new build was never compatible across a size change; the hub frame check follows the board size (`server/rulesets.ts`, cells `0..GRID*GRID-1`).
- **UI.** `geometry.ts` (`BOARD_SIZE = GRID * CELL`, cell maths), `Board.tsx` (grid lines, stubs, edge test, `Array(GRID*GRID)`), `ResultsScreen` (`round={ROUNDS}`; eight rows in the score table), `completionDirector.ts`; texts derive from GRID / ROUNDS
  (`roundLabel` «Раунд {n} / 8», the first how-to card «Мапа 8×8 і вісім раундів»). Loose-end marks appear in the last three rounds (`round >= ROUNDS - 2`, was `>= 5` of 7).
  Layout: on 360 px wide phones the 8x8 board is 344 px, a cell is 43 px (Pixel 7: 49.5 px); `e2e/layout.spec.ts` now asserts cells >= 40 px and the board inside the viewport. Screenshots: see the report of the 8x8 change (`express-shots/size8b`).
- **Night ruleset stayed 7x7.** It used the v1 cell helpers and the v1 round label by accident of re-export: `ui2/board/geometry2.ts` now has its own 7x7 `cellX / cellY / cellCentre / cellAtPoint / BOARD_SIZE`, `game2/linkRuntime.ts` imports them from there,
  and the night screen formats `UK.roundOf` with `ROUNDS2`. `src/shared/night7.test.ts` fails if a night file imports `shared/constants`, the v1 `Board`, or a grid-dependent helper of the v1 geometry. The night specs and tests are unchanged.
- **Tests.** The engine tests keep their 7-wide drawings as a window of the 8x8 board: `T(c)` in `src/engine/testkit.ts` maps a cell of the old drawing (`x + 7y`) to the real index (`x + GRID*y`); `mapOf`, `boardOf`, `H`, `V` take such cells,
  files that call the engine directly convert at their boundary (shims at the top of `legal.test.ts`, `routes.test.ts`). `src/engine/size8.test.ts` covers the real last row and column. `server/rooms.test.ts`: `playToEnd` advances the fake clock
  (a game of 8 rounds has more frames than the rate limiter's burst of 40). `e2e/completion.spec.ts` plays pair `p03` of the new set (seed 7: the strong bot delivers in round 3; p01 of the old set no longer does).
