# Balance: what was measured

Everything here comes from `scripts/balance.ts` (`npm run sim`): two partner bots play whole nights with the real engine and see only what a phone sees. After every intent the script checks that no card was lost and that the state could be saved. **No person has played yet.** Where a number is a guess it says so.

± is the 95 % margin of the sample. All six pairs of caretakers take turns, both seats open equally often, the runs of the sections used different deals (`--base`), and the numbers were tuned on others. One exception to know about: a first run on the deals of the main table, with an earlier setting, showed the weak pair of section 6 and led to the last change; the tuning after it was again done on other deals.

## 1. Who plays

| Name | How it plays | What it stands for |
|---|---|---|
| **partner** (`BOT`) | finishes what it has begun, looks one or two turns ahead, tosses and buys sensibly | the partner on the phone, and the **two sensible players** the targets are set for |
| sharp (`SHARP`) | the strongest weights a search over all nights found | an upper bound: two people who see everything. It also gives the hints of night 1 |
| guide | does what the hint line of night 1 says, to the letter, never tosses | beginners who follow the hints |
| thumb | plays everything, finishes the exhibit it can finish, else helps the hall with the most disorder, buys the dearest card, never tosses | people who play by simple rules and do not look ahead |
| noToss, noBuy | the partner without tossing / without the storeroom | is the rule worth anything? |
| greedy, random | greedy: strength where the least is missing, the dearest card, never tosses; random: any legal move | a lower bound |

The targets are set for the partner and not for sharp on purpose: if sharp won night 1 in 80 % of the games, people who have never played would hardly win it at all, and being easy to learn is the first requirement. The price: a couple that plays very well will find the first nights easy and has «Ревізія».

## 2. The targets

| Night | Екскурсія (1500 games each) | **Чергування (3000 each)** | Ревізія (1500 each) |
|---|---|---|---|
| 1 | 93.9% ± 1.2 | **80.2% ± 1.4** | 62.7% ± 2.4 |
| 2 | 97.0% ± 0.9 | **74.6% ± 1.6** | 62.4% ± 2.5 |
| 3 | 91.1% ± 1.4 | **70.3% ± 1.6** | 58.0% ± 2.5 |
| 4 | 85.2% ± 1.8 | **64.4% ± 1.7** | 59.7% ± 2.5 |
| 5 | 83.1% ± 1.9 | **55.9% ± 1.8** | 47.3% ± 2.5 |
| 6 | 77.8% ± 2.1 | **50.0% ± 1.8** | 26.3% ± 2.2 |

| Target | Measured | |
|---|---|---|
| Чергування, night 1 about 80 % | 80.2 % ± 1.4 | met |
| falling smoothly to about 50 % on night 6 | 80, 75, 70, 64, 56, 50 | met; steps of 4 to 9 points |
| Екскурсія, night 1 about 95 % | 93.9 % ± 1.2 | met, at the lower edge |
| Ревізія clearly harder, above 20 % | 9 to 24 points below Чергування except night 4 (5 points); lowest 26.3 % ± 2.2 | met; night 4 is only a little harder |

Small blemishes: on Екскурсія night 2 is a little easier than night 1 (97 against 94), and on Ревізія nights 1 and 2, and nights 3 and 4, do not differ beyond the margin.

## 3. How long a night takes

A turn is one caretaker's. **The minutes are an estimate from guessed seconds:** 10 to look at the table, 3 to play all plain cards, 5 for a card with a choice, 3 for strength on an exhibit, 9 for a purchase, 7 for a toss, 3 to end the turn, 3 for the night event and 2 for each thing the museum does, 60 for setup and intro, and 10 more in every turn of night 1 (4 later) to read what is new. Couples who talk a lot will need longer.

