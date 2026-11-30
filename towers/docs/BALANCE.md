# «Лиса гора» — balance

All numbers come from `npm run sim` (`scripts/balance.ts`): bot against bot with the real engine. Unless a line says otherwise the strong bot searches **3 plies to the end** (no node budget), so that a charm with many options is not searched less deeply than one with few. The shipped strong bot searches 5 plies; sections 1 and 6 check it separately.

In every pairing the seats and the first move alternate, so each side is first in half of its games. `±` is the 95% interval.

Reproduce:
```
npm run sim -- --only base --games 1000
npm run sim -- --only powers --games 600
npm run sim -- --only matrix --games 400          (200 games per pair; slow, see --part and --have in the script)
npm run sim -- --only pieces --games 1000
npm run sim -- --only base,timing --depth 5 --nodes 300000 --games 200
npm run sim -- --only powers --charms tsap --set tsapDiagonal=true     (any rule detail of core.ts RULE_PARAMS)
```

## 1. The base game: first-player advantage and length

| Bots | Games | First player wins | Turns: mean | p10 | median | p90 | max |
|---|---|---|---|---|---|---|---|
| greedy vs greedy | 1000 | 52.9% ±3.1 | 30.9 | 15 | 29 | 49 | 79 |
| strong vs strong, 3 plies | 1000 | 51.8% ±3.1 | 32.0 | 19 | 30 | 48 | 75 |
| strong vs strong, 4 plies | 400 | 51.5% ±4.9 | 39.3 | 25 | 39 | 55 | 78 |
| strong vs strong, 5 plies, 300k positions (as shipped) | 200 | 50.0% ±6.9 | 34.7 | 21 | 34 | 50 | 62 |

- **The first move is worth about two points**, inside the noise at every level. No compensation is needed; a rematch simply lets the loser start.
- The setup order was tried three ways with 1000 games each (strong, 3 plies): alternating `first, second, first, second` 51.8%, `first, first, second, second` 51.5%, `first, second, second, first` 53.9%. They do not differ, so the plain alternating order stays.
- A "turn" here is one player's step and build. **A game is 30-40 turns for both players together** (median 29-39 depending on the level), 80 at the very most. At 15-30 seconds per human turn that is the 10-20 minutes we want. Stronger players play longer games because they close more towers.
- Games end by a climb in 97-99.7% of cases; the rest end with a player who cannot move. The greedy bot gets stuck more often (2.7%) than the strong one (0.3%).

## 2. Strong against greedy

| Pairing | Games | Stronger side wins |
|---|---|---|
| strong (3 plies) vs greedy | 1000 | 99.4% ±0.5 |
| strong (5 plies, as shipped) vs greedy | 200 | 100% |
| strong (4 plies) vs strong (3 plies) | 60 | 87% |
| strong (5 plies, 300k positions: as shipped) vs strong (3 plies) | 60 | 90% |

The two levels are far apart on purpose: «Кума Химка» sees only the position after her own turn (and an immediate climb of the opponent), plays with a lot of randomness and is a fair first opponent; «Баба Явдоха» is hard to beat. If the owner finds the gap too wide, a middle level is one line in `BOT` (`depth: 3`).

## 3. Each charm against a player without a charm

The owner's bar: no charm should win more than about 58% against the base game at the same bot level.

**Shipped rules, 600 games per row:**

| Charm | strong vs strong | as first | as second | greedy vs greedy |
|---|---|---|---|---|
| Мітла `mitla` | 58.7% ±3.9 | 63.3% | 54.0% | 54.8% ±4.0 |
| Чорний кіт `kit` | 54.8% ±4.0 | 55.7% | 54.0% | 51.7% ±4.0 |
| Жаба `zhaba` | 57.8% ±4.0 | 61.3% | 54.3% | 52.8% ±4.0 |
| Цап `tsap` | 56.2% ±4.0 | 61.0% | 51.3% | 51.7% ±4.0 |
| Павук `pavuk` | 58.0% ±3.9 | 62.3% | 53.7% | 53.2% ±4.0 |
| Ворон `voron` | 52.2% ±4.0 | 57.7% | 46.7% | 51.8% ±4.0 |
| Чортеня `chort` | 56.0% ±4.0 | 59.3% | 52.7% | 55.5% ±4.0 |
| Кріт `krit` | 56.8% ±4.0 | 62.7% | 51.0% | 46.2% ±4.0 |
| Квочка `kvochka` | 58.2% ±3.9 | 60.7% | 55.7% | 50.3% ±4.0 |
| Кочерга `kocherha` | 54.2% ±4.0 | 57.3% | 51.0% | 53.2% ±4.0 |

Every charm is between 52% and 59% with the strong bots and between 46% and 56% with the greedy ones. A charm is a small plus, never a decision. (The greedy bot does not know when a charm is worth spending, which is why the Mole even loses a little with it.)

### How we got there
The first drafts were the usual "always on" powers. Against a player without a charm they are not a game (300 games each, strong bots):

| First draft, unlimited use | Wins |
|---|---|
| jump over a neighbouring witch | 79% |
| build under yourself (up to the second floor) | 82% |
| butt a neighbouring enemy witch after the step | 98% |
| enemy witches next to the witch that moved last cannot climb | 98% |
| a pumpkin on any three-floor tower of the board | 96% |
| the other witch builds too | 89% |
| also win with both witches on second floors | 83% |
| climb two floors at once (not onto the third) | 78% |
| build across a cell | 84% |

