# «Велика планірка»: balance

Numbers from `scripts/balance.ts` (`npm run sim`), run on the card set and `RULES` committed with this file: 1000 full games per series through the real engine and the real per-seat views, seeded. The raw output is `docs/balance-run.txt`, the machine-readable summary `docs/balance.json`.

Run it: `npm run sim` (1000 games per series with the experiments, about 8 minutes), or `npx tsx scripts/balance.ts 300` for a quick look. `--exp` adds the manager variants, `--json` rewrites `balance.json`.

## Targets and results

| Target | Result |
|---|---|
| seat balance near 50% | manager mirror: seat 0 **50.3%**, seat 1 49.7%. Intern mirror: 49.4% / 50.6%. No drawn games. |
| skill matters | manager beats intern **95%**; manager beats assistant **80%**; assistant beats intern **78%** |
| length 8-12 rounds | manager mirror: mean **8.9**, median 9, 10th-90th percentile 7-11. Intern mirror: mean 9.9, 8-12. Shortest 6, the cap of 14 reached in 0.6% |
| no department or card auto-wins | every employee seen on at least 10% of final boards wins 40-62% of those games; every deck card 36-56%; see below |
| initiative is not decisive | the side that attacks first wins 58.7% of decided battles in the mirror. Initiative goes to the bigger office, so this is mostly the bigger office winning; with equal sizes it is a coin |

## How long a game is

| Rounds | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 |
|---|---|---|---|---|---|---|---|---|---|
| manager mirror | 5.1% | 13.8% | 24.2% | 22.2% | 19.9% | 10.6% | 3.2% | 0.4% | 0.6% |
| intern mirror | 0.1% | 4.3% | 14.3% | 21.9% | 24.6% | 20.4% | 7.9% | 4.2% | 2.3% |

Two people play between these two lines. With 1-2.5 minutes of hiring and a 15-25 second battle per round that is 20-30 minutes.

Why budget 40: with 30 the manager mirror ended after 7.7 rounds on average (too many games of 6-7 rounds), with 45 after 9.3 with a long tail at the cap. 40 gives 8.9.

## The curve (manager mirror, averages)

| Round | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| coins at round start | 5.5 | 6.0 | 7.6 | 8.0 | 9.3 | 9.8 | 11.1 | 10.7 | 10.9 | 10.8 | 10.8 | 10.7 |
| employees at ready | 1.1 | 1.5 | 3.3 | 4.3 | 6.7 | 6.9 | 7.0 | 7.0 | 7.0 | 6.9 | 7.0 | 7.0 |
| floor at ready | 1.0 | 1.9 | 2.0 | 3.0 | 3.0 | 4.0 | 4.0 | 5.0 | 5.0 | 5.0 | 5.0 | 5.0 |
| damage of a lost battle | 1.5 | 2.6 | 4.1 | 5.4 | 6.8 | 8.5 | 10.3 | 11.5 | 12.6 | 14.5 | 15.0 | 14.8 |
| drawn battles | 27% | 21% | 14% | 14% | 11% | 11% | 10% | 11% | 11% | 9% | 8% | 17% |

- The stipend is 2, 2, 3, 3, 4, 4, 5, 5… The rest of the coins is the hand: about 3.5 from the starting deck, 5-6 from a tended one. An earlier stipend of 1-6 made deck cards a net loss for the bot (a bot that never bought a card won 67% against one that did). With the flatter stipend and cheaper cards the deck carries the growth.
- The office is full from round 5-6. Rounds 6+ are about replacing floor-1 people, triples and order.
- A quarter of round-1 battles are draws (one hire each, they trade). A draw costs nothing, so the first rounds are gentle on purpose.
- Golden employees: 1.55 per player per game.

## What skill is worth

A manager with one habit changed against the standard manager, 1000 games each, both seats, same seeds. 50% = the habit does not matter.

