# «Кубик масла» — balance

The numbers behind `src/content/cards.ts` and `src/ai/bots.ts`. Everything here comes from `scripts/balance.ts`; the raw output of the run below is in `docs/balance.json`.

```
npm run sim                    2000 games per pairing (mirrors 4000), about twelve minutes
npm run sim -- --games 400     a quick look
npm run sim -- --json          also rewrites docs/balance.json
```

Seeds are fixed and the first turn alternates, so a run is reproducible. With 2000 games one share has a standard error of about 1.1 points, with 4000 about 0.8. Differences under 3 points between two rows are noise unless a row says 4000.

## 1. The result in one table

| What | Target | Measured |
|---|---|---|
| First seat wins, smart mirror (4000) | near 50% | **50.7%** |
| First seat wins, greedy mirror (4000) | near 50% | **47.6%** |
| Smart beats greedy (4000) | clearly above 50% | **60.6%** |
| Greedy beats a random buyer | far above 50% | 98.6% |
| Length, smart mirror | 15-25 min, or about 45 turns | **43 turns** median (37 to 50 for the middle 80%); 14 min at 20 s a turn, 18 min at 25 s |
| Most-wanted card: win share of a smart bot that may not buy it | none below 40% | lowest: «Грядка зелені» 41.1%, «Вареничня» 42.2% |
| Least-used card: share of games in which somebody buys it | none below 33% | lowest: «Казан борщу» 41.2%, «Курник» 43.9% |
| Loser's upgrades at the end | mostly 3 or more | 3.44 on average; 4 or 5 in 54% of games |

## 2. The market: a fixed supply

**Chosen:** every card lies open in a fixed supply from the first turn: 4 copies of each supplier, station and lure, 2 of each special (one per player). No deck, no rotating row.

Why not a rotating market of piles:
- **Reading.** A phone shows the tableau as a rail of dice numbers (PLAN 3.3). With a fixed supply the 14 cards are always in the same place in the market sheet and after two games the players know them by their number. A rotating row has to be read again every turn, on a small screen, while the other player waits.
- **Variance.** The game already has dice. A market that also deals luck ("the card I needed never came up") adds swing exactly where two-player games of this genre are known to be too swingy. With a fixed supply the only luck is the throw.
- **Interaction.** For two, the interaction of a rotating market (taking the card the other wanted) is kept by making the supply **small**: 4 copies is 2 each if shared, and whoever takes the third leaves one.

Two things the sim taught about the supply size:
- **It has to be even.** With 5 copies of each card the seat that moved first got the third copy of the best cards and won 56-62% of greedy mirrors. With 6 or 4 that edge was gone.
- **It has to be small.** With 6 copies a one-die engine (three «Кавомашина», three «Пекарня», three «Грядка зелені») paid for all five upgrades by itself: a bot that was only allowed the 1-6 cards beat the unrestricted smart bot **60%** of the time, so half of the card list was a trap. With 4 copies the one-die cards run out and the same test gives **10.2%**: both halves of the list are needed, and the arc of the genre (one die first, two dice later) is real. Share of throws made with two dice in the smart mirror: 42%.

## 3. Who moves first

Measured over the rule variants (2000 games each; first-seat share in the smart mirror / the greedy mirror):

| Variant | First seat wins | Loser short of coins, median | Loser's upgrades | Leader at turn 20 wins |
|---|---|---|---|---|
| **as shipped**: last chance, follower prices, purses 2/2 | **50.1% / 48.9%** | 23 | 3.48 | 66.9% |
| no last chance | 56.8% / 54.3% | 28 | 3.16 | 69.8% |
| no follower prices | 54.4% / 50.6% | 38 | 2.86 | 69.7% |
| neither | 58.0% / 54.0% | 42 | 2.62 | 71.2% |
| purses 3/3 | 51.6% / 46.5% | 22 | 3.44 | 67.1% |
| purses 2/3 (the second seat richer) | 47.9% / 46.1% | 22 | 3.46 | 68.6% |
| no tips | 49.9% / 48.1% | 35 | 3.06 | 73.6% |

- Without help the seat that moves first wins 54-58%: it is half a round ahead all game and it picks first from a small supply.
- **The last-chance turn** (PLAN 2.7) is worth about 6 points of that. The second seat answers the star with its own in 24% of the games where it gets the turn and wins 11% of them, so the turn is a real finale and not a formality.
- **The follower prices** (PLAN 2.5) are worth about 4 points more, because the seat that is ahead usually builds first and pays full price.
- An extra starting coin for the second seat was tried instead. Its effect jumped by 5-10 points with every change of a card price, because it only decides what can be bought on the first two turns. Equal purses with the two rules above are stable across both bots. Purses of 2 came out closest to 50% for both mirrors; 3/3 is within noise for the smart mirror and 3.5 points off for the greedy one.

