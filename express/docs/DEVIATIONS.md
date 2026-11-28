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