| Variant | Wins |
|---|---|
| never sells an employee | 9.7% |
| never uses the shredder | 28.0% |
| never buys deck cards | 37.3% |
| stays on floor 3 | 39.1% |
| lets the deck grow to 22 cards | 42.8% |
| floors one round later (3, 5, 7, 9) | 43.0% |
| never reorders the board | 43.7% |
| deck up to 14 cards (standard: 11) | 48.5% |
| no economy card before staff in rounds 1-3 | 48.7% |
| floors one round earlier (1, 3, 5, 7) | 50.2% |

Reading it:
- Replacing weak staff is the main skill, as in every autobattler.
- The deck layer is real: buying no cards loses, hoarding cards loses, and the shredder is worth more than any single card. A lean deck that shows its good cards often is right, which is the deckbuilder's classic lesson.
- Order is worth about 6 points. It is not the main lever, but it is there. Erin, Gabe, Holly, Oscar, Roy, Jan and Stanley care about neighbours or edges, so a human who reads the cards gets more from order than the bot's heuristic does.
- The floor schedule is forgiving by a round in the early direction and costs when late.

## Employees

Win rate of the games in which the employee was on the player's final board, and how often that happened (manager mirror, 2000 final boards; 50% is neutral). Rows under about 5% share are noise.

| Floor | Employee: win rate (share) |
|---|---|
| 1 | Тобі 45.9% (25.8%), Мередіт 50.2% (11.3%), Рой 47.0% (8.3%), Стенлі 48.3% (7.2%), Оскар 67.6% (1.9%), Філліс 65.4% (1.3%), Пем 64.3% (0.7%), Раян-стажер — (0.3%) |
| 2 | Гейб 54.3% (18.5%), Ерін 54.7% (14.4%), Енді 48.4% (12.7%), Лонні 40.5% (10.0%), Джим 49.3% (7.2%), Крід 47.5% (5.9%), Келлі 39.8% (5.4%), Джен 64.5% (3.8%), Кевін 71.8% (1.9%) |
| 3 | Голлі 51.9% (36.1%), Пекер 50.6% (20.4%), Дерріл 50.9% (18.9%), Двайт 55.4% (15.8%), Девід Воллес 48.1% (11.6%), Боб Венс 56.7% (10.8%), Чарльз 54.9% (8.8%), Анджела 54.8% (6.8%), Моуз 49.1% (5.5%), Раян із корпорації 54.5% (3.3%) |
| 4 | Карен 49.1% (52.8%), навантажувач 42.5% (28.0%), Тюремний Майк 54.0% (16.3%), Кевін за стійкою 41.4% (15.3%), Гайд 59.5% (10.3%), Пем-художниця 50.0% (4.6%) |
| 5 | Скарн 50.6% (49.5%), Майкл 61.2% (45.5%), Роберт 52.7% (23.6%), Двайт-менеджер 55.3% (20.6%), Чед 61.7% (13.3%), Джо 55.4% (12.9%) |

- Floor-1 and floor-2 people are rarely on a final board; they do their work early and get replaced. That is why their rows are thin.
- **Майкл** (61% on 45% of boards) is the best employee in the game. He is on floor 5, costs a late floor and needs a mixed office, so this is where he should be: the boss is the prize, not an auto-win. He was 69% on floor 4 and was moved up.
- The bot likes **Карен** and **Скарн** (half of all final boards) because it values «понаднормові»; both sit at 49-51%, so they are fair, not weak.

Changes made during tuning, for the record: Оскар 2/3 → 1/3; Майкл floor 4 → 5; Девід Воллес floor 4 (+2 coins) → floor 3 (+1); Анджела and Джо summon on «звільнення» instead of at the start (a full office had no seat for the cat or the dogs); the forklift went from "3 to all enemies" (65% on 41% of boards) back to "2 to everyone, own side too"; Чарльз +2/+2 → +2/+1 per sale; Кевін 2/4 → 2/3; Тюремний Майк 5/5 → 4/5; Тобі, Голлі, Мередіт, Моуз, Крід, Карен, Дерріл, Келлі, Раян із корпорації got a point or two of stats; Ерін, Рой and Стенлі got positional abilities.

## Departments