| Night | Turns (10-90 %) | Minutes (10-90 %) | Minutes of the won nights | Stars 3 / 2 / 1 of the wins | Tosses | Purchases | Dozing off |
|---|---|---|---|---|---|---|---|
| 1 | 26.1 (21-30) | 20 (16-23) | 21 | 22% / 46% / 32% | 0.0 | 11.2 | 0.00 |
| 2 | 29.2 (22-35) | 22 (17-27) | 24 | 11% / 42% / 47% | 28.2 | 12.9 | 0.00 |
| 3 | 26.6 (18-34) | 21 (15-27) | 23 | 20% / 37% / 43% | 25.9 | 15.0 | 0.00 |
| 4 | 28.3 (17-37) | 23 (14-29) | 26 | 27% / 39% / 34% | 27.5 | 16.8 | 2.79 |
| 5 | 27.0 (16-37) | 21 (13-29) | 26 | 56% / 27% / 17% | 26.0 | 16.5 | 2.00 |
| 6 | 22.3 (13-32) | 18 (11-26) | 23 | 47% / 33% / 21% | 21.5 | 13.5 | 1.81 |

The other levels, minutes (10-90 %) and minutes of the won nights:

| Night | Minutes | Won ones |
|---|---|---|
| 1 Екскурсія | 17 (14-19) | 17 |
| 2 Екскурсія | 20 (17-24) | 20 |
| 3 Екскурсія | 20 (17-24) | 21 |
| 4 Екскурсія | 22 (18-27) | 23 |
| 5 Екскурсія | 22 (16-27) | 23 |
| 6 Екскурсія | 18 (12-24) | 20 |
| 1 Ревізія | 21 (16-26) | 23 |
| 2 Ревізія | 23 (16-29) | 26 |
| 3 Ревізія | 21 (11-28) | 25 |
| 4 Ревізія | 22 (10-31) | 27 |
| 5 Ревізія | 20 (9-30) | 27 |
| 6 Ревізія | 16 (9-27) | 26 |

**Target 20 to 30 minutes: met on average on nights 1 to 5 (20 to 23), just missed on night 6 (18)**, because half of these nights end early with a loss; the won ones take 21 to 26 minutes. On Екскурсія night 1 takes about 17 minutes, below the target. Nine of ten nights end within 31 minutes, on every level. Since every second is a guess, real evenings may be off by a third either way; the number of turns is exact.

A night cannot be dragged out: the second deck of events is louder, and from turn 43 on every hall gets 1 disorder more every turn.

## 4. Is a loss seen coming?

The disorder of the hall that fell, one and two turns earlier; whether the table had shown it as in danger before the phase that ended the night (`forecast(view).risk > 0`); how often the hall was at half of the limit or below before that phase.

Чергування:

| Night | Losses | One turn before (10 / 50 %) | Two turns before | Shown before | From half or less | Turns with a warning (median) | Turn of the loss (10-90 %) |
|---|---|---|---|---|---|---|---|
| 1 | 594 | 8 / 9 | 7 / 7 | 100% | 0% | 1 | 18-25 |
| 2 | 763 | 8 / 9 | 6 / 7 | 100% | 0% | 1 | 18-30 |
| 3 | 890 | 7 / 9 | 6 / 7 | 100% | 0% | 1 | 15-25 |
| 4 | 1067 | 7 / 8 | 6 / 7 | 100% | 0% | 1 | 15-26 |
| 5 | 1322 | 7 / 8 | 6 / 7 | 100% | 0% | 1 | 14-24 |
| 6 | 1500 | 7 / 8 | 6 / 7 | 100% | 0% | 1 | 11-21 |

Ревізія (limit 9):

| Night | Losses | One turn before (10 / 50 %) | Two turns before | Shown before | From half or less | Turns with a warning (median) | Turn of the loss (10-90 %) |
|---|---|---|---|---|---|---|---|
| 1 | 560 | 7 / 8 | 6 / 6 | 100% | 0% | 1 | 18-26 |
| 2 | 564 | 7 / 8 | 5 / 6 | 100% | 0% | 1 | 19-32 |
| 3 | 630 | 6 / 8 | 5 / 6 | 100% | 0% | 1 | 9-27 |
| 4 | 604 | 6 / 7 | 5 / 6 | 100% | 0% | 1 | 8-30 |
| 5 | 790 | 6 / 7 | 5 / 6 | 100% | 0% | 1 | 9-24 |
| 6 | 1106 | 6 / 7 | 5 / 6 | 100% | 1% | 1 | 9-21 |

