# Balance and sanity of «Кахлі»

The rules and numbers are the classic two-player ones and were **not tuned** (PLAN.md 2). This document checks three things instead: that the engine is right, that our own stove layout does not change the game, and what the two bots are worth.

- Tool: `scripts/balance.ts` (`npm run sim`). It plays bot-vs-bot games with the real engine (`applyIntent`) and the real views (`viewFor`): the bots see only what a player sees. Every sim game is also a rules test: an illegal bot move, a game that does not end, or a tile count other than 20 of each kind after any intent stops the run.
- Raw report of the shipped setup: [`balance-report.md`](balance-report.md).
- Mixed pairings play every deal four times (both seatings, both openers), so bot strength and seat cancel out of the opener number. Mirror pairings alternate the opener.
- Helpers: `--stove painted|free`, `--pairs ss,gg,sg,gr`, `--layout 1|2|3|4`, `--base <n>` (other deals), `--bot key=value` (other weights for the strong bot), `--duel key=value` (the strong bot with other weights against the shipped one), `npm run trace -- <seed> strong greedy [free]` (one game, pick by pick).

## The numbers that are fixed

| | |
|---|---|
| Tiles | 100: five kinds, 20 each |
| Trays | 5 for two players, 4 tiles each |
| Shelves | 1, 2, 3, 4, 5 places |
| Shards | 7 slots: −1, −1, −2, −2, −2, −3, −3 (all seven: −14); the score never goes below 0 |
| A tile's points | alone 1; otherwise its run in the row (if longer than 1) plus its run in the column (if longer than 1) |
| End | after the round in which a horizontal row of five is completed |
| Bonuses | +2 a full row, +7 a full column, +10 a kind with all five tiles set |
| Tie | more full rows; then a shared win |
| Stove | ours: each row shifted by two (PLAN.md 2.9) |

## Results

| # | Question | Result |
|---|---|---|
| S1 | Are tiles conserved? | Yes: 20 of each kind after every intent of every game in every run of this document (over 25 000 games), on both stoves; also in 120 random games in `engine.test.ts` |
| S2 | Does every game end? | Yes. Painted stove: always by a full row. Free stove: by a full row in all bot games (over 8 000); the safety ending (no row can be completed any more, PLAN.md 2.7) was needed 0 times with the shipped bots and once in 300 games of two random players |
| S3 | Opener's win share, painted stove | strong vs strong **49.3% ±3.1** (1000 games); greedy vs greedy **49.3% ±1.3** (6000); strong vs greedy, seats rotated, 50.0% (400). No first-move advantage to speak of |
| S4 | Opener's win share, free stove | strong vs strong 54.0% ±4.9 (400); greedy vs greedy **51.8% ±1.3** (6000); mixed 51.0% (400). A small edge at most |
| S5 | Strong beats greedy | painted **100%** (400 of 400), mean score 63.8 : 27.8; free **98.0% ±1.4**, 67.8 : 34.3 |
| S6 | Greedy beats random | 100% on both stoves (mean 60 : 1; a random player ends near zero because of the shards) |
| S7 | Rounds per game | painted: greedy 5.00 (always five); strong 5.05 (95% five, 5% six, a seventh in 1 of 400). Free: greedy 5.00; strong 5.09 (91.5% five, 8.3% six). Five rounds is the shortest possible game |
| S8 | Final scores, greedy vs greedy | painted: winner 61 (10th-90th percentile 46-76), loser 46 (32-59). Free: winner 65, loser 51 |
| S9 | Final scores, strong vs strong | painted: winner 36 (22-51), loser 26 (12-39). Free: winner 44, loser 33. See "Why the strong bots score so low" |
| S10 | Close games | median margin 13 (greedy) and 9 (strong); within 5 points: 23% and 31%. Shared wins 1-2%; decided by the row tie-break 1-3% |
| S11 | Picks per game | 50-54, so 25-27 each; at 25 s a pick about 22 minutes, plus the tiling playback |
| S12 | The bag runs out | almost never in five rounds (100 tiles, 20 dealt a round): 0.00-0.09 refills a game. Random players, who play longer, refill it regularly; the refill path is covered by tests |
| S13 | Free stove specifics | 23-29 column choices a game for both players together (the single-option ones are set automatically); a full shelf found no legal column 0.04-0.06 times a game |
| S14 | Cost of the strong bot | 8000 evaluations a pick: 11-15 ms on the dev machine on average, slowest pick seen 232 ms. The answer does not depend on the machine |

What a game looks like, per player (painted stove):

| | greedy vs greedy | strong vs strong |
|---|---|---|
| points from tiles | 59 | 48 |
| lost to shards | −13 | −22 |
| end bonus | +7.4 (1.84 rows, 0.40 columns, 0.09 kinds) | +4.9 (1.25 rows, 0.31 columns, 0.02 kinds) |
| tiles on the stove | 16.6 | 14.7 |
| tiles broken | 7.1 | 12.4 |
| picks sent straight to the shards | 10% | 14% |