Win rate with three or more of a department on the final board (share of final boards):

| Продажі | Бухгалтерія | Керівництво | Склад | HR | Рецепція | Інші |
|---|---|---|---|---|---|---|
| 47.0% (22.6%) | 66.7% (0.9%) | 66.1% (13.6%) | 32.5% (5.8%) | 47.5% (9.1%) | — (0.3%) | 41.7% (11.4%) |

- Departments in this game are a light layer (the «Свої» line needs one member, a handful of abilities count members). Nobody wins by going all-in on one department, and that is intended: with 7 seats and 7 departments a mixed office is the norm, and Майкл rewards it.
- Керівництво looks strong because its three floor-5 members are simply good late-game employees; three of them means the player reached floor 5 early.
- Бухгалтерія and Рецепція have three members each, so "three or more" is rare by construction.

## Deck cards

Win rate of the players who bought the card at least once (share who did), manager mirror:

| Card | Win (share) | Card | Win (share) |
|---|---|---|---|
| Великий клієнт | 56.3% (19.4%) | Корпоратив | 49.2% (19.5%) |
| Накладна зі складу | 53.9% (22.4%) | Усі в конференц-залу | 49.0% (23.6%) |
| Квартальний звіт | 53.4% (42.1%) | Премія | 48.1% (39.9%) |
| Пожежна тривога | 52.0% (18.9%) | Довідка від лікаря | 47.4% (23.5%) |
| День кренделів | 51.7% (17.2%) | Тренінг із продажів | 47.5% (14.8%) |
| Статуетка «Данді» | 50.5% (14.7%) | Каса дрібних витрат | 47.3% (43.0%) |
| Сповіщення звідусіль | 49.9% (34.4%) | Скарга в HR | 45.9% (9.8%) |
| | | Нагадую про звіт | 43.5% (4.3%) |
| | | Дедлайн | 36.5% (8.9%) |

Each card was also tested alone (a manager that buys only that card, against the standard one) before the last cost pass: all sixteen landed between 46% and 62%; «Корпоратив» (62%) was cut from +2/+1 to +1/+1, and the three weakest events («Нагадую про звіт», «Скарга в HR», «Дедлайн») and «Пожежна тривога» got «+1 монета» so they are never a dead draw.

## Known soft spots (for a later pass, not for the builders)

- «Дедлайн» is the weakest card (36% on 9%). A fix would be +2 attack in the base text.
- Склад as a department is under the others (Лонні 40%, the forklift 42%). The forklift hurts its own side by design; Лонні's pallet could be 0/6.
- Келлі (40%) only pays off with a card-heavy deck, which the lean-deck result argues against. She is a fun build-around more than a strong hire.
- Кевін за барною стійкою (41%) needs three or more «звільнення» employees; the bot does not build around him.
- The intern is a pushover for anyone who has played twice. That is what the assistant is for.
- The bots do not model the opponent's deck events and never play around «Скарга в HR».

These are all inside the "no auto-wins" target; they are about the weak end, where a human will simply not pick the card.

## Bots

| Pairing (1000 games) | Result | Mean rounds |
|---|---|---|
| manager vs manager | 50.3% / 49.7% | 8.9 |
| intern vs intern | 49.4% / 50.6% | 9.9 |
| manager (seat 0) vs intern | 95.0% | 8.3 |
| intern vs manager (seat 1) | 95.7% for the manager | 8.2 |
| assistant vs intern | 78.3% | 9.4 |
| manager (seat 0) vs assistant | 81.0% | 8.8 |
| assistant vs manager (seat 1) | 79.5% for the manager | 8.9 |

No bot turn got stuck (the sim forces «ready» after 150 intents and reports it; the count was 0 in every series).

## Checks run with the sim

A separate pass over 150 games (1275 battles) confirmed: every battle log replays to the recorded final boards without the engine; the pool invariant holds after every intent; no intent of one seat except `ready` changes the other seat's view; `applyIntent` does not mutate its input. The longest battle log had 140 events, the average 50; the largest view was 9.3 KB.
