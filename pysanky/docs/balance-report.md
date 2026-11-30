# Balance report

Rules: {"bankPerColor":5,"wax":4,"rowSize":3,"handLimit":10,"reserveLimit":3,"takeDifferent":3,"pairMin":4,"patronsOut":3,"target":20,"tie":"second","logKeep":40}
Bot overrides: {}

### Strong vs strong (8000 games)

| | |
|---|---|
| First mover wins | 51.3% ±1.1 |
| Second mover wins | 48.7% |
| Draws | 0.0% |
| Decided by fewer pysanky | 0.0% |
| Turns per player | mean 25.1, 10th-90th percentile 23-27, max 31 |
| Minutes at 22 s a turn | mean 18.4, 10th-90th 17-20 |
| Renown: winner / loser | 21.1 / 15.0 |
| Margin | median 6, within 3 points 23.2% |
| Pysanky per player | 11.6 (tier 1: 6.1, tier 2: 3.9, tier 3: 1.6) |
| Patrons per game | 1.95 of 3 |
| Winner's renown from patrons | 5.2; winners without a patron 11.4% |
| Turn kinds | take 46.9% (pairs 10.2% of takes), buy 46.3%, reserve 6.7% |
| Reserves per player | 1.69 (blind 0.00); left unbought 1.10 |
| Tokens given back per player | 0.87 |
| Forced passes per game | 0.000; games ended stuck 0 |

### Greedy vs greedy (4000 games)

| | |
|---|---|
| First mover wins | 52.2% ±1.5 |
| Second mover wins | 47.8% |
| Draws | 0.0% |
| Decided by fewer pysanky | 0.0% |
| Turns per player | mean 25.1, 10th-90th percentile 23-27, max 31 |
| Minutes at 22 s a turn | mean 18.4, 10th-90th 17-20 |
| Renown: winner / loser | 21.3 / 14.8 |
| Margin | median 6, within 3 points 27.1% |
| Pysanky per player | 17.0 (tier 1: 11.6, tier 2: 4.6, tier 3: 0.9) |
| Patrons per game | 2.65 of 3 |
| Winner's renown from patrons | 7.0; winners without a patron 1.3% |
| Turn kinds | take 32.1% (pairs 8.7% of takes), buy 67.9%, reserve 0.1% |
| Reserves per player | 0.02 (blind 0.00); left unbought 0.00 |
| Tokens given back per player | 0.03 |
| Forced passes per game | 0.000; games ended stuck 0 |

### Duels

| Pairing | A wins | B wins | Draws | First mover | Turns |
|---|---|---|---|---|---|
| strong vs greedy, 4000 games | strong 83.8% ±1.1 | greedy 16.1% | draws 0.0% | first mover 50.0% | 24.2 turns |
| greedy vs random, 1000 games | greedy 100.0% ±0.0 | random 0.0% | draws 0.0% | first mover 50.0% | 25.9 turns |

### Motif families (bought / games in which the card was face up or reserved), strong vs strong and greedy vs greedy

| Motif | Tier | Points | Cost | Strong | Greedy | Weakest colour (strong) |
|---|---|---|---|---|---|---|
| krapanka | 1 | 0 | 0 1 1 1 0 | 86.4% | 95.3% | k-black 82.9% |
| drabynka | 1 | 0 | 0 0 1 0 2 | 85.2% | 95.8% | d-black 81.7% |
| sosonka | 1 | 0 | 0 0 0 3 0 | 74.2% | 81.9% | s-black 66.8% |
| hrabelky | 1 | 0 | 0 2 0 0 2 | 80.5% | 94.5% | h-black 75.5% |
| kolosky | 1 | 0 | 0 1 1 1 1 | 85.4% | 93.7% | o-black 82.0% |
| khvyli | 1 | 1 | 0 0 0 4 0 | 66.3% | 78.3% | v-black 59.7% |
| klyntsi | 2 | 1 | 0 2 2 2 0 | 76.5% | 91.5% | c-black 73.0% |
| rizhky | 2 | 2 | 2 2 0 0 3 | 77.7% | 90.1% | r-black 74.7% |
| bezkonechnyk | 2 | 2 | 0 1 4 0 0 | 70.3% | 82.5% | b-green 64.6% |
| ruzha | 2 | 3 | 0 0 0 5 2 | 48.7% | 39.5% | u-black 42.8% |
| sontse | 3 | 3 | 0 4 3 3 0 | 45.1% | 57.6% | n-blue 43.2% |
| derevo | 3 | 4 | 2 0 0 2 5 | 50.4% | 43.8% | t-black 45.9% |
| berehynia | 3 | 5 | 3 0 6 0 0 | 30.7% | 9.6% | g-green 25.1% |

### Colours (bought cards per player by colour, strong vs strong)

- yellow: 2.36
- red: 2.43
- green: 2.31
- blue: 2.32
- black: 2.20

### Patrons (visited / games in which the patron was at the fair)

| Patron | Points | Needs | Strong | Greedy | Strong vs greedy |
|---|---|---|---|---|---|
| panas | 3 | 3 yellow, 3 red | 59.2% | 88.6% | 75.1% |
| odarka | 3 | 3 green, 3 blue | 64.9% | 88.2% | 79.6% |
| chubarka | 3 | 3 yellow, 3 black | 62.3% | 86.9% | 76.4% |
| paraska | 4 | 3 red, 3 green, 2 black | 66.1% | 89.5% | 76.8% |
| zenon | 4 | 2 red, 3 blue, 3 black | 65.0% | 88.9% | 75.8% |
| solomiya | 4 | 3 yellow, 3 green, 2 blue | 67.9% | 90.3% | 83.1% |
| tymish | 4 | 2 yellow, 4 red, 2 blue | 42.9% | 76.7% | 65.3% |
| jacqueline | 4 | 2 yellow, 2 red, 2 green, 2 blue, 2 black | 92.5% | 97.8% | 94.1% |

