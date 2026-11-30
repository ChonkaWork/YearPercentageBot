# Balance of «Яйце-райце»

How the numbers in `src/content/cards.ts` were chosen, and what the sim says about them.

- Tool: `scripts/balance.ts` (`npm run sim`). It plays bot-vs-bot games with the real engine (`applyIntent`) and the real views (`viewFor`): the bots only see what a player at their seat would see. Every sim game is also a rules test: an illegal bot move or a game that does not end stops the run.
- Raw report of the shipped numbers: [`balance-report.md`](balance-report.md) (8000 strong-vs-strong games, 4000 greedy-vs-greedy, 4000 strong-vs-greedy).
- Mixed pairings play every deal four times: both seatings and both first movers, so bot strength and seat cancel out of the first-mover number. Mirror pairings play every deal once (the bots are deterministic).
- Helpers: `--set key=value` tries other rules, `--duel key=value` plays the strong bot with other weights against the shipped one, `scripts/trace.ts` prints one game turn by turn.

## Final content

| | |
|---|---|
| Dyes | 5 colours, 5 jars each |
| Wax | 4, only with a pysanka put aside |
| Take | 1-3 different, or 2 of one colour when at least 4 are in the bank |
| Hand | 10 tokens |
| Basket | 3 pysanky |
| Rows | 3 tiers, 3 face up each, plus the stack |
| Pysanky | 65: 30 / 20 / 15; 13 families x 5 colours; 105 renown in total |
| Visitors | 3 of 8, worth 3-4 |
| End | 20 renown starts the last round; equal turns; equal renown goes to the second mover |

## Targets and results

| # | Target | Wanted | Result |
|---|---|---|---|
| B1 | First mover wins, strong vs strong | 47-53% | **51.3% ±1.1** (8000 games); 51.4% ±0.6 in a 24000-game run |
| B2 | First mover wins, greedy vs greedy | 47-53% | **52.2% ±1.5** (4000); 53.3% ±0.9 in a 12000-game run: at the edge |
| B3 | First mover wins, strong vs greedy, seats and first move rotated | 47-53% | 50.0% (4000) |
| B4 | Strong beats greedy | at least 65% | **83.8% ±1.1** (4000); 84.1% ±0.7 (12000) |
| B5 | Greedy beats random | at least 90% | 100% (1000) |
| B6 | Turns per player, strong vs strong | 20-30 | mean **25.1**, 10th-90th percentile 23-27, longest seen 31 |
| B7 | Length at 22 s a turn | 15-25 min | mean **18.4 min**, 10th-90th percentile 17-20 |
| B8 | No dead tier-1 family: bought in a share of the games where it was on offer | over 40% | lowest: «Хвилі» 66% (strong), «Хвилі» 78% (greedy) |
| B9 | No dead family at all | over 20% | lowest: «Берегиня» 31% (strong), 10% (greedy: it rarely affords tier 3) |
| B10 | No dead single card | over 20% (strong) | lowest: `g-green` 25% |
| B11 | Every visitor reachable: visits somebody in a share of the games it is in | over 30% | lowest: Пан Тиміш 43%; highest: Мадам Жаклін 93% |
| B12 | Visitors matter but do not decide alone | 1-2.5 of 3 visit; winner without one 5-30% | 1.95 of 3; 11% of the winners had no visitor; the winner gets 5.2 of about 21 renown from them |
| B13 | Planning for visitors pays | the strong bot with visitors switched off loses | it wins **46.0% ±1.3** of 6000 games against the shipped one |
| B14 | Colours equal | within 10% | pysanky bought per player by colour: 2.36 / 2.43 / 2.31 / 2.32 / 2.20 |
| B15 | No stuck games | 0 | 0 forced passes and 0 stuck endings in over 50000 games |

All targets pass; B2 is at the edge and is discussed below.

What a game looks like (strong vs strong): 25 turns each; 47% of the turns take dye (one in ten of those is a pair), 46% paint, 7% put a pysanka aside. A player paints 11.6 pysanky: 6.1 of tier 1, 3.9 of tier 2, 1.6 of tier 3, puts 1.7 aside and gives back 0.9 jars over the hand limit. The winner ends on 21.1 renown, the loser on 15.0; the median margin is 6 and 23% of the games end within 3 points.

Greedy vs greedy looks different on purpose: 17 pysanky each, almost all of tier 1, and 2.65 visitors a game. The greedy bot is a player who paints whatever is cheapest; it still finishes in the same 25 turns, which is why it is a fair first opponent.

## The questions

**Is the first move an advantage?** Yes, a small one, and it comes from two places: the first pick of every new card, and winning the race for a visitor when both players meet the wishes in the same round. Both players always get the same number of turns, and still the first mover won 53.5% ±1.3 with a neutral tie-break (fewer pysanky, then a draw). Handicaps in tokens are far too coarse: a first turn limited to two jars turned it into 43-45%, a wax token for the second player into 40%. One jar is worth about ten percentage points between two identical bots, because their games are close races. So the compensation is the tie rule: equal renown goes to the second mover (5-6% of the games end level). Result: 51.3% ±1.1 for the strong bots, 52.2-53.3% for the greedy ones, 50.0% in the mixed pairing. Between people, who differ more than two copies of one bot, the remaining edge will be smaller than these numbers.