## 4. The bots

`src/ai/bots.ts`. Both compute exact expectations over all 6 or 36 throws with the real `payout` function, so their numbers follow any change of the card set.

- **greedy, «Стажер Стьопа»**: counts only his own coins; builds the dearest upgrade the moment he can afford one; otherwise buys the card with the best own income per coin, if it pays for itself within 9 rounds.
- **smart, «Шеф Соломія»**: a throw is worth "mine minus 0.7 x yours" plus the chance of an extra turn; buys by a race estimate (rounds until each side has paid for all its upgrades, at the incomes after the purchase, with the follower prices), taking the option with the best "my rounds minus 0.4 x yours".

| Pairing | Result |
|---|---|
| smart vs greedy (4000) | smart wins **60.6%** |
| smart vs random buyer | 99.7% |
| greedy vs random buyer | 98.6% |
| one smart decision | about 0.4 ms on the laptop (a whole smart mirror game: 10 ms) |

Why 60% and not 75%: this is a dice game and both bots play a sound economy. The parameters of the smart bot were searched (`scripts/tune.mjs`, coordinate search against the previous best, the greedy bot and two sparring variants) and sit on a flat top: no single parameter moved the result by more than a point in either direction, except two that mattered a lot and are worth knowing as design facts:
- **`purse` 0.5.** Lures and the inspector only take what the opponent holds. A bot that assumed full purses bought lures all game and lost to the greedy bot 29:71; one that assumes half of the current purse beats it.
- **`raceW` 0.4.** Slowing the opponent down counts for less than speeding yourself up. At 0.8 the bot spent its turns on lures and the smart mirror took 55 turns; at 0 it ignored lures and lost 44:56 to the 0.4 version.

`bots.test.ts` asks for at least 105 wins of 200 for the smart bot (the expected count is 121, standard deviation 7).

## 5. Swing: how much the dice decide

Smart mirror, 4000 games:

| Measure | Value |
|---|---|
| Leader by worth (coins + what is built and bought) after turn 20 goes on to win | 68.2% |
| Lead changes per game | 3.3 |
| Loser's upgrades at the end: 0 / 1 / 2 / 3 / 4 / 5 | 0.6% / 4.4% / 13.2% / 27.7% / 40.3% / 13.9% |
| Loser's coins short of finishing: p10 / median / p90 | 0 / 24 / 57 |
| First seat builds the star first | 56.9% of games; answered with a second star in 24.4% of those; the second seat wins 10.9% of those |
| Draws | 0.4% |
| Tips per player per game | 9.7 (of about 22 own throws) |
| Coins taken from the opponent per player per game | 8.3, against 103 earned from the bank |
| Extra turns per player | 0.26; re-throws 2.7 |

Reading it:
- The player ahead at the midpoint wins two games in three, not nine in ten, and the lead changes hands three times: there is a game to play after a bad start.
- **Catch-up rule: yes, one, and it is the follower price.** Without it the loser ended a median of 38-42 coins short with 2.6-2.9 upgrades; with it 23-24 coins short with 3.4-3.5. It does not flatten skill: smart against greedy stayed at 60-63% with and without it. A rule that paid the trailing player a coin per upgrade of difference on each own throw closed the gap as much, but pulled smart against greedy down to 57% and made holding back upgrades attractive, so it was dropped.
- **Tips** are the floor: without them the game is 7 turns longer, the leader at turn 20 wins 74% and a cold start is fatal.
- **Lures are a spice**: 8 of 111 coins. They stop at an empty purse by rule, and the supply holds only 4 of each.
- The inspector's fine is the only other direct hit, once per own 8.

## 6. The cards

Smart mirror, 4000 games; "without it" = 2000 games of a smart bot that may never buy the card against one that may (50% = the card does not matter, lower = the card is missed).

| Card | Numbers | Price | Bought per player | In % of games | Winner minus loser | Win share without it |
|---|---|---|---|---|---|---|
| Грядка зелені | 1 | 2 | 1.98 | 100% | -0.03 | 41.1% |
| Курник | 4 | 3 | 0.43 | 43.9% | -0.05 | 50.8% |
| Сироварня | 8 | 3 | 0.72 | 69.9% | -0.07 | 49.4% |
| Пасіка | 10-11 | 4 | 1.03 | 83.7% | -0.60 | 49.2% |
| Пекарня | 3 | 2 | 1.96 | 100% | -0.17 | 50.2% |
| Кавомашина | 5-6 | 4 | 1.82 | 95.2% | +0.35 | 49.9% |
| Вареничня | 7 | 5 | 1.28 | 91.4% | +0.27 | 42.2% |
| Казан борщу | 9-10 | 5 | 0.47 | 41.2% | +0.29 | 50.4% |
| Ятка з пиріжками | 2-3 | 2 | 1.75 | 100% | -0.38 | 48.4% |
| Фудтрак | 6 | 3 | 0.52 | 71.5% | +0.01 | 50.5% |
| Вітрина з тортами | 9-10 | 3 | 0.29 | 49.1% | -0.20 | 50.2% |
| Фудблогерка | 7 | 4 | 0.32 | 53.6% | +0.13 | 49.0% |
| Знайомий санінспектор | 8 | 3 | 0.33 | 58.1% | +0.25 | 49.5% |
| Весільний банкет | 11-12 | 5 | 0.44 | 79.9% | +0.23 | 49.5% |

