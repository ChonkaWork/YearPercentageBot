# «Два вогнища»: sim report

Rules: {"rowStart":4,"rowMax":8,"homeMax":10,"callBase":2,"flips":1,"openTasks":3,"logKeep":120}. 4000 games per pairing (mixed pairings play each deal 4 times). All 64 cards are checked after every intent.

### strong against strong (4000 games)

- first mover wins **50.4% ±1.5**; decided by people at the fire 4.0%, by moving second 1.0%
- leader after half of the turns wins **64.9% ±1.6** (level at half-time in 10.8%); the lead changes hands 2.83 times a game, never in 16.4%
- turns 37.5 (10-90%: 36-40), extra looks in 61.4% of turns; about **21 min** (20-22) at 30 s a turn and 6 s a look
- score: winner 30.6 (24-37), loser 24.5 (17-32); margin median 5, within 5 points 52.4%
- jobs done 10.6 a game (6-14); a doable job is left undone in 37.5% of the turns that could do one
- the job pile runs out in 0.1% of games; turns with fewer than three open jobs 0.0%, with none 0.0%
- a call brings 1.82 people (one 34.6%, two 52.0%, three 10.7%, four or more 2.7%); lures 3.76 a game; forced passes in all these games: 0
- on the path 7.0 cards at the moment of a move, at the mover's fire 5.8 people (peak of the game 10.0); walked back from a full fire 4.78 a game, left the game 40.1
- a turn leaves the opponent something they can finish at once in 39.0% of turns
- win share of the player whose most-held craft was: r1 47.1% (1871), r2 53.8% (1392), r3 46.9% (1869), r4 52.3% (1372), r5 51.8% (1496)
- share of calls: r1 24.3%, r2 20.1%, r3 20.7%, r4 16.2%, r5 18.6%; share of the points earned: r1 24.1%, r2 20.8%, r3 20.6%, r4 15.4%, r5 19.1%
- how often an open job gets done: t01(3) 87%, t02(3) 82%, t03(3) 83%, t04(3) 78%, t05(3) 81%, t17(3) 82%, t18(3) 80%, t06(5) 79%, t07(5) 78%, t08(5) 79%, t09(5) 73%, t10(5) 84%, t19(5) 80%, t11(7) 80%, t12(7) 73%, t13(7) 72%, t14(7) 69%, t20(7) 78%, t15(10) 71%, t16(10) 70%
- strong bot: 0.59 ms a decision, slowest 25 ms

### greedy against greedy (4000 games)

- first mover wins **53.1% ±1.5**; decided by people at the fire 2.1%, by moving second 2.5%
- leader after half of the turns wins **65.8% ±1.5** (level at half-time in 6.3%); the lead changes hands 4.56 times a game, never in 6.6%
- turns 54.9 (10-90%: 52-58), extra looks in 10.3% of turns; about **28 min** (27-29) at 30 s a turn and 6 s a look
- score: winner 50.7 (41-58), loser 42.2 (32-50); margin median 7, within 5 points 39.3%
- jobs done 17.9 a game (10-20); a doable job is left undone in 0.0% of the turns that could do one
- the job pile runs out in 81.7% of games; turns with fewer than three open jobs 10.6%, with none 1.4%
- a call brings 2.07 people (one 14.1%, two 67.7%, three 15.3%, four or more 3.0%); lures 0.78 a game; forced passes in all these games: 0
- on the path 6.4 cards at the moment of a move, at the mover's fire 6.1 people (peak of the game 10.0); walked back from a full fire 21.73 a game, left the game 39.1
- a turn leaves the opponent something they can finish at once in 20.2% of turns
- win share of the player whose most-held craft was: r1 47.8% (3136), r2 52.3% (2096), r3 49.1% (1258), r4 52.4% (839), r5 51.7% (671)
- share of calls: r1 28.2%, r2 23.2%, r3 19.5%, r4 14.3%, r5 14.9%; share of the points earned: r1 25.3%, r2 22.2%, r3 20.0%, r4 14.8%, r5 17.7%
- how often an open job gets done: t01(3) 100%, t02(3) 99%, t03(3) 97%, t04(3) 95%, t05(3) 96%, t17(3) 98%, t18(3) 97%, t06(5) 98%, t07(5) 96%, t08(5) 93%, t09(5) 85%, t10(5) 99%, t19(5) 97%, t11(7) 98%, t12(7) 98%, t13(7) 84%, t14(7) 54%, t20(7) 92%, t15(10) 77%, t16(10) 95%