Between equal players a single free tempo usually decides the game, and so does a single parry that should not have been possible. Three steps brought the charms down:

1. **Once per game.** Still too much for most (240 games): jump 62%, second step 62%, build under yourself 60%, build across a cell 66%, double climb 70%, butt 74%, far pumpkin 75%.
2. **A price.** The charms that move or hinder now replace the build of that turn (Cat, Goat, Spider, Mole); the others lost their strongest use (the Broom cannot land higher, the Toad works only from the ground, the Raven and the Poker cannot place a pumpkin, the Raven stops at the second floor).
3. **Replacing what could not be trimmed.** The double climb stayed at 68% even without a build and became the Brood hen (build without a step, 58%). "The other witch builds too" stayed above 61% even when limited to a first floor and became the Imp's inside-out turn (56%). The alternative win and the always-on restriction were dropped; the Spider became a one-turn web, and the Mole took the tenth place.

Steps on the way, 600 games each (strong vs strong): Goat instead of a build 61.2%, and only along rows and columns 56.2%; Spider's web after a build 62.0%, instead of a build 60.7%, and never on a third floor 58.0%; Raven without the pumpkin 61.5%, up to the second floor 52.2%; Cat with a build after the two steps 56.3% (but 61.5% with the greedy bots), instead of the build 54.8% (51.7%).

## 4. Charm against charm

Strong vs strong, 200 games per pair (each number ±7), how often the row beats the column, in percent. The mean is over 1800 games (±2.3).

| | mitla | kit | zhaba | tsap | pavuk | voron | chort | krit | kvochka | kocherha | mean |
|---|---|---|---|---|---|---|---|---|---|---|---|
| mitla | - | 56 | 49 | 43 | 45 | 54 | 48 | 46 | 48 | 48 | 48.2 |
| kit | 44 | - | 43 | 48 | 45 | 47 | 43 | 47 | 47 | 48 | 45.6 |
| zhaba | 52 | 57 | - | 42 | 55 | 52 | 47 | 55 | 48 | 49 | 50.5 |
| tsap | 57 | 52 | 58 | - | 50 | 60 | 47 | 44 | 47 | 50 | 51.6 |
| pavuk | 55 | 55 | 45 | 50 | - | 49 | 49 | 54 | 48 | 53 | 50.9 |
| voron | 47 | 53 | 49 | 41 | 51 | - | 43 | 46 | 44 | 44 | 46.3 |
| chort | 53 | 57 | 53 | 53 | 51 | 57 | - | 60 | 54 | 50 | 54.3 |
| krit | 54 | 53 | 45 | 56 | 47 | 54 | 41 | - | 45 | 46 | 48.9 |
| kvochka | 53 | 53 | 52 | 53 | 53 | 56 | 46 | 55 | - | 50 | 52.3 |
| kocherha | 53 | 52 | 52 | 51 | 48 | 56 | 50 | 54 | 50 | - | 51.6 |

- Means run from 45.6% (Чорний кіт) to 54.3% (Чортеня). No charm is above 58% on average.
- Two single pairs touch 60% (Цап over Ворон, Чортеня over Кріт); with ±7 per cell that is what 45 pairs produce by chance, and neither repeats as a pattern in its row.
- The pick (the second player chooses first out of three) evens out what is left. `PowerDef.rating` is this mean, used only by the strong bot when it picks.

## 5. Pieces: why they are unlimited

How many of each piece a base game uses (strong vs strong, 1000 games):

| Piece | mean | p90 | max | classic limit | games over the limit |
|---|---|---|---|---|---|
| first floor | 13.5 | 18 | 24 | 22 | 7 |
| second floor | 9.0 | 14 | 23 | 18 | 23 |
| third floor | 5.1 | 9 | 15 | 14 | 1 |
| pumpkin | 3.3 | 7 | 14 | 18 | 0 |

About 3% of the games would hit a limit, always late in a long game. A limit would need a counter on the screen, a new kind of illegal build and a new way to get stuck, all for a case most players never meet. The mountain has unlimited stone; the game still ends, because every turn adds a floor or a pumpkin (a Mole takes one floor back, once).

## 6. Thinking time of the strong bot

Measured on the dev machine (a shared 4-core container, so the numbers are on the slow side for a laptop); a mid-range phone is about four times slower.

| Strong bot against itself (5 plies, 300,000 positions) | mean per turn | worst turn |
|---|---|---|
| no charms | 28 ms | 101 ms |
| both with Чортеня | 36 ms | 218 ms |
| both with Чорний кіт | 40 ms | 166 ms |
| both with Ворон | 27 ms | 150 ms |

With a budget of 600,000 positions the worst turn was 400 ms and the mean 50-70 ms, for no measurable gain in strength; with 150,000 the fifth ply is cut off so often that the bot wins only 78% against the 3-ply bot instead of 90%.

The node budget (300,000 positions) is what bounds the worst case: with an unspent charm there are more turns to look at, and the search then stops at 4 plies instead of 5. The bot runs in a web worker, so the board keeps turning while it thinks, and its answer is held back to at least 0.7 s so that it never feels instant.