**No loss came unseen:** in every one of the 11,468 lost nights on the three levels the table had shown the hall in danger before the museum moved. In nine of ten lost nights the hall stood at 7 of 10 or more one turn earlier (Ревізія: 6 of 9), and from half or less it fell in at most 1 % of them. The soft spot is the time to react: the median is **one** turn with a warning, so the forecast of the plan (4.5) must be impossible to overlook.

## 5. Other ways to play

Чергування, 1000 games per number (margin about ± 3).

| Night | sharp | guide | noToss | thumb | noBuy | greedy |
|---|---|---|---|---|---|---|
| 1 | 97.9% ± 0.9 | 98.0% ± 0.9 | 80.4% ± 2.5 | 36.0% ± 3.0 | 0.3% ± 0.3 | 5.0% ± 1.4 |
| 2 | 96.6% ± 1.1 | 57.7% ± 3.1 | 43.4% ± 3.1 | 15.8% ± 2.3 | 0.0% ± 0.0 | 2.4% ± 0.9 |
| 3 | 81.3% ± 2.4 | 41.8% ± 3.1 | 37.7% ± 3.0 | 1.5% ± 0.8 | 0.0% ± 0.0 | 0.2% ± 0.3 |
| 4 | 76.6% ± 2.6 | 38.2% ± 3.0 | 34.3% ± 2.9 | 1.5% ± 0.8 | 0.0% ± 0.0 | 0.2% ± 0.3 |
| 5 | 67.5% ± 2.9 | 34.9% ± 3.0 | 26.3% ± 2.7 | 4.2% ± 1.2 | 0.6% ± 0.5 | 1.3% ± 0.7 |
| 6 | 60.9% ± 3.0 | 25.4% ± 2.7 | 15.4% ± 2.2 | 2.3% ± 0.9 | 0.1% ± 0.2 | 0.6% ± 0.5 |

random: night 1: 0.0% ±0.0 of 200, night 3: 0.0% ±0.0 of 200.

- **Following the hints of night 1 to the letter wins it almost always** (98 %), and it is less and less enough from night 2 on (58 % down to 25 %). That is the intended curve of learning.
- People who ignore the hints and play by simple rules lose night 1 in about two of three games. For them there is Екскурсія, and the plan shows the hints by default.
- **The storeroom is the game:** without buying almost nothing is won (0.6 % at best). **Tossing matters:** without it 30 to 35 points are lost on every night from 2 to 6 (night 1 has no tossing, its number is only another sample).
- The upper bound of sharp is 11 to 22 points above the partner: there is something left to learn.

## 6. Caretakers

Чергування, 500 games per number.

| Night | Гнат + Мар'яна | Гнат + Стефа | Гнат + Тимко | Мар'яна + Стефа | Мар'яна + Тимко | Стефа + Тимко |
|---|---|---|---|---|---|---|
| 1 | 75.8% ±3.8 | 80.0% ±3.5 | 79.0% ±3.6 | 83.6% ±3.2 | 81.0% ±3.4 | 81.8% ±3.4 |
| 2 | 73.6% ±3.9 | 76.8% ±3.7 | 77.2% ±3.7 | 77.6% ±3.7 | 68.0% ±4.1 | 74.2% ±3.8 |
| 3 | 52.6% ±4.4 | 72.4% ±3.9 | 70.0% ±4.0 | 73.2% ±3.9 | 73.4% ±3.9 | 80.4% ±3.5 |
| 4 | 56.6% ±4.3 | 56.6% ±4.3 | 62.0% ±4.3 | 71.2% ±4.0 | 64.4% ±4.2 | 75.8% ±3.8 |
| 5 | 45.6% ±4.4 | 50.0% ±4.4 | 50.4% ±4.4 | 63.4% ±4.2 | 59.0% ±4.3 | 67.2% ±4.1 |
| 6 | 41.6% ±4.3 | 45.4% ±4.4 | 58.0% ±4.3 | 48.0% ±4.4 | 48.2% ±4.4 | 58.8% ±4.3 |