### strong against greedy (4000 games)

- first mover wins **49.6% ±1.5**; decided by people at the fire 0.5%, by moving second 0.2%
- strong beats greedy: **98.0% ±0.4**; mean score 47.5 : 29.4
- leader after half of the turns wins **81.3% ±1.2** (level at half-time in 4.8%); the lead changes hands 2.18 times a game, never in 28.1%
- turns 46.3 (10-90%: 44-48), extra looks in 30.7% of turns; about **25 min** (24-25) at 30 s a turn and 6 s a look
- score: winner 47.6 (40-55), loser 29.3 (18-40); margin median 18, within 5 points 8.6%
- jobs done 14.6 a game (10-18); a doable job is left undone in 28.2% of the turns that could do one
- the job pile runs out in 20.8% of games; turns with fewer than three open jobs 0.3%, with none 0.0%
- a call brings 2.06 people (one 19.2%, two 59.9%, three 16.7%, four or more 4.2%); lures 2.86 a game; forced passes in all these games: 2
- on the path 6.5 cards at the moment of a move, at the mover's fire 6.1 people (peak of the game 10.0); walked back from a full fire 16.66 a game, left the game 41.2
- a turn leaves the opponent something they can finish at once in 36.1% of turns
- win share of the player whose most-held craft was: r1 32.3% (2356), r2 43.3% (1760), r3 48.7% (1486), r4 64.7% (1054), r5 79.8% (1344)
- share of calls: r1 27.0%, r2 21.3%, r3 20.1%, r4 15.1%, r5 16.4%; share of the points earned: r1 24.9%, r2 21.3%, r3 20.2%, r4 15.1%, r5 18.4%
- how often an open job gets done: t01(3) 95%, t02(3) 88%, t03(3) 85%, t04(3) 82%, t05(3) 88%, t17(3) 88%, t18(3) 82%, t06(5) 89%, t07(5) 84%, t08(5) 81%, t09(5) 71%, t10(5) 92%, t19(5) 86%, t11(7) 89%, t12(7) 85%, t13(7) 76%, t14(7) 65%, t20(7) 81%, t15(10) 81%, t16(10) 83%
- strong bot: 0.62 ms a decision, slowest 8 ms

### greedy against random (4000 games)

- first mover wins **50.8% ±1.5**; decided by people at the fire 0.9%, by moving second 0.1%
- greedy beats random: **91.9% ±0.8**; mean score 47.8 : 30.5
- leader after half of the turns wins **88.4% ±1.0** (level at half-time in 1.7%); the lead changes hands 1.66 times a game, never in 43.4%
- turns 54.4 (10-90%: 52-56), extra looks in 11.3% of turns; about **28 min** (27-29) at 30 s a turn and 6 s a look
- score: winner 48.3 (35-60), loser 30.0 (18-41); margin median 18, within 5 points 12.9%
- jobs done 15.3 a game (8-19); a doable job is left undone in 24.9% of the turns that could do one
- the job pile runs out in 37.4% of games; turns with fewer than three open jobs 1.5%, with none 0.0%
- a call brings 1.93 people (one 28.0%, two 54.4%, three 14.3%, four or more 3.2%); lures 2.85 a game; forced passes in all these games: 0
- on the path 6.5 cards at the moment of a move, at the mover's fire 6.4 people (peak of the game 10.0); walked back from a full fire 21.54 a game, left the game 38.3
- a turn leaves the opponent something they can finish at once in 36.5% of turns
- win share of the player whose most-held craft was: r1 69.0% (2516), r2 52.5% (1812), r3 45.7% (1434), r4 31.2% (1206), r5 27.1% (1032)
- share of calls: r1 25.7%, r2 22.2%, r3 19.7%, r4 15.7%, r5 16.7%; share of the points earned: r1 25.5%, r2 22.4%, r3 19.8%, r4 14.5%, r5 17.9%
- how often an open job gets done: t01(3) 97%, t02(3) 94%, t03(3) 92%, t04(3) 90%, t05(3) 92%, t17(3) 94%, t18(3) 92%, t06(5) 91%, t07(5) 88%, t08(5) 86%, t09(5) 78%, t10(5) 95%, t19(5) 91%, t11(7) 90%, t12(7) 88%, t13(7) 70%, t14(7) 56%, t20(7) 82%, t15(10) 58%, t16(10) 83%

