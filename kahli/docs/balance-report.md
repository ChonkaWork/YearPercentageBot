# «Кахлі»: sim report

Raw output of `npm run sim -- --games 200` with the shipped rules, layout and bots (`BOT_PARAMS.nodes = 8000`).
Layout step 2; 200 deals per pairing: mirror pairings play 400 games, mixed pairings play each of 100 deals 4 times (both seatings, both openers).
Tile conservation (20 of each kind) was checked after every intent of every game. Read with `docs/BALANCE.md`.

## painted stove

### strong vs strong, painted stove (400 games)

- opener wins **49.5% ±4.9**, second 48.8%, shared wins 1.8%, decided by rows 3.3%
- rounds: mean 5.05; 5: 95.0%, 6: 4.8%, 7: 0.3%
- final score: winner mean 36.2 (10-90%: 22-51), loser mean 25.9 (12-39); margin median 9, within 5 points 30.5%
- per player: 48.2 from tiles, -22.0 for shards, +4.9 bonus (rows 1.25, columns 0.31, kinds 0.02); 14.7 tiles on the stove
- picks per game 53.5 (about 22 min at 25 s a pick); straight to the shards 13.9% of picks; tiles broken per player 12.4, past the last slot 0.35; bag refilled 0.05 times a game
- strong bot: 14.37 ms a move, slowest 94 ms

### greedy vs greedy, painted stove (400 games)

- opener wins **47.0% ±4.9**, second 51.3%, shared wins 1.8%, decided by rows 1.8%
- rounds: mean 5.00; 5: 100.0%
- final score: winner mean 61.3 (10-90%: 47-76), loser mean 46.5 (33-60); margin median 13, within 5 points 23.3%
- per player: 59.3 from tiles, -12.8 for shards, +7.4 bonus (rows 1.84, columns 0.40, kinds 0.09); 16.6 tiles on the stove
- picks per game 50.4 (about 21 min at 25 s a pick); straight to the shards 9.7% of picks; tiles broken per player 7.1, past the last slot 0.03; bag refilled 0.00 times a game

### strong vs greedy, painted stove (400 games)

- opener wins **50.0% ±4.9**, second 50.0%, shared wins 0.0%, decided by rows 0.0%
- strong beats greedy: **100.0% ±0.0** (0.0% the other way); mean score 63.8 : 27.8
- rounds: mean 5.00; 5: 100.0%
- final score: winner mean 63.8 (10-90%: 48-84), loser mean 27.8 (14-41); margin median 36, within 5 points 2.0%
- per player: 55.6 from tiles, -16.6 for shards, +6.8 bonus (rows 1.57, columns 0.43, kinds 0.07); 15.8 tiles on the stove
- picks per game 52.0 (about 22 min at 25 s a pick); straight to the shards 11.7% of picks; tiles broken per player 9.4, past the last slot 0.08; bag refilled 0.00 times a game
- strong bot: 15.45 ms a move, slowest 109 ms

### greedy vs random, painted stove (100 games)

- opener wins **50.0% ±9.8**, second 50.0%, shared wins 0.0%, decided by rows 0.0%
- greedy beats random: **100.0% ±0.0** (0.0% the other way); mean score 59.7 : 1.2
- rounds: mean 5.00; 5: 100.0%
- final score: winner mean 59.7 (10-90%: 38-79), loser mean 1.2 (0-5); margin median 60, within 5 points 0.0%
- per player: 39.3 from tiles, -14.2 for shards, +5.3 bonus (rows 1.06, columns 0.29, kinds 0.12); 12.7 tiles on the stove
- picks per game 52.3 (about 22 min at 25 s a pick); straight to the shards 25.3% of picks; tiles broken per player 15.1, past the last slot 1.22; bag refilled 0.00 times a game

## free stove

### strong vs strong, free stove (400 games)

- opener wins **54.0% ±4.9**, second 44.0%, shared wins 2.0%, decided by rows 1.0%
- rounds: mean 5.09; 5: 91.5%, 6: 8.3%, 7: 0.3%
- final score: winner mean 43.9 (10-90%: 29-60), loser mean 33.0 (19-48); margin median 9, within 5 points 31.3%
- per player: 55.7 from tiles, -22.4 for shards, +5.1 bonus (rows 1.18, columns 0.35, kinds 0.03); 14.9 tiles on the stove
- picks per game 54.4 (about 23 min at 25 s a pick); straight to the shards 13.9% of picks; tiles broken per player 12.4, past the last slot 0.29; bag refilled 0.09 times a game
- free stove: 26.7 column choices a game, 0.052 shelves a game fell to the shards for lack of a column
- strong bot: 13.86 ms a move, slowest 232 ms

### greedy vs greedy, free stove (400 games)

- opener wins **49.8% ±4.9**, second 48.5%, shared wins 1.8%, decided by rows 1.5%
- rounds: mean 5.00; 5: 100.0%
- final score: winner mean 65.2 (10-90%: 51-80), loser mean 51.1 (37-66); margin median 11, within 5 points 25.8%
- per player: 64.4 from tiles, -13.0 for shards, +6.8 bonus (rows 1.67, columns 0.40, kinds 0.07); 16.5 tiles on the stove
- picks per game 51.0 (about 21 min at 25 s a pick); straight to the shards 10.3% of picks; tiles broken per player 7.3, past the last slot 0.04; bag refilled 0.00 times a game
- free stove: 28.6 column choices a game, 0.060 shelves a game fell to the shards for lack of a column

### strong vs greedy, free stove (400 games)

- opener wins **51.0% ±4.9**, second 49.0%, shared wins 0.0%, decided by rows 0.0%
- strong beats greedy: **98.0% ±1.4** (2.0% the other way); mean score 67.8 : 34.3
- rounds: mean 5.01; 5: 99.0%, 6: 1.0%
- final score: winner mean 67.9 (10-90%: 51-84), loser mean 34.1 (21-47); margin median 33, within 5 points 2.5%
- per player: 61.6 from tiles, -16.9 for shards, +6.3 bonus (rows 1.45, columns 0.39, kinds 0.07); 15.8 tiles on the stove
- picks per game 52.1 (about 22 min at 25 s a pick); straight to the shards 11.7% of picks; tiles broken per player 9.4, past the last slot 0.07; bag refilled 0.01 times a game
- free stove: 27.8 column choices a game, 0.045 shelves a game fell to the shards for lack of a column
- strong bot: 11.19 ms a move, slowest 123 ms

### greedy vs random, free stove (100 games)

- opener wins **50.0% ±9.8**, second 50.0%, shared wins 0.0%, decided by rows 0.0%
- greedy beats random: **100.0% ±0.0** (0.0% the other way); mean score 70.4 : 0.9
- rounds: mean 5.08; 5: 96.0%, 6: 2.0%, 8: 2.0%
- final score: winner mean 70.4 (10-90%: 58-86), loser mean 0.9 (0-3); margin median 70, within 5 points 0.0%
- per player: 43.2 from tiles, -13.2 for shards, +5.7 bonus (rows 0.91, columns 0.42, kinds 0.09); 12.8 tiles on the stove
- picks per game 52.8 (about 22 min at 25 s a pick); straight to the shards 25.3% of picks; tiles broken per player 15.3, past the last slot 1.22; bag refilled 0.04 times a game
- free stove: 22.9 column choices a game, 0.060 shelves a game fell to the shards for lack of a column

