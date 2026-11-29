# «Відьмині мочарі» — balance

Numbers behind the rules in `PLAN.md` section 2. Everything here comes from `scripts/balance.ts`, which plays the real rules (`src/engine/land.ts`) with the real bots (`src/ai/bots.ts`).

Reproduce: `npm run sim` (2000 games per match, about 2 minutes) or `tsx scripts/balance.ts --games 4000 --tiles --json docs/balance.json` (the run reported here; seed 20261129). The full report of that run is `docs/balance.json`.

## 1. What was decided

| Decision | Value | Why |
|---|---|---|
| Land size | 6x6 | 5x5 with 6 rounds is only 24 picks (an estimated 10 minutes), drowns a tile per player per game and rewards skill less (section 4). 7x7 needs 48 picks and cells too small for a phone. |
| Rounds, picks | 8 rounds, 2 picks each per round | 16 tiles per player = 32 cells + hut = 33 of 36, so three cells of slack |
| Deck | 40 tiles, 32 dealt, 8 unseen | no game has the same tile mix; rare terrain cannot be counted on |
| Row | 4 tiles, sorted by value; the next row is visible | the open next row is this game's own twist |
| Round 1 order | first, other, other, first | see section 3 |
| Head start | 1 point for the seat with the first pick | brings the first-pick win share to 49-52% |
| Bonuses | cosy +5, frugal +5, on by default | about a tenth of a score together; a toggle in setup switches both off |
| Tie-breaks | largest region, then wisps, then a draw | a draw happens in 0.2% of games |

## 2. The tile set (`mochari-1`)

80 cells, 33 wisps.

| Terrain | Cells | Cells with a wisp | Wisps | Share of all points (crone mirror) | Best terrain of a land |
|---|---|---|---|---|---|
| bog «Трясовина» | 20 | 4 | 4 | 17.7% | 19.1% |
| wood «Грибний ліс» | 18 | 4 | 4 | 16.1% | 15.2% |
| moor «Вересовище» | 15 | 4 | 5 | 17.5% | 18.2% |
| lake «Туманне озеро» | 13 | 4 | 5 | 16.1% | 15.5% |
| grave «Цвинтар» | 8 | 6 | 7 | 16.3% | 15.8% |
| garden «Відьмин город» | 6 | 5 | 8 | 16.3% | 16.2% |

No terrain dominates: each brings 16-18% of all points, and each is the top-scoring terrain of a land in 15-19% of lands. With the greedy bot the spread is 14.7-18.5%.

The six groups, by value:

| Values | Tiles | What |
|---|---|---|
| 1-3 | 3 | a common terrain + grave or garden, no wisp |
| 4-9 | 6 | two different common terrains, no wisp |
| 10-14 | 5 | doubles (bog, wood x2, moor, lake), no wisp |
| 15-20 | 6 | a common terrain + grave or garden with 1 wisp |
| 21-34 | 14 | 1 wisp on a common terrain; 34 is the only double with a wisp |
| 35-40 | 6 | a cell with 2 wisps; 40 is grave 1 + garden 2 |

Values follow measured strength, not rarity of the terrain. The first draft had the wispless grave/garden tiles at 19-27 and they were the last tile taken in most rows, while one-wisp commons at 13-18 went first; the values were re-ordered so that the points a tile adds at once grow with its value from 4 upwards (1-3 are the deliberate exception, see below):

| Values | Points the tile adds at once (mean) | Taken as pick no. (1 = first of the round) |
|---|---|---|
| 1-3 | 1.7-2.0 | 2.8-2.9 |
| 4-9 | 1.2-1.5 | 3.2-3.4 |
| 10-14 | 1.6-2.3 | 3.3-3.5 |
| 15-20 | 3.7-3.9 | 2.2-2.4 |
| 21-33 | 3.9-4.7 | 2.1-2.5 |
| 34-40 | 5.6-7.5 | 1.2-1.9 |

The second column also shows the pick-order price at work: tiles 15-33 differ by a point of immediate gain but are taken equally early, because the stronger ones cost a later pick next round. Tiles 1-3 add a little more than 4-9 (a cell next to a future graveyard or garden) and are taken before 4-14: they also buy the first pick.

## 3. First pick

Seats and the first pick are rotated over the games, so a kind of bot is never tied to a seat. A draw counts as half a win.