**No pair is hopeless:** the weakest wins night 6 in 42 % of the games, the strongest in 59 %. On night 3 the distance is largest (53 to 80 %). Гнат with Мар'яна is the weakest pair from night 3 on (level with Гнат and Стефа on night 4): neither of them tidies. Мар'яна's discount was raised from 1 to 2 because of this pair; before, it won night 6 in 32 %. Two people who want it easy take Стефа and Тимко.

## 7. The storeroom

For every card: how the partner does when it chooses freely, when it **never** buys the card, and when it **always** buys it as soon as it can pay. 1000 games per number, the same deals in a row. A card would be «always right» if always buying it were clearly better than choosing, and «never right» if never buying it were.

| Night | Card | Cost | Chooses | Never | Always | Bought when it could be paid |
|---|---|---|---|---|---|---|
| 1 | gloves | 3 | 80.8% ±2.4 | 72.6% ±2.8 | 77.3% ±2.6 | 54% |
| 1 | broom | 4 | 80.8% ±2.4 | 76.0% ±2.6 | 79.5% ±2.5 | 56% |
| 1 | tickets | 3 | 80.8% ±2.4 | 66.9% ±2.9 | 78.3% ±2.6 | 58% |
| 1 | dustpan | 4 | 80.8% ±2.4 | 74.5% ±2.7 | 78.6% ±2.5 | 35% |
| 1 | lamp | 5 | 80.8% ±2.4 | 79.4% ±2.5 | 80.0% ±2.5 | 59% |
| 1 | keys | 4 | 80.8% ±2.4 | 72.2% ±2.8 | 79.1% ±2.5 | 71% |
| 1 | vacuum | 5 | 80.8% ±2.4 | 77.7% ±2.6 | 80.6% ±2.5 | 48% |
| 1 | ladder | 5 | 80.8% ±2.4 | 76.5% ±2.6 | 79.5% ±2.5 | 74% |
| 1 | donation | 3 | 80.8% ±2.4 | 70.2% ±2.8 | 80.0% ±2.5 | 25% |
| 1 | sign | 6 | 80.8% ±2.4 | 77.8% ±2.6 | 80.7% ±2.4 | 84% |
| 3 | gloves | 3 | 70.6% ±2.8 | 67.9% ±2.9 | 69.5% ±2.9 | 46% |
| 3 | broom | 4 | 70.6% ±2.8 | 69.1% ±2.9 | 70.0% ±2.8 | 58% |
| 3 | tickets | 3 | 70.6% ±2.8 | 61.5% ±3.0 | 69.9% ±2.8 | 74% |
| 3 | dustpan | 4 | 70.6% ±2.8 | 64.0% ±3.0 | 71.3% ±2.8 | 51% |
| 3 | lamp | 5 | 70.6% ±2.8 | 69.0% ±2.9 | 70.2% ±2.8 | 86% |
| 3 | keys | 4 | 70.6% ±2.8 | 65.5% ±2.9 | 70.6% ±2.8 | 90% |
| 3 | vacuum | 5 | 70.6% ±2.8 | 62.4% ±3.0 | 73.3% ±2.7 | 70% |
| 3 | ladder | 5 | 70.6% ±2.8 | 70.5% ±2.8 | 71.2% ±2.8 | 83% |
| 3 | donation | 3 | 70.6% ±2.8 | 71.5% ±2.8 | 69.8% ±2.8 | 21% |
| 3 | sign | 6 | 70.6% ±2.8 | 67.5% ±2.9 | 70.7% ±2.8 | 89% |
| 3 | radio | 3 | 70.6% ±2.8 | 65.8% ±2.9 | 67.6% ±2.9 | 64% |
| 3 | sandwich | 3 | 70.6% ±2.8 | 71.7% ±2.8 | 65.4% ±2.9 | 12% |
| 3 | note | 5 | 70.6% ±2.8 | 70.8% ±2.8 | 70.6% ±2.8 | 69% |
| 3 | knife | 4 | 70.6% ±2.8 | 65.9% ±2.9 | 67.5% ±2.9 | 68% |
| 3 | ledger | 2 | 70.6% ±2.8 | 65.1% ±3.0 | 70.0% ±2.8 | 35% |
| 5 | gloves | 3 | 55.3% ±3.1 | 52.1% ±3.1 | 55.2% ±3.1 | 52% |
| 5 | broom | 4 | 55.3% ±3.1 | 53.9% ±3.1 | 54.1% ±3.1 | 66% |
| 5 | tickets | 3 | 55.3% ±3.1 | 48.6% ±3.1 | 54.3% ±3.1 | 74% |
| 5 | dustpan | 4 | 55.3% ±3.1 | 51.6% ±3.1 | 55.2% ±3.1 | 56% |
| 5 | lamp | 5 | 55.3% ±3.1 | 53.6% ±3.1 | 53.4% ±3.1 | 86% |
| 5 | keys | 4 | 55.3% ±3.1 | 52.7% ±3.1 | 54.6% ±3.1 | 88% |
| 5 | vacuum | 5 | 55.3% ±3.1 | 51.5% ±3.1 | 56.5% ±3.1 | 75% |
| 5 | ladder | 5 | 55.3% ±3.1 | 51.4% ±3.1 | 55.5% ±3.1 | 88% |
| 5 | donation | 3 | 55.3% ±3.1 | 54.2% ±3.1 | 53.6% ±3.1 | 24% |
| 5 | sign | 6 | 55.3% ±3.1 | 52.5% ±3.1 | 55.2% ±3.1 | 92% |
| 5 | radio | 3 | 55.3% ±3.1 | 51.1% ±3.1 | 54.4% ±3.1 | 70% |
| 5 | sandwich | 3 | 55.3% ±3.1 | 54.3% ±3.1 | 54.2% ±3.1 | 19% |
| 5 | note | 5 | 55.3% ±3.1 | 54.8% ±3.1 | 54.8% ±3.1 | 74% |
| 5 | knife | 4 | 55.3% ±3.1 | 53.8% ±3.1 | 52.2% ±3.1 | 68% |
| 5 | ledger | 2 | 55.3% ±3.1 | 51.2% ±3.1 | 54.3% ±3.1 | 35% |
| 5 | tea | 3 | 55.3% ±3.1 | 51.1% ±3.1 | 53.7% ±3.1 | 64% |
| 5 | coffee | 4 | 55.3% ±3.1 | 55.6% ±3.1 | 54.5% ±3.1 | 37% |
| 5 | cat | 7 | 55.3% ±3.1 | 47.2% ±3.1 | 56.1% ±3.1 | 90% |
| 5 | piggy | 4 | 55.3% ±3.1 | 53.3% ±3.1 | 54.0% ±3.1 | 68% |
| 5 | record | 5 | 55.3% ±3.1 | 54.1% ±3.1 | 55.7% ±3.1 | 85% |