**Does the smarter bot beat the greedy one?** Clearly: 84%. It does it with fewer pysanky (11.6 against 17) by moving up the tiers and by timing the visitors. «Малий Івась» wins about one game in six.

**Is any tier-1 pysanka a dead card?** No. Every tier-1 family is painted in 66-86% of the games in which it appears (strong bots). The weakest single card of the whole set is the green «Берегиня» at 25%; tier 3 is a late and expensive buy by design, and 1.6 of them per player are painted.

**Is every visitor reachable?** Yes: between 43% (Пан Тиміш, who wants four red) and 93% (Мадам Жаклін, two of everything). A high number is not a problem by itself, because only one of the two players gets the visitor: Жаклін is a race, Тиміш is a project.

**How long is a game?** 25 turns each for both bots, with little spread (23-27). At 22 seconds a turn that is 18 minutes; first games will be slower per turn and somewhat longer in turns, so expect 20-25 minutes.

## How the numbers got here

Each line is one step of the tuning, with the number that forced the next one. Strong vs strong unless said.

1. **First draft:** rows of 4, target 16, 5 jars a colour, visitors 3+3 for 3 and 2+2+2+2 for 4, tier 3 costing up to 7 of one colour. 23 turns, strong beat greedy 80%, but «Берегиня» was painted in 15% of its games and the wide visitors came to somebody in 75% while the narrow ones came in 20%.
2. **Cheaper tier 3, a cheaper mono tier-2 card:** tier 3 alive (25-48%), but only 0.7 visitors a game, and a bot told to ignore the visitors was exactly as good as the one that chased them. The visitors were decoration.
3. **Target up.** At 18 the visitor-blind bot lost 46:54, at 20 it lost 38:62 (with the visitor set of that step). A longer game is what gives a plan time to pay. Target 20, 24 turns.
4. **Visitor shapes.** Twelve shapes were put into one test set to read their difficulty at equal value: two of every colour comes almost always (95%), 3+2+2+2 88%, 3+3 72%, 3+3+2 70%, 4+2+2 56%, 4+3 40%, 5+2 19%, 4+4 14%. A set that leaned on the harder shapes (3+3+2 for 3, 4+2+2 for 4, 5+2 for 5) made the visitors decoration again: ignoring them won 60%. The shipped set uses the middle: three 3+3 (3 renown), three 3+3+2 (4), one 4+2+2 (4) and the rainbow (4).
5. **A stronger measuring stick.** The strong bot's weights were set by duels against itself (2000-3000 games each); the shipped weights beat the first version 55:45 (6000 games).
6. **First mover:** 55% at this point. See above: token handicaps overshoot, the tie rule lands at 51-52%.
7. **Rows of 3.** With a stack cell beside the cards, four cards a row would be 69 px wide on a 360 px phone. Rows of 3 (cards 93 px) gave the same picture in the sim: first mover 50-51%, strong over greedy 83%, 24-25 turns, 1.7-2.0 visitors. Target 20 was confirmed for rows of 3: at 18 the visitor-blind bot won 53%, at 20 it loses 46:54.
8. **An endless game.** A 4000-game run of greedy vs greedy found one game that never ended: both bots held ten jars, each held what the other needed, and both took and returned the same three jars for ever. The rules allow it (a player may always take and give back), so the engine does not forbid it; the greedy bot now puts the nearest pysanka aside when its hand is full and gives back the colours the bank lacks. Over 50000 games since then, none stuck. Two people will not do this to each other for long; if they ever do, a put-aside pysanka and its wax is the way out.

## Limits of this evidence

- The bots are the measuring stick. Neither of them ever draws blind from a stack (they have no reason to: a face-up pysanka is always a better plan than an unknown one), so the sim says nothing about blind draws beyond "the rules handle them" (the engine tests cover that). For people a blind draw is the cheap way to a wax token with a small gamble on top.
- The strong bot plans one purchase ahead and scores takes by how far they bring its three best plans. It does not count turns to the end, does not hoard a colour to starve the opponent and denies only a winning card. People will play both sharper and sloppier.
- "Planning for visitors pays" (B13) is a statement about this bot's way of planning. It was fragile during tuning (steps 2-4), which is why the target and the visitor set were chosen where it holds with a margin.
- The first-mover number for the greedy pairing (52-53%) is above the strong one. Greedy players race for the same cheap cards, so the first pick matters more to them.
- If the content changes, re-run `npm run sim -- --games 4000 --out docs/balance-report.md` and `npm run sim -- --games 1500 --duel patron=0`, and update this file.