| Round 1 order | crone vs crone | toad vs toad | crone vs toad |
|---|---|---|---|
| first, other, first, other (3000 games) | 55.5% | 53.8% | 54.0% |
| first, other, other, first, no head start (4000) | 45.7% | 49.1% | 47.6% |
| **first, other, other, first, head start 1 (4000)** | **48.8%** | **51.7%** | **50.3%** |
| same, head start 2 | 51.5% | 54.1% | 52.8% |

The share is the win rate of the seat with the first pick. With alternating picks the first seat always chooses and the second takes leftovers. With the snake order the second seat gets both middle picks and the first seat's last pick is forced; one point pays for that at every skill level tested. The standard error of each cell is about 0.8 points.

The bots do not know about the head start; it was read off the same games.

## 4. Skill

4000 games per pairing, land 6x6, 8 rounds, bonuses on, head start on.

| Pairing | Wins | Mean score | Mean margin |
|---|---|---|---|
| crone vs toad | 73.7% : 26.3% | 71.3 : 62.4 | 13.0 |
| toad vs random | 99.6% : 0.4% | 69.3 : 32.1 | 37.3 |
| crone vs random | 99.9% : 0.1% | 73.4 : 31.7 | 41.7 |

Three clear steps: placing at random, taking the most points now, and looking one step ahead. The crone's edge over the toad comes from potential (growing next to wisps, no dead holes), from the pick order and from taking what the toad needs. In crone-vs-toad games where one player had the first pick of a round more often than the other, that player won 58% of the time.

Variants, for comparison:

| Variant | crone beats toad | Drowned per land | Mean score | First pick (crone mirror) |
|---|---|---|---|---|
| **6x6, 8 rounds (chosen)** | 73.7% | 0.30 | 66.5 | 48.8% |
| 6x6, 8 rounds, bonuses off (1500 games) | 72.9% | 0.26 | 59.3 | 50.0% |
| 5x5, 6 rounds (1500 games, no head start) | 68.7% | 1.08 | 36.0 | 47.4% |

## 5. Scores

Crone mirror, 8000 lands.

| Measure | Value |
|---|---|
| Score mean ± sd | 66.5 ± 10.6 |
| 10th / 50th / 90th percentile | 53 / 66 / 80 |
| Min / max | 33 / 110 |
| Margin: mean / median / 90th percentile | 9.9 / 8 / 20 |
| Games decided by 5 points or fewer | 34% |
| Games decided by more than 25 | 3.8% |
| Share of the best region in a land's region points | 45% |
| Cells filled per land (of 32 possible) | 31.4 |
| Tiles drowned per land | 0.30 |
| «Ощадна господиня» earned | 72% of lands |
| «Затишна хатка» earned | 81% (crone), 51% (toad) |
| Decided by: score / largest region / wisps / draw | 97.0% / 2.5% / 0.4% / 0.2% |

Greedy mirror: score 66.9 ± 12.0, margin median 10, 28% of games within 5 points, 8.8% over 25.

A typical land has one region worth almost half of its points and several smaller ones, which is what the staged reveal is built on: small regions first, the biggest last.

## 6. Bots

`toad` and `crone` are in `src/ai/bots.ts`. The crone's weights (`CRONE`) were set by hand and checked with the crone-vs-toad match; they were not searched. Her evaluation of a land:

- region points;
- `+0.45` per wisp of a region per open neighbouring cell, up to 3 cells;
- `+0.3` per cell of a wispless region, times the share of wisp cells of that terrain, if it can still grow;
- `-1.2` per empty cell that no tile can ever fill;
- `+0.5 x bonus / 8` per filled cell around the hut;
- a drowned tile: `-1.5`, and minus the frugal bonus if it is the first one.

For a pick she adds `0.5 x` her k-th best gain in the visible next row for slot k, and `0.6 x` what the tile would give the other player above their next best tile, if they still pick this round.

## 7. Limits of these numbers

- Bots are not people. Two people of different skill will see a wider gap than toad vs crone suggests, and the first-pick share between people was not measured.
- «Затишна хатка» is close to a given for a careful player (81%). It is kept because it teaches a beginner to build around the hut and it separates the two bots; if it feels automatic at the table, raise the bar rather than the points.
- The sim's turn loop is its own 30 lines; the engine WS1 writes must give the same results. `src/ai/bots.test.ts` and the `npm run sim` check in WS1's definition of done cover that.