How often a card is bought at a moment when it could be paid (nights 1 to 6), and how many of those that lay open were taken in the end (nights 1 to 6):

| Card | 1 | 2 | 3 | 4 | 5 | 6 | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| gloves | 54% | 53% | 48% | 51% | 52% | 55% | 84% | 83% | 82% | 84% | 84% | 83% |
| broom | 54% | 62% | 63% | 71% | 70% | 69% | 77% | 80% | 81% | 86% | 82% | 80% |
| tickets | 63% | 69% | 72% | 80% | 78% | 73% | 88% | 89% | 91% | 94% | 93% | 91% |
| dustpan | 35% | 42% | 50% | 47% | 51% | 70% | 61% | 66% | 76% | 77% | 79% | 83% |
| lamp | 62% | 78% | 86% | 90% | 86% | 84% | 68% | 79% | 86% | 89% | 84% | 78% |
| keys | 74% | 85% | 91% | 93% | 91% | 92% | 87% | 92% | 95% | 96% | 94% | 92% |
| vacuum | 47% | 54% | 69% | 75% | 73% | 87% | 58% | 62% | 78% | 82% | 82% | 84% |
| ladder | 73% | 83% | 85% | 88% | 87% | 87% | 79% | 85% | 86% | 89% | 86% | 81% |
| donation | 26% | 31% | 22% | 20% | 25% | 25% | 64% | 69% | 60% | 58% | 65% | 62% |
| sign | 81% | 88% | 91% | 95% | 91% | 91% | 73% | 77% | 83% | 88% | 83% | 77% |
| radio | - | 73% | 61% | 65% | 74% | 73% | - | 91% | 88% | 90% | 91% | 89% |
| sandwich | - | 27% | 12% | 12% | 17% | 18% | - | 63% | 43% | 43% | 53% | 50% |
| note | - | 55% | 68% | 83% | 74% | 67% | - | 57% | 72% | 81% | 73% | 63% |
| knife | - | - | 68% | 70% | 69% | 68% | - | - | 84% | 84% | 81% | 78% |
| ledger | - | - | 34% | 24% | 34% | 38% | - | - | 80% | 71% | 79% | 79% |
| tea | - | - | - | 63% | 58% | 65% | - | - | - | 89% | 86% | 86% |
| coffee | - | - | - | 53% | 38% | 35% | - | - | - | 75% | 68% | 60% |
| cat | - | - | - | - | 88% | 86% | - | - | - | - | 71% | 63% |
| piggy | - | - | - | - | 70% | 57% | - | - | - | - | 88% | 80% |
| record | - | - | - | - | 84% | 78% | - | - | - | - | 88% | 80% |

