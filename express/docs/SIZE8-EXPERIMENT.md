# 8x8 / 8 rounds experiment («Пасажири»)

Question: should the ruleset move from a 7x7 board with 7 rounds to 8x8 with 8 rounds? Complaint from real games: connecting all four houses to
Platform 9¾ felt almost automatic and the board felt cramped. This started as a measurement only (browser build still on 7 / 7).

**Outcome: shipped.** The owner decided for 8x8 / 8 rounds after this experiment; `GRID`/`ROUNDS` now default to 8 / 8 (the Node-only `CHUH_GRID` / `CHUH_ROUNDS` override stays), the maps are the fairness-filtered 8x8 set in `src/content/mapPairs.json`, and the numbers measured on the shipped build are in the «8x8 / 8 rounds» section of `DEVIATIONS.md` and in `BALANCE.md`. The text below is the experiment as it was run (written in the present tense of that time).

## Method

- **Override, Node only.** `src/shared/constants.ts` reads `CHUH_GRID` / `CHUH_ROUNDS` from `globalThis.process?.env` (integers 5..12, default 7 / 7).
  `src/sim/runner.ts` plays same-map games when `CHUH_SAMEMAP=1` (both seats get the pair's A, or B on every second lap, as the shipped default does).
- **Hard-coded sizes fixed so they follow GRID / ROUNDS:** `engine/orders.ts` (manhattan, cell loop, the "12" distance cap of directHogwarts, now `2*(GRID-1)`),
  `engine/path.ts`, `engine/serialize.ts` (row regex), `ai/bot.ts` (willow distance), `ai/fast.ts` (the same "12" cap), `ai/eval.ts` (the per-round
  loose-end weight table has 8 entries: indexed by `min(round, length-1)`, otherwise round 8 gives NaN), `content/mapgen.ts` (depot allowed in `1..GRID-2`, was `1..5`).
  The typed arrays in `ai/fast.ts` were already sized by `CELLS`. The UI keeps its 7s (`ui/board/geometry.ts`, `Board.tsx`, `ResultsScreen.tsx`,
  `completionDirector.ts`, `uk.ts`); nothing here renders an 8x8 board. All 437 tests still pass at the default.
- **8x8 maps** (`src/content/mapPairs8.json`, 12 pairs = 24 maps: `CHUH_GRID=8 CHUH_ROUNDS=8 CHUH_MAPGEN=... tsx scripts/gen-maps.ts --raw 12 --seed 8008 --out src/content/mapPairs8.json`).
  Generator parameters scaled by area / edge length (lakes and forest are 12.5% of the cells like before 6/49):

  | Parameter | 7x7 | 8x8 chosen |
  |---|---|---|
  | lakeCells / forestCells | 3 / 3 | 4 / 4 |
  | sameColourMinDist / MaxDist | 5 / 10 | 6 / 12 |
  | stationDepotMinDist | 4 | 5 |
  | depot cells | 1..5 | 1..6 |

  The pairs are raw (no fairness filter): with the same map for both players none is needed. Both the A and B map of every pair are used (games alternate A, B on every
  second lap), the same way for the shipped 7x7 maps (variants A and C use all 24 shipped maps).
- **Games** (`scripts/size8.ts`, one variant per process, 4 worker threads): 3000 strong-vs-strong mirror games, 3000 strong-vs-greedy games and
  3000 "duel" games per variant (the same seeds in every variant). Strong = shipped bot (BEAM 30, default weights).
  - **Why a duel.** With the same map, same dice and the same deterministic bot, both seats play identical games and every game ties (mirror games: 100% within 5 points). For "decided by < 5"
    and ties the standard bot therefore plays a second strong bot with another style (`future 0.4, halt 1.1, order 0.3, mobility 0.1, piecesPerRound 1.8`; standard wins ~50-51% in every variant). Those two numbers are a proxy for two different human players.
    All other player metrics come from the mirror games (both seats counted).
  - "Houses" = the four colours (a house is connected when both its stations are connected to the platform = the colour delivers that round). "Free cells" for board fill = cells that are not the depot or a station (GRID² - 9).
  - Strong bot weights were tuned for 7x7 and were not retuned for 8x8, so B is slightly pessimistic for the larger board.
- **Variants:** A = 7x7 / 7 rounds, shipped maps. B = 8x8 / 8 rounds, new maps, current constants. C = 7x7 / 8 rounds, shipped maps (isolates the extra round).
  B2 = B with `DELIVERY 3`. B3 = B with `ORDER_TIDY_N 10, ORDER_LONG_N 17` (the piece-count orders scaled with the extra pieces). Raw JSON: `docs/size8-results/*.json`.
- Table from `npx tsx scripts/size8-table.ts docs/size8-results/{A,B,C,B2,B3}.json`.

## Maps used (8x8)

`.` plain, `~` lake, `^` forest, `D` depot (Platform 9¾), `r g b y` stations (two per colour), capital letter = the Hogwarts station (farthest from the depot).

```
p01a       p01b       p02a       p02b    
B..~...g   g.......   ...y....   g.^^....
.r.~..y.   .....^^^   .b......   ...^^...
..~~....   ...D...^   g~~~....   b....D..
........   .......r   .~....D.   ........
....D...   b.....g.   ........   .r..~~~~
........   .~......   r.......   .......y
.y....^g   y~~~.b..   .^^g....   .Y.g....
r.b.^^^.   ..r....Y   Y.^^b..r   ..b....r

p03a       p03b       p04a       p04b    
y....B..   ........   .~~g.b..   R..~~~.r
.g....y.   ..y.....   .~r....Y   ...~g.b.
.......r   ......D.   .~......   y......y
..~.....   b....~..   ......^.   ........
..~~g..b   ..g.~~..   ....D.^.   .g......
..~.....   y....~..   .....^^.   .....D.^
.D.^^^..   ..^..r.g   r......g   b.....^^
....^.r.   R.^^^.b.   .b....y.   .......^

p05a       p05b       p06a       p06b    
.......y   ...~..g.   R.y....r   y......r
...D....   ..~~.r..   ........   ........
........   ...~^^.y   ..~~....   ....D...
b~.....g   ..D..^^.   ^b.~....   .....~~~
.~~^^...   ........   ^^.~.D..   g.^....~
g.~.^y.b   .....g.r   .^......   .y^^...b
....^...   ........   g.y.....   B..^.g..
.r.....R   b...y.B.   ...b...g   ......r.

p07a       p07b       p08a       p08b    
.r...B..   ........   .....g..   .......G
g..~..r.   ....D...   G......y   .~~~..r.
...~~y..   y.......   ..r.b...   g~..b...
...~....   .g.....g   ...~...r   .....y..
..D.....   b..~~~.^   y..~~^^.   ........
^^......   ...~.b.^   ....~.^^   ..D.^^.b
.^^..b..   .R.y..^^   .....D..   ....^...
g...y...   ......r.   b.......   ....^r.y

p09a       p09b       p10a       p10b    
...b..Y.   g.r.....   ..y.....   ...r.g..
........   ......D.   r.....D.   .B....y.
...~..g.   ........   .....~..   .......r
.D.~....   ........   b....~~.   g.y....~
...~~^r.   .b.~~...   ......~.   ......~~
....^^^b   ..y.~~.g   G...^r..   ...^.D.~
.....y..   ...^^^^.   ..y^^..b   ..^^....
r...g...   .R...b.y   ....^.g.   .b.^....

p11a       p11b       p12a       p12b    
~~~.....   ^......y   ^^...y.g   ...^.y..
..~.....   ^^^.....   .^^.r...   ..^^..r.
Y.^.r...   ....D...   ........   G..^....
.b^^^g.b   b.......   G.b~~~..   ...b.~.g
r.....y.   .......r   .r..~...   r...~~..
........   .r~...y.   ......D.   ....~...
...D....   .~~~.b.g   ..y.....   y....D..
.......g   G.......   b.......   .b......
```

## Results

| Metric | A | B | C | B2 | B3 |
|---|---|---|---|---|---|
| Board / rounds | 7x7 / 7 | 8x8 / 8 | 7x7 / 8 | 8x8 / 8 | 8x8 / 8 |
| Mean final score (strong mirror) | 55.6 | 57.6 | 66.3 | 72.4 | 57.4 |
| SD of final score (strong mirror) | 17.7 | 21.0 | 19.2 | 26.4 | 20.9 |
| SD / mean | 0.32 | 0.36 | 0.29 | 0.36 | 0.37 |
| Decided by < 5 points (strong vs strong-alt) | 40.5% | 32.1% | 39.5% | 25.4% | 32.2% |
| Exact ties (strong vs strong-alt) | 13.1% | 8.8% | 13.1% | 7.3% | 9.0% |
| Mean winning margin (strong vs strong-alt) | 9.3 | 11.7 | 10.1 | 15.7 | 11.7 |
| Strong beats greedy | 96.8% | 96.5% | 96.7% | 96.4% | 96.4% |
| All four houses: mean round (when reached) | 4.84 | 5.78 | 5.02 | 5.74 | 5.77 |
| All four houses by round 4 | 32.7% | 11.8% | 33.1% | 12.4% | 11.8% |
| All four houses by round 6 | 67.0% | 44.9% | 67.6% | 44.6% | 45.2% |
| All four houses never | 25.2% | 35.1% | 20.1% | 35.8% | 34.9% |
| Houses connected at the end (mean) | 3.61 | 3.36 | 3.69 | 3.36 | 3.37 |
| Points: deliveries / halts / orders | 51.3% / 19.1% / 29.7% | 47.5% / 24.3% / 28.1% | 52.8% / 20.6% / 26.6% | 58.2% / 19.6% / 22.2% | 47.9% / 24.4% / 27.7% |
| Mean points: deliveries / halts / orders | 32.1 / 11.9 / 18.6 | 30.9 / 15.8 / 18.3 | 39.5 / 15.4 / 19.9 | 46.5 / 15.7 / 17.7 | 31.0 / 15.8 / 17.9 |
| Mean loose ends | 6.94 | 7.40 | 8.58 | 7.52 | 7.40 |
| Board fill at the end (pieces / free cells) | 64.9% (26.0 pieces) | 54.1% (29.8 pieces) | 72.9% (29.2 pieces) | 54.1% (29.8 pieces) | 54.1% (29.8 pieces) |
| Dice skipped per player per game | 0.04 | 0.00 | 0.61 | 0.00 | 0.00 |
| Worst skip rate of a face | dcurve 0.6% | dcurve 0.1% | dcurve 4.6% | cross 0.0% | dcurve 0.1% |
| Bot time per turn, ms (parallel load) | 6.7 | 9.9 | 6.5 | 15.4 | 10.1 |

Order fulfilment (share of games in which the order was in play and a player fulfilled it; mirror games):

| Order | A | B | C | B2 | B3 |
|---|---|---|---|---|---|
| fourColours | 74.7% | 63.5% | 79.9% | 63.0% | 64.2% |
| sixStations | 78.7% | 71.4% | 82.2% | 68.5% | 71.4% |
| directHogwarts | 92.6% | 83.3% | 93.2% | 82.5% | 83.6% |
| hogwartsLoop | 71.2% | 78.0% | 71.4% | 74.6% | 78.0% |
| twoBridges | 34.6% | 33.6% | 44.5% | 32.0% | 34.0% |
| twoTunnels | 38.2% | 40.6% | 48.9% | 39.1% | 40.5% |
| junctions | 69.2% | 75.2% | 70.9% | 74.9% | 74.9% |
| threeHalts | 59.9% | 68.7% | 67.5% | 68.0% | 68.6% |
| tidy | 48.0% | 41.8% | 47.4% | 36.9% | 30.5% |

Round in which all four houses are first connected (share of players):

| Round | A | B | C | B2 | B3 |
|---|---|---|---|---|---|
| 1 | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% |
| 2 | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% |
| 3 | 8.2% | 0.8% | 8.1% | 1.0% | 0.8% |
| 4 | 24.5% | 11.0% | 24.9% | 11.4% | 11.0% |
| 5 | 20.8% | 17.8% | 20.5% | 17.8% | 18.1% |
| 6 | 13.5% | 15.3% | 14.0% | 14.4% | 15.2% |
| 7 | 7.8% | 12.0% | 7.8% | 11.9% | 12.1% |
| 8 | - | 7.9% | 4.5% | 7.6% | 7.8% |
| never | 25.2% | 35.1% | 20.1% | 35.8% | 34.9% |


Bot time per turn measured alone (1 worker, no parallel load, 60 mirror games each, one `botRound` call = one player's whole round with 4 dice, desktop CPU):
A 6.9 ms, B 9.3 ms, C 5.9 ms. Under 4 busy workers: 6.7 / 9.9 / 6.5 ms. Mean only; worst case turns were not measured.
Assuming a phone 3-6x slower than this machine (not measured), that is about 30-60 ms per solo turn at 8x8; the beam search is far below any perceptible delay.

## Phone layout (no UI change; from `src/styles/base.css` and `ui/board/geometry.ts`)

`.game` sizes the board as `--side = min(100vw - 16px, 100dvh - 56 (top) - 40 (orders) - 132 (tray) - 8 (gaps) - safe areas)`, square, so on phones
the width decides. Cell = side / grid:

| Viewport (portrait) | side | 7x7 cell | 8x8 cell |
|---|---|---|---|
| 360 wide (any height >= 600) | 344 px | 49.1 px | 43.0 px |
| 360 x 560 (short, tray 120) | 324 px | 46.3 px | 40.5 px |
| 412 wide | 396 px | 56.6 px | 49.5 px |

Taps stay above 40 px everywhere, but the margin shrinks (43 px vs 49 px on a 360 px phone; the 360x560 case is 40.5 px, right at the limit).
Pieces are drawn at 100 units per cell, so rails and station icons scale by 12.5%; the thin ink details (rail 15 / 9 units) become about 5.3 / 3.2 px at 43 px cells.
Landscape and the opponent-board overlay (`.opp-full`, `min(100vw-16, 100dvh-130)`) scale the same way.

## Interpretation

- **The owner's complaint is addressed by the board, not by the round.** C (extra round only) leaves "all four houses by round 4" unchanged (33.1% vs 32.7%) and makes the board
  more cramped: fill 73% vs 65%, 0.61 dice skipped per player per game (A 0.04), dcurve skip rate 4.6%, loose ends 8.6. B: all four houses by round 4 drops from 33% to 12%,
  by round 6 from 67% to 45%; mean round of completion 4.8 to 5.8; houses connected at the end 3.61 to 3.36 (the bot now leaves a house out in 35% of games, A 25%);
  fill falls to 54% and skips vanish (0.003 per player), so no cramped feeling.
- **Skill expression is unchanged:** strong beats greedy 96.5% (A 96.8%). The strong-vs-alt-strong margin grows (9.3 to 11.7 points) while games decided by < 5 points go from 40.5% to 32.1%
  (the 25-50% target of BALANCE.md still holds) and ties from 13% to 9%: results are a bit more decisive.
- **Score scale:** mean 55.6 to 57.6 (target 50-85, fine). SD 17.7 to 21.0 (above the 8-18 target of BALANCE.md; relative to the mean 0.32 to 0.36). Point sources: deliveries 51% to 47.5% (target 45-70, still in), halts
  19% to 24% (target 8-22, slightly above: more room for halts and wand halts), orders 30% to 28%.
- **Order rates:** fourColours 75% to 64%, sixStations 79% to 71%, directHogwarts 93% to 83% (harder, healthy); hogwartsLoop, junctions, threeHalts are 7-9 points easier; tidy falls from 48% to 42%. All stay inside the 25-92% corridor except directHogwarts which was already 93%.
- **B2 (`DELIVERY 3`)** lifts deliveries to 58% of points and shrinks halts to 19.6%, but inflates the score scale (mean 72, SD 26.4), hurts close games (25%) and tidy is rarer;
  it solves a problem (halt share +2 points) that does not matter. **B3 (tidy 10 / long 17)** changes nothing except making tidy rarer (30%): not worth it.
  Both rejected; the current constants work on 8x8.
- Cost: bot time per turn +35% (6.9 to 9.3 ms), irrelevant for phones.

## Recommendation

**Yes, switch to 8x8 / 8 rounds, keep every other constant as shipped.** Exact constants:

```ts
export const GRID = 8, ROUNDS = 8;
export const MAPGEN = { lakeCells: 4, forestCells: 4, sameColourMinDist: 6, sameColourMaxDist: 12, stationDepotMinDist: 5 } as const;
// DELIVERY 2, HALT 1, ORDER_FIRST 10, ORDER_SECOND 5, LOOSE_END 1, ORDER_LONG_N 14, ORDER_TIDY_N 8: unchanged
// Bot weights.loose has 8 entries [0,1,1,1,1,1.2,1.3,1.3]; round 8 reuses the last one (done in eval.ts)
```

Do not take the extra round without the bigger board (C): it adds the cramping the owner already dislikes.
The known costs are the halt share (24%) and the wider score spread (SD 21), both mild; if halts bother, lower the wand-halt appeal rather than touch DELIVERY.

## What a real switch involves

1. **Constants and generator:** `GRID`/`ROUNDS`/`MAPGEN` in `shared/constants.ts` become 8/8/...; remove the env override or keep it (harmless in the browser). The engine, bots, serializer and mapgen
   are already parameterised by the edits made here.
2. **Maps:** replace `src/content/mapPairs.json` with an 8x8 set. The set in `mapPairs8.json` has no `stats`; it is fine for same-map mode. For the "different maps" mode the three-stage
   fairness filter (`npm run maps`, ~minutes per accepted pair with 3000-game 8x8 stages, slower than 7x7) must be rerun with `CHUH_GRID=8` and 12 accepted pairs.
   Update `types.ts` comments ("7 strings of 7 chars"), `maps.test.ts`, `mapgen.test.ts` (depot range, constants).
3. **UI (not touched here):** `ui/board/geometry.ts` (`BOARD_SIZE 700`, `% 7`, `/ 7`, `* 7`), `ui/board/Board.tsx` (viewBox 700, `Array(49)`, `% 7`), `ResultsScreen.tsx`
   (`round={7}`), `game/completionDirector.ts` (`% 7`), `game/trainRuntime.ts` and `ui/train/*` (pixel constants), mini board and how-to demos (`HowToDemos.tsx`, `OrdersStrip.tsx`), `e2e/helpers.ts` (`* 7`).
   Several should read `GRID` or derive `BOARD_SIZE = GRID * CELL`. Terrain art (lake/forest blobs) is generic, but 4-cell blobs must be eyeballed.
4. **Texts:** `uk.ts` `roundLabel` "Раунд {n} / 7" and the how-to "Мапа 7×7 і сім раундів", plus any ordinal in how-to demos; derive them from `GRID`/`ROUNDS`.
5. **Tests:** `engine/testkit.ts` hard-codes a 49-cell map (`cells[49]`, station cells 0..48) and many engine, AI, session and server tests use those cells and 7 rounds; they need an
   8x8 fixture and updated cell indices (this is the bulk of the work). `serialize` accepts only the active GRID, so tests that embed 7x7 saves must change too.
6. **Saves and rooms:** persisted 7x7 games (solo save, hub room save files, wire `GameState`) will be rejected by `serialize`; bump the save version or drop old saves, and make
   hub and clients agree (same build). Online play between old and new builds is incompatible.
7. **Balance docs:** rerun `npm run sim` at 8x8 and regenerate `docs/BALANCE.md` / `balance.json`; targets B3/B4/B11 (score scale, SD, halt share) need new ranges.
8. **Risks:** (a) 43 px cells on 360 px phones are tolerable but tighter (40.5 px on short screens): consider a zoom or letting the board use the full width without the 8 px gutters;
   (b) the strong bot is not retuned (piecesPerRound 2.5, loose-end curve), so solo mode may be a little weaker on 8x8; a quick `scripts/tune-weights.ts` pass would help;
   (c) games last one round longer (about +12% time); (d) the willow and Floo choices have more cells to consider, no performance issue seen.