## The questions

**Is there a first-move advantage?** Not a measurable one on the painted stove: 49.3% for the opener with both bots, with ±1.3 for the greedy pair. The opener has the first choice of a full table, but the rooster then tends to go to the other player, and the right to open passes with it. On the free stove the greedy pair shows 51.8% ±1.3: a slight edge, well inside what two different people will never notice. The game needs no compensation and has none.

**How much does the smarter bot beat the greedy one?** Completely: 400 of 400 on the painted stove, 98% on the free one, by 30-36 points. The greedy bot looks only at its own board, so the strong one leaves it the tiles it cannot place: the greedy bot ends on 28 points here, against 46-61 when it plays itself. The strength comes from looking ahead rather than from the weights: even with a budget of 300 evaluations the strong bot wins 92%, with 1500 it wins 99%. Against itself, more budget keeps paying: 3000 beats 1000 in 66% of games, 8000 beats 3000 in 74%. `BOT_PARAMS.nodes` is the dial if the owner wants a gentler «Явдоха».

**Why the strong bots score so low against each other.** Two players who both count the end of the round fight over who will be left with the tiles nobody can place. Each breaks 12 tiles a game and loses 22 points to shards; the winner ends on 36. This is what two-player drafting looks like when both sides deny everything, and it is the right play for winning, not a bug: the same bot scores 64 against the greedy one. People play somewhere between the two pairs; expect 45-70 for the winner in a friendly game.

**Does the free stove change the game?** A little, as intended: scores are 4-8 points higher (the player chooses the cell with the most neighbours), the games are slightly longer for the strong pair (8% reach a sixth round), and each player makes about 13 column choices a game. A shelf that finds no column is rare (once in about 20 games) and comes from the player's own earlier choices.

**How long is a game?** Five rounds, about 26 picks each. At 25 seconds a pick that is 22 minutes; the tiling playback adds at most a minute over the game if nobody skips. First games will be slower per pick.

## Layout

The painted stove is our own arrangement (each row shifted by two cells, `layoutOf(2)`), not the one-step diagonal (`layoutOf(1)`). Scoring never looks at kinds, only at neighbours, so the two should play alike. Checked with the same deals and the same bots (`--layout 1`):

| Painted stove | ours (step 2) | one-step shift (step 1) |
|---|---|---|
| strong vs strong, opener wins (1000 games each) | 49.3% ±3.1 | 53.1% ±3.1 |
| strong vs strong, winner / loser mean score | 36.4 / 26.1 | 36.4 / 25.9 |
| strong vs strong, rounds | 5.05 | 5.05 |
| strong vs strong, per player: tiles / shards / bonus | 48.3 / −21.9 / +4.9 | 48.1 / −21.8 / +4.9 |
| greedy vs greedy, opener wins (6000 games each) | 49.3% ±1.3 | 48.4% ±1.3 |
| greedy vs greedy, winner / loser mean score | 60.8 / 45.6 | 59.4 / 44.1 |
| greedy vs greedy, rounds | 5.00 | 5.00 |
| strong beats greedy (400 games each) | 100% | 98.5% |

No difference in rounds, in the opener's share or in the strong bots' scores. The greedy pair scores about 1.4 points more per player on our layout, the same for both seats; it changes nothing about who wins. The layout does not hurt play.

Its properties are locked by tests in `engine.test.ts`: every kind once per row, per column and per long diagonal; not the one-step shift in either direction; two tiles of a kind never touch, not even by a corner.

## The strong bot's weights

Chosen by duels against the previous version (`--duel`), each on 240 games per stove, both stoves reported as painted / free win share of the changed bot:

| Change | Result | Kept |
|---|---|---|
| started shelves worth more (0.8 / 0.6 instead of 0.55 / 0.4) | 42% / 46% | no |
| started shelves worth less (0.35 / 0.2) | 48% / 46% | no |
| the rooster worth 0.3 instead of 1.2 | 46% / 53% | no |
| the rooster worth 2.2 | 35% / 47% | no |
| open cells next to tiles worth 0.15 instead of 0.06 | 59% / 51% | **yes** |
| end bonuses in sight weighted 1.6x | 50% / 46% | no |
| end bonuses in sight weighted 0.5x | 46% / 41% | no |
| opponent's board weighted 0.7 instead of 1 | 47% / 50% | no |
| search budget (see above) | 66-76% for the larger budget | 8000 |

The weights sit on a flat top: nothing but the search depth moves the result much. They were not tuned further.

## Rule readings where the classic rulebook is silent

Settled in the engine and tested; listed for the owner in PLAN.md 17.
- The first-move marker taken when all seven shard slots are full: the player opens the next round, the marker takes no slot and costs nothing.
- Nobody took the marker in a round (possible only when every tray held a single kind): the same player opens again.
- Free stove: a shelf with exactly one legal column is set without asking; a game in which no row of either stove can be completed any more ends after that round's scoring.