- **No auto-buy.** The test for "you lose if you do not have it" is the last column. The two cards that are missed most cost 9 and 8 points; everything else is within 2 points of even. For comparison, an early version with «Грядка зелені» at price 1 scored 32% in this test, and that card was repriced.
- **No dead card.** Every card is bought by somebody in at least 41% of games, and no card makes its buyer worse (nothing in the last column is above 51%).
- The four cheap one-die cards are bought out in every game (about 2 of 4 per player). That is the opening, and it is a contest for the third copy, not a choice of whether. The choices are in the middle: which of the 7-12 cards to build an engine on, and when to stop buying cards and start paying for upgrades.
- The smart and the greedy bot build differently and both work: greedy takes more «Сироварня», «Вареничня» and «Фудблогерка», smart more «Кавомашина», «Фудтрак» and «Пасіка». «Пасіка» is the one card that losers hold more of (-0.60): it is what a player buys when the better numbers are gone.
- **Each special scales with something else**, which is what keeps them from being flat jackpots: the blogger with your upgrades, the banquet with your stations, the inspector with the opponent's lures (the answer to a lure-heavy opponent).

### The two dice plans

| Bot restricted to | Against the unrestricted smart bot |
|---|---|
| cards for 1-6 only | 10.2% |
| cards for 7-12 only | 6.1% |

Neither half of the list wins alone; the mix does. (The second row also has no early game, so it mostly shows that the starting cards alone are not an economy.)

### Upgrades
All five are needed, so none can be dead. The order is a real choice. Smart mirror, players who built four or more: stove > terrace > recipe > table 31.6%; stove > recipe > terrace > table 24.2%; terrace > stove > recipe > table 23.3%; terrace > recipe > stove > table 8.1%; stove > recipe > table > terrace 4.7%; nine more orders share the rest.

## 7. Length

Smart mirror: 37 / 43 / 50 turns (p10 / median / p90) for both players together; greedy mirror 35 / 41 / 49. A phone turn is a tap, 1 s of dice, 1-2 s of payouts and one purchase: 20 s is brisk, 25 s is relaxed. That gives 14-18 minutes for the median game and 12-21 for the middle 80%. First games with the how-to open will run over 20.

Levers, if the owner wants a different length (each step measured during tuning): the star's price (+4 coins is about +2 turns), tips (0 instead of 1 is +7 turns and a much harsher game), the supply size (6 copies is -3 turns and breaks section 2).

## 8. What was tried and dropped

| Tried | What happened |
|---|---|
| 6 or 5 copies of every card | section 2: the one-die engine was enough; odd supplies favoured the first seat |
| «Грядка зелені» at price 1 | bought out at once by both; the bot that could not buy it won 32% |
| Lures taking 2 / 3 / 4 with 6 copies | the smart mirror became a lure war: 27 coins taken per player, 59 turns |
| «Фудблогерка» on 6 | made a one-die late game too good (a 6 paid 12 with four upgrades); on 7 it pulls players to two dice exactly when upgrades are many |
| «Весільний банкет» as a flat +10 / +12 on 11-12 | bought in 5% of player-games; as "+3 per station" it is in 80% of games |
| One coin more for the second seat instead of a rule | section 3: erratic |
| A coin per upgrade of difference for the trailing player | section 5: closed the gap but flattened skill |
| Upgrades at 4 / 8 / 11 / 14 / 22 | games ended in 18 rounds on one die; nobody needed the 7-12 cards |

## 9. Limits of these numbers

- The bots are heuristics, not solvers. "No card is an auto-buy" means: not for these two bots and their restricted variants. If the owner finds a line that wins too often (the likeliest suspects are the two cards at the bottom of the last column in section 6), the fix is one number in `cards.ts` and one run of `npm run sim`.
- Minutes are turns times an assumed pace. The turn counts are measured; the pace is not.
- The first-seat share was tuned on mirrors. Between unequal players the stronger one's seat does not matter (smart against greedy: the first seat wins 50.4%).
