# Balance of «Два вогнища»

Bots played the real engine through the real views (`scripts/balance.ts`, `npm run sim`), so they saw only what a player sees. Every game was also a rules test: an illegal move, a game that does not end or a lost card stops the run, and none did. **No person has played the game yet.** Everything about time is an estimate.

- `greedy` is «Бере, Що Ближче», `strong` is «Бачить Наперед», `random` makes any legal move.
- The raw report of the shipped rules, 4000 games per pairing: [`balance-report.md`](balance-report.md).
- `±` is the 95% margin. In the mirror pairings the first mover alternates; in the mixed ones every deal is played four times (both seats, both first movers), so strength and seat cancel out.

## The targets

| Target | Result | Games |
|---|---|---|
| First mover wins 47-53% | strong mirror **49.4% ±0.8**; greedy mirror **51.6% ±0.6** | 14 000; 24 000 |
| Strong beats greedy in at least 75% | **98.0% ±0.4**, mean score 47.5 : 29.4 | 4000 |
| The leader at half-time wins at most about 70% | strong mirror **64.9% ±1.6**; greedy mirror **65.8% ±1.5** | 4000 each |
| 20-30 minutes a game | strong mirror 37.5 turns, about **21 min**; strong against greedy 46.3 turns, about **25 min**; greedy mirror 54.9 turns, about **28 min** | 4000 each |
| No craft dominates or is useless | the player who mostly held one craft wins **47-54%**, whichever craft it is, in both mirrors | 4000 each |

- **First mover:** the figures pool three sets of deals. Strong: 50.4% (4000), 49.1% (5000), 48.8% (5000). Greedy: 53.1% (4000), 51.4% (10 000), 51.2% (10 000). The report file holds the first set of each, and the greedy one there is the highest of the three.
- **Minutes** are turns x 30 s plus 6 s for every extra look. Both numbers are guesses.
- **Half-time leader** between unequal players is higher, as it should be: 81.3% ±1.2 when strong plays greedy (4000 games).

By craft, win share of the player whose most-held craft it was (relative to how many of it exist):

| | r1 boat | r2 weavers | r3 cooks | r4 storytellers | r5 fire keepers |
|---|---|---|---|---|---|
| strong mirror | 47.1% | 53.8% | 46.9% | 52.3% | 51.8% |
| greedy mirror | 47.8% | 52.3% | 49.1% | 52.4% | 51.7% |
| share of all calls, strong mirror | 24.3% | 20.1% | 20.7% | 16.2% | 18.6% |
| share of all points, strong mirror | 24.1% | 20.8% | 20.6% | 15.4% | 19.1% |

The same row for a mixed pairing (32% to 80% when strong plays greedy) says which crafts each **bot** tends to collect, not what the crafts are worth. Do not read it as balance.

## What a game looks like (4000 games each)

| | strong mirror | greedy mirror |
|---|---|---|
| Score, winner : loser | 30.6 : 24.5 | 50.7 : 42.2 |
| Median margin; within 5 points | 5; 52.4% | 7; 39.3% |
| Lead changes a game | 2.83 | 4.56 |
| Decided by people at the fire; by moving second | 4.0%; 1.0% | 2.1%; 2.5% |
| Jobs done in a game (middle 96% of games) | 10.6 (6-14) | 17.9 (10-20) |
| A doable job is left for later | 37.5% of the turns that could do one | never |
| Turns with an extra look | 61.4% | 10.3% |
| People per call | 1.82 | 2.07 |
| Honey cakes used, of 4 | 3.76 | 0.78 |
| The job pile runs out | 0.1% of games | 81.7% of games |
| Turns with fewer than three open jobs; with none | 0.0%; 0.0% | 10.6%; 1.4% |

A forced pass came up twice in the 16 000 games of the report. Every single job gets done in at least 54% of the times it lies open, in every pairing.

The titles on the result screen (`TITLE_BANDS`: 15, 25, 35, 45 points) are set from these scores.

## Which choices matter

The strong bot against itself with one thing changed, 2000 games each. 50% would mean that it does not matter.

| Changed | Wins |
|---|---|
| Never takes the extra look | 23.9% ±1.9 |
| Always takes the extra look | 45.3% ±2.2 |
| Does not think about the opponent's answer | 36.1% ±2.1 |
| Does not value the opponent's fire at all | 34.9% ±2.1 |
| Values people three times more (hoards) | 20.1% ±1.8 |
| Values people three times less | 43.5% ±2.2 |

So the extra look is a real choice, watching the neighbour pays, and hoarding people loses.

## Why four cards at the start

`rowStart` was the only number open to tuning. First mover's win share, 5000 games per cell on the same deals:

| `rowStart` | strong mirror | greedy mirror |
|---|---|---|
| 2 | 47.0% ±1.4 | 51.6% ±1.4 |
| 3 | 47.9% ±1.4 | 52.1% ±1.4 |
| **4** | **49.4% ±0.8** (14 000 games) | **51.6% ±0.6** (24 000 games) |
| 5 | 48.5% ±1.4 | 51.6% ±1.4 |

The differences are small and partly noise. Four is the fairest for careful players and fills exactly one row of the screen.

## Soft spots

- **The strong bot is much stronger than the greedy one** (98%). For a first game the greedy bot is the right opponent, and the Title lists it first. There is no in-between level, and switching parts of the strong bot off does not make one: without the reply search it still beats greedy in 94.1% ±1.0, without the extra look in 95.8% ±0.9 (2000 games each). A middle bot would have to be written.
- **Two greedy players run out of jobs:** the pile is empty at the end of 81.7% of their games. It happens late: 10.6% of turns have an empty slot, 1.4% have no open job at all. Between strong players it does not come up.
- **The first plan's bots were different programs**, so its numbers cannot be compared one to one. Its results on the same targets were close (first mover 51.3% and 51.5%, half-time leader 67.9% and 68.6%, 40.6 and 54.3 turns).

## Run it again

```
npm run sim -- --games 4000 --out docs/balance-report.md
npm run sim -- --games 5000 --pairs ss --base 1000003          # other deals
npm run sim -- --games 5000 --pairs ss --rules rowStart=3      # other rules
npm run sim -- --games 2000 --duel look=false                  # the strong bot with other weights against the shipped one
npm run sim -- --games 2000 --pairs sg --bot reply=false       # the strong bot with other weights in any pairing
```