**No card is always right and none is never right:** nowhere is «always» or «never» better than choosing by more than the margin (largest: vacuum on night 3, always + 2.7 ± 3; sandwich on night 3, never + 1.1 ± 3). The strongest card is the cat (night 5 without it: 8 points less), the weakest the sandwich (bought in 12 to 27 % of the chances, and always buying it costs 5 points on night 3). The cat is still taken in only two of three nights in which it lies open, because it costs 7.

## 8. Whole campaigns

100 campaigns won, on average 9.6 nights played (10-90%: 7-13); tries per night: 1.28, 1.26, 1.34, 1.55, 1.97, 2.16.

No state was refused by `plausibleGame`, no legal intent was refused, no card was lost, in none of the games of this file.

## 9. The speed of the partner

0.024 ms on average (night with the highest average), 7.6 ms the slowest, on the machine that ran the simulation. A phone is perhaps 5 to 10 times slower (a guess), which still leaves it far below 50 ms.

## 10. How to repeat it

```
npm run sim -- --games 3000 --base 200000000                          sections 2, 3, 4, 6, second table of 7
npm run sim -- --games 1500 --levels easy,hard --base 300000000       sections 2, 3, 4
npm run sim -- --games 1000 --base 400000000 --policy guide           section 5 (thumb, greedy, noToss, noBuy, sharp)
npm run sim -- --cards --nights 1,3,5 --games 1000 --base 500000000   section 7
npm run sim -- --campaign 100                                         section 8
npm run sim -- --nights 6 --set night.6.need=1,card.cat.cost=6        what if
```
The first two take one to two minutes each with two processes, the cards about eight.

## 11. If it feels wrong at the table

| It feels | Turn this | By about |
|---|---|---|
| too hard or too easy on the whole | `need` of the level in `nights.ts`, 1 less | night 1 + 8, night 6 + 10 points, 2 minutes shorter on night 1 |
| the same, 1 more | | night 1 - 1 (within the margin), night 6 - 13 points |
| too hectic at the start | `calm` of the level, 2 more quiet events | night 1 + 7, night 6 + 8 points |
| too harmless at the start | `mess` of the level, 1 more | night 1 - 3, night 6 - 7 points |
| Екскурсія still too hard | its `need` from -2 to -3 | night 1 to 96 %, night 6 to 88 %, but only 15 minutes on night 1 |

(1000 games each, ± 3; the comparison made 77.4 % and 51.3 % with the same deals.) The need of a single night in `NIGHT_DEFS` works the same way for that night alone.
