# Balance of «Шито-крито»

How the numbers in `src/content/pieces.ts` were chosen, and what the sim says about them.

- Tool: `scripts/balance.ts` (`npm run sim`). It plays bot-vs-bot games with the real engine (`applyIntent`), so every sim game is also a rules test.
- Raw reports: [`balance-d2.md`](balance-d2.md) (3000 games per pairing, strong bot looking 2 actions ahead) and [`balance-d4.md`](balance-d4.md) (800 games, 4 actions ahead: the depth the game ships).
- Every circle is played four times: both seatings and both first movers. So the bots' strength and the seat cancel out of the first-mover number.
- Helpers: `scripts/duel.ts` (two parameter sets against each other), `scripts/trace.ts` (one game, move by move).

## Final content

| | |
|---|---|
| Quilt | 8x8 |
| Track | 0..40 |
| Bells | 5, 11, 17, 23, 28, 33, 38; each pays 2 + spiders |
| Bonus patches | 7, 15, 22, 30, 36 |
| Start | 8 thread each |
| For sale | 3 patches after the moth |
| Pass | one step past the opponent, 1 thread per step |
| Cat | first fully covered 6x6, +6 |
| End | thread + cat - 2 per empty cell; equal totals go to the second mover |
| Patches | 30, 151 cells, 22 spiders, total cost 109, total time 84 |

## Targets and results

| # | Target | Wanted | 2 ahead, 3000 games | 4 ahead, 800 games |
|---|---|---|---|---|
| B1 | First mover wins, strong vs strong | 47-53% | **48.9% ±1.8** | **53.0% ±3.5** |
| B2 | Strong beats greedy | at least 65% | **71.9% ±1.6** | **78.5% ±2.8** |
| B3 | Greedy beats random | at least 90% | 90.6% | |
| B4 | Highest pick rate of a patch that could be bought | under 75% | Нитка 61.1% | Нитка 53.3% |
| B5 | Lowest pick rate of a patch that could be bought | over 8% | Вуж 20.6% | Опудало 14.5% |
| B6 | Voluntary passes, share of decisions | 8-35% | 19.0% | 30.4% |
| B7 | Strong beats the same bot that never passes by choice | at least 55% | **67.3% ±3.3** | |
| B8 | Mean score, strong vs strong | 5-25 | 11.5 | 12.3 |
| B9 | Somebody wins the cat | 35-80% | 71.2% | 68.5% |
| B10 | Games decided by 5 points or fewer | 25-55% | 38.7% | 41.5% |
| B11 | Equal totals | under 10% | 4.1% | 2.5% |
| B12 | Actions per game, both players | 30-48 | 38.4 | 39.3 |

All targets pass. Also: the strong bot looking 4 ahead beats the one looking 2 ahead in 68% of 400 games, and greedy vs greedy gives the first mover 51.7%.

What a game looks like (strong vs strong, 4 ahead): each player sews 13.4 patches (2.5 of them bonus patches), leaves 8.2 holes, ends with 7.2 spiders and 26.5 thread, and spins 6.2 times, almost always by 2 steps. Scores: mean 12.3, sd 7.3, 3% negative. Median margin 7 points. About 8 patches stay in the circle.

## The four questions

**Is the first move an advantage?** A small one: about half a point. With plain tie-breaks the first mover won 55.7% ±2.0 (2400 games). One thread is already too much compensation: giving the second player +1 thread turned it into 45.3% ±2.0. One point is worth about ten percentage points because 4% of the games end level and many more within a point. So the compensation is the tie rule: equal totals go to the second mover. Result 48.9% ±1.8 at 3000 games; 53.0% ±3.5 at the shipped depth, which is inside the noise of 800 games. (The other candidate, +1 thread for the second player with ties to the first, gave 47.0% ±1.5 and needs two rules instead of one.)

**Does the smarter bot beat the greedy one?** Yes: 72% looking 2 ahead, 78.5% looking 4 ahead. Greedy still wins one game in four or five, so «Тітка Мотря» is a fair first opponent and «Кума Солоха» a real one.

**Is any patch an automatic pick?** No. Counted over the decisions in which a patch was for sale, affordable and placeable, the most popular one («Нитка», the 2-cell filler that starts at the far end of the circle) is bought 61% of the time and the least popular 15-21%. Every patch is sold in 42-95% of the games. The full table is at the end of `balance-d2.md`.

**Is passing ever right?** Yes. A fifth to a third of all decisions are passes made while a patch could have been bought, and the same bot forbidden to pass by choice loses 2 games in 3. Passing is not a way to win either: the winner passes slightly less than the loser (6.0 against 6.5).

## How the numbers got here

Each line is one step of the tuning, with the number that forced the next step. All runs: strong vs strong.

1. **First draft:** track 44, 7 bells paying spiders only, 6 thread, patches priced at about `2 x cells + 3 x spiders - 1.7 x time`. Result: 19.5 holes per player, mean score -31. Thread ran out; nothing could be bought.
2. **Cheaper and faster patches, track 46, 8 bells, more spiders (33):** mean +15 but sd 15.6 and the first mover won 65%. A trace showed six passes in a row while both players waited to afford the 3-spider patch: income had become a snowball (one player reached +14 thread per bell).
3. **A better yardstick.** The first strong bot (static evaluation) only beat greedy 66-68%, so its opinion of the balance was not worth much. Replaced by a look-ahead whose leaves are played out to the end with the greedy rule: it beat the old bot 63% and greedy 96% at the time. All later numbers use it.
4. **Lean income (22 spiders) on the long track:** margins fine, but the players passed about 8 times each. The reason was arithmetic: 13 patches times an average time of 2.9 is 37 steps, the track had 46; the slack could only be passed away.
5. **Track 40:** passes down to 5.5 each, 37 actions per game, but mean score -5 with 10 thread at the start, and 72% of the scores negative.
6. **Flat bell income (every bell pays 2) and a fifth bonus patch:** mean +10.5, 5% negative scores, sd 7. More spiders would have raised the mean too, but with a wider spread (26 spiders: sd 9.2, median margin 10); the flat income raises everybody the same.
7. **First mover:** see above; the tie rule.
8. **Last touches on four patches** that were bought least («Сова», «Сходи», «Капелюх», «Павутина»).

## Limits of this evidence

- The bots are the measuring stick. They place patches by a simple snugness rule and look only four actions ahead; people will find better and worse lines. The pick-rate table says what these bots like, not what is objectively best.
- The first-mover number at the shipped depth rests on 200 distinct circles (800 games). It is consistent with 50% but not a proof of it.
- People will leave more holes than the strong bot (8) and probably more than the greedy one (6: it spends everything on cells). Expect first games to end between -10 and +10; the quilt titles in `uk.ts` start at "below 0" for that reason.
- If the content changes, re-run `npm run sim -- --games 3000 --out docs/balance-d2.md` and `npm run sim -- --games 800 --depth 4 --quick --out docs/balance-d4.md` and update this file.
