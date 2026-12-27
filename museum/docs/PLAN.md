# «Руками не чіпати»: build plan

A small cooperative deckbuilder for two phones on the same Wi-Fi (through a hub on the home laptop), with a partner from the game, or on one phone. Two caretakers spend the night in the Пеньківський краєзнавчий музей and bring the exhibits back behind the glass before one of the three halls is wrecked. A night takes 20 to 30 minutes, a campaign has six nights.

This plan replaces `RECOVERED.md` (what was known of the lost first version). **◆ marks a decision made for this second version**; everything without the mark was already in the recovered notes. Where the plan and the code differ, the code and its tests are right: report it in `docs/DEVIATIONS.md`.

**What is given** (finished, tested, do not edit; a bug is reported, not patched around):

| Files | What |
|---|---|
| `src/shared/{types,wire,session,constants,rng}.ts` | the contract |
| `src/content/{cards,exhibits,events,nights}.ts` | all numbers, as data |
| `src/content/{names,uk}.ts` | every text and every function that builds a sentence |
| `src/content/{look,fit,places}.ts` | colours; widths of texts without a browser; the text boxes of the screens |
| `src/engine/*.ts` | rules, reducer, views, preview, forecast, replay, plausibility, `testkit.ts` |
| `src/ai/{bot,guide}.ts` | the partner; the «what now» guide |
| `scripts/balance.ts`, `docs/BALANCE.md` | the simulation and what it measured |

`src/main.tsx` is a stand-in that step 0 replaces.

## 1. Pillars

1. **Nobody reads rules.** Two people who have read nothing play night 1 by doing what the hint line says. Every later night adds exactly one idea, shown with one example before the night begins.
2. **Every blow has a reason you can read.** The museum moves first and is shown one step at a time: «Кабан бешкетує: +1 безлад у Природі.»
3. **You see it coming.** Every hall shows how much can be added in the next danger phase. In the simulation no night was lost without that warning on the screen one turn before.
4. **The two of you, not two solitaires.** Hands are open, a card can be tossed into the partner's turn, some cards give something to the partner.
5. **Funny, warm, never scary.** Exhibits misbehave, they do not attack. A lost night is a wrecked hall and a repair crew.

## 2. Rules (exact)

The engine is `src/engine/engine.ts`; every sentence here has a test in `engine.test.ts`.

### 2.1 Things
- **Three halls** in this order: Природа (`nature`), Старовина (`antiq`), Побут (`home`). Each has a **disorder** counter from 0 to the limit (10; 9 on Ревізія).
- **Exhibits.** Every night has three per hall (night 6: one more, the mammoth, who belongs to no hall). In each hall **at most one is awake** ◆; the others sleep and wake one after another, the light ones first. How many sleep is shown, who they are is not ◆.
- **Caretakers**, one per player, each with an own starting deck of 10 cards.
- **Cards** give strength (for exhibits), coins (for new cards), tidying (disorder away), more cards, and later pep and gifts.
- **The storeroom** (комора): 4 open cards for sale and a hidden deck behind them.
- **Night events:** a small deck; one is turned over at the start of every turn.

### 2.2 Setup of a night
1. Both choose a night that is open, a level, and different caretakers; both press «На зміну!». A change of night or level takes back both «На зміну!»; a change of caretaker only one's own.
2. **Night intro:** the story and the one new idea. **Nothing moves until both have pressed «Заступаємо»** (lesson of the first version).
3. Exhibits: those that are new in this night always appear, the rest is drawn; in each hall sorted by strength. In Природа one is awake from the start ◆.
4. Each player shuffles 6 × «Дрібні з буфету» (+1 монета), 2 × «Швабра» (+2 сили), 1 × «Ганчірка» (−1 безлад), and the own card, and draws 5.
5. The storeroom opens 4 cards; at least one costs 3 or less, and from night 2 on at least one is new in this night ◆.
6. The first turn alternates from night to night ◆.

### 2.3 A turn
**A. The museum (danger phase).**
1. From turn 43 on (06:00 on the clock of the night) it dawns: +1 disorder in every hall ◆.
2. One night event is turned over and happens. When the event deck is empty it is put together again: the quiet events are out, the loud ones («Протікає дах», «Блимнуло світло», «Колискова з радіо», «Хтось увімкнув музику») are in ◆.
3. Every exhibit that is awake misbehaves, from left to right: what stands on its card.
4. Night 6: the mammoth walks into the next hall (Природа → Старовина → Побут → Природа) and misbehaves there.
5. In every hall without an exhibit awake, the next one wakes up. It does nothing before the next danger phase ◆.

As soon as a hall reaches the limit, the night is lost, also in the middle of this phase.

**B. What works by itself:** Гнат's ability, then helpers on the table, then a card promised by the partner.

**C. The caretaker,** in any order and as often as possible:
- **Play a card** from the hand. Tidying needs a hall, «або» needs a half. «Зіграти все» plays every card that needs no choice.
- **Put strength on an exhibit:** all the strength there is, at most what is missing. It stays there between turns ◆. Until the end of this turn it can be taken back, unless the exhibit has already gone.
- **Exhibit complete:** it goes back behind the glass, and its hall loses 3 disorder. Was it the last one of the night? The night is won.
- **Buy** an open card with coins. It goes to the discard pile; a new card is turned over at once.

**D. End of the turn:** coins and strength that are left burn. Played cards and the rest of the hand go to the discard pile; draw 5. An empty deck is made of the shuffled discard pile. Then it is the partner's turn.

A nuisance can push strength or coins below zero; the first ones of the turn then fill the hole ◆.

### 2.4 What each night adds
| Night | Idea | Exactly |
|---|---|---|
| 1 «Перше чергування» | the goal | nothing new |
| 2 «Удвох веселіше» | **toss a card** | Once in each turn of the partner you may play one card from your hand for them. All of it works for the caretaker on turn; «партнеру» on it then means the one who tossed ◆. It goes to your discard pile and you have one card fewer in your next turn. |
| 3 «У кожного свій хист» | **abilities**, cards with «або» | They work by themselves. Стефа: the first tidying of her turn takes 1 more. Гнат: 1 strength at the start of every turn. Мар'яна: the first purchase of a turn costs 2 less (never below 1). Тимко: draws a new card when he tosses one. |
| 4 «Третя година ночі» | **pep** | 5 each at the start, never more. At 0 the caretaker dozes off: +1 disorder in every hall, and pep is 5 again ◆. |
| 5 «Кіт виходить на зміну» | **helpers** | They stay on the table and work at once and at the start of every turn of their owner. Tossed, a helper works once and goes to the discard pile. |
| 6 «Мамонт шукає вихід» | **the mammoth** | walks as in 2.3 A4. When he goes back, the hall where he stands loses 3 disorder. |

### 2.5 Cards (`src/content/cards.ts`; the line on a card is `cardLine(id)`)
| Card | Cost | From night | Copies | Line |
|---|---|---|---|---|
| Дрібні з буфету `change` | start | 1 |  | +1 монета |
| Швабра `mop` | start | 1 |  | +2 сили |
| Ганчірка `rag` | start | 1 |  | −1 безлад |
| Відро з піною `bucket` (own card: Пані Стефа) | start | 1 |  | +1 монета, −1 безлад |
| Свисток сторожа `whistle` (own card: Дядько Гнат) | start | 1 |  | +3 сили |
| Список покупок `list` (own card: Мар'яна) | start | 1 |  | +2 монети |
| Ліхтарик `torch` (own card: Тимко) | start | 1 |  | +1 сила, візьми карту |
| Гумові рукавички `gloves` | 3 | 1 | 2 | +2 сили, +1 монета |
| Новий віник `broom` | 4 | 1 | 2 | +3 сили |
| Квиткова каса `tickets` | 3 | 1 | 2 | +2 монети, візьми карту |
| Совок `dustpan` | 4 | 1 | 2 | +1 сила, −1 безлад |
| Настільна лампа `lamp` | 5 | 1 | 2 | +2 сили, візьми карту |
| Зв'язка ключів `keys` | 4 | 1 | 2 | Візьми 2 карти |
| Порохотяг `vacuum` | 5 | 1 | 2 | −2 безлади |
| Драбина `ladder` | 5 | 1 | 2 | +4 сили |
| Скринька пожертв `donation` | 3 | 1 | 2 | +3 монети |
| Табличка «Не чіпати» `sign` | 6 | 1 | 1 | +3 сили, −1 безлад |
| Рація `radio` | 3 | 2 | 2 | +1 сила, партнеру +2 сили |
| Половина бутерброда `sandwich` | 3 | 2 | 2 | +2 монети, партнеру +1 монета |
| Записка на дверях `note` | 5 | 2 | 2 | +2 сили, партнеру ще карта |
| Складаний ніж `knife` | 4 | 3 | 2 | +3 сили або +3 монети |
| Журнал обліку `ledger` | 2 | 3 | 2 | +1 сила за кожен експонат |
| Термос із чаєм `tea` | 3 | 4 | 2 | +2 сили, +1 бадьорість |
| Кава на двох `coffee` | 4 | 4 | 2 | +2 монети, обом +1 бадьорість |
| Музейний кіт `cat` | 7 | 5 | 2 | Щоходу −1 безлад, де найгірше |
| Порося-скарбничка `piggy` | 4 | 5 | 2 | Щоходу +1 монета |
| Старий грамофон `record` | 5 | 5 | 2 | Щоходу +1 сила |

Copies are per storeroom; starting cards are not for sale.

### 2.6 Exhibits (`src/content/exhibits.ts`)
| Exhibit | Hall | Strength | From night | Every turn |
|---|---|---|---|---|
| Скептичний кабан `boar` | Природа | 4 | 1 | +1 безлад тут |
| Їжак, що все наколов `hedgehog` | Природа | 9 | 1 | −1 сила |
| Ведмідь на пенсії `bear` | Природа | 14 | 1 | +1 безлад тут, −1 сила |
| Сова, яка все знає `owl` | Природа | 11 | 2 | −1 карта з руки |
| Щука-хвалько `pike` | Природа | 12 | 4 | −1 бадьорість |
| Надто ввічливі обладунки `armor` | Старовина | 5 | 1 | −1 монета |
| Кам'яна баба з характером `baba` | Старовина | 10 | 1 | +1 безлад тут |
| Портрет невідомої тітки `portrait` | Старовина | 14 | 1 | −1 монета, +1 безлад тут |
| Гармата, що чхає `cannon` | Старовина | 13 | 3 | +2 безлади, де найчистіше |
| Глек без дна `jug` | Старовина | 13 | 5 | −1 карта з руки, +1 безлад тут |
| Самовар-пліткар `samovar` | Побут | 5 | 1 | +1 безлад тут |
| Телефон, що дзвонить сам `phone` | Побут | 9 | 1 | +1 безлад, де найчистіше |
| Килим з оленем `carpet` | Побут | 13 | 1 | +1 безлад тут |
| Годинник, що поспішає `clock` | Побут | 12 | 2 | −1 сила на кожному експонаті |
| Перина, що вмовляє `featherbed` | Побут | 11 | 4 | −1 бадьорість обом |
| Мамонт, що шукає вихід `mammoth` | walks | 22 | 6 | +1 безлад тут |

The night and the level add to the strength (2.8). «Де найчистіше» = the hall with the least disorder, the left one when equal; also a hall that is already quiet.

### 2.7 Night events (`src/content/events.ts`)
| Event | From night | Copies | When | What happens |
|---|---|---|---|---|
| Тиша `hush` | 1 | 2 | first deck only | nothing |
| Хтось забув решту `tip` | 1 | 1 | first deck only | +1 монета |
| Протяг `draft` | 1 | 2 | always | +1 безлад у Природі |
| Рипить підлога `floor` | 1 | 2 | always | +1 безлад у Старовині |
| Грюкнули дверцята `shelf` | 1 | 2 | always | +1 безлад у Побуті |
| Блимнуло світло `lights` | 2 | 3 | later decks only | +2 безлади, де найчистіше |
| Протікає дах `rain` | 2 | 3 | later decks only | +1 безлад у кожному залі |
| Миша в коридорі `mouse` | 1 | 1 | always | −1 сила |
| Дзвінок директорки `call` | 1 | 1 | always | −1 карта з руки |
| Луна `echo` | 3 | 1 | always | −1 сила на кожному експонаті |
| Позіхання `yawn` | 4 | 2 | always | −1 бадьорість |
| Колискова з радіо `lullaby` | 4 | 1 | later decks only | −1 бадьорість обом |
| Хтось увімкнув музику `party` | 5 | 1 | later decks only | +1 безлад, де не сплять |

### 2.8 Nights and levels (`src/content/nights.ts`)
| Night | Strength of every exhibit | Disorder at the start | Extra «Тиша» in the first deck | Extra «Протікає дах» in every later deck |
|---|---|---|---|---|
| 1 | 0 | 0 | 1 | 0 |
| 2 | +2 | 0 | 3 | 0 |
| 3 | +4 | 1 | 0 | 2 |
| 4 | +6 | 1 | 0 | 2 |
| 5 | +5 | 0 | 0 | 1 |
| 6 | 0 | 0 | 4 | 0 |

| Level | Strength | Disorder at the start | Limit | Extra «Тиша» |
|---|---|---|---|---|
| Екскурсія `easy` | −2 | 0 | 10 | +2 |
| Чергування `normal` | 0 | 0 | 10 | 0 |
| Ревізія `hard` | +1 | +1 | 9 | 0 |

### 2.9 The end, stars, the campaign
- **Won:** stars by the disorder of all three halls together: at most 5 three, at most 11 two, else one ◆.
- **Lost:** a hall at the limit. There is no other way to lose.
- A night opens when the one before it is won on any level. Best stars are kept per night and level; the lamp of a night shows the best over all levels.
- «Наступна ніч» / «Ще раз» leads to the setup; the campaign has no other state. «Почати ніч спочатку» breaks a night off without a result.

## 3. Learnability

### 3.1 The words of the game
Few, and always the same: **зал, безлад, експонат, сила, монета, комора, хід, подія, колода, скид**. Night 2 adds *підкинути*, 3 *хист*, 4 *бадьорість* and *куняти*, 5 *помічник*. `uk.test.ts` proves that no card, exhibit, event or glossary entry of a night uses a word of a later one. The glossary (help, second tab) shows only `wordsOf(night)`.

### 3.2 What is always on the screen
- What an exhibit does every turn stands on it in words, never as a bare icon.
- What a card does stands on it in one line of at most four short rows.
- Every meter shows the disorder now and, as red outlines, the most that can be added in the next danger phase (`forecast`).
- The hint line always says what can be done now. It is never empty.

### 3.3 The guide: «what now» (`src/ai/guide.ts`, `hintText` in `uk.ts`, given)
`guideFor(view)` gives the next step: play the plain cards → a card with a choice → strength → storeroom → end of the turn.
- **Night 1 it points** ◆ (`points(view)`): the hint line names one exhibit, one hall or one card («Є 5 сил. Поклади на експонат: Кабан.») and only that place glows. It points well: two bots that do nothing but follow it win night 1 in 98 % of the games (BALANCE.md 5).
- **From night 2 on** it only says what can be done, and every place where it can be done glows. The two decide.
- «Підказки під час гри: вимкнено» (Title, help) switches off the pointing and the tips of 3.4; the hint line stays, in its night-2 form.

### 3.4 Tips (`UK.tips`, `src/game/tips.ts`, `<TipLayer>`)
A small cream note with an arrow to its place, one at a time, at most two per turn, each once per device (`museum.hints`: `{ off: boolean, seen: TipId[] }`). «Зрозуміло» closes it; «Не показувати підказки» switches all off. The game waits behind it (in bot mode through `session.hold`).

| Tip | When it comes | Arrow to |
|---|---|---|
| `danger` | the first danger phase of the device, after its first step | the danger stage |
| `playAll` | my first turn begins | `btn-play-all` |
| `choice` | first time that only cards with a choice are left | that card |
| `calm` | first time I have strength and no plain cards | the exhibit the guide names |
| `back` | after the first exhibit has gone back | its hall |
| `buy` | first time coins are enough for an open card and no strength is left | the storeroom |
| `end` | first time the guide says `end` | `btn-end` |
| `risk` | first time `forecast(view).risk > 0` in my turn, or a hall with 3 or fewer places left | that meter |
| `toss` | night 2+, the first turn of the partner in which I hold a card | my hand |
| `knack` | night 3+, the first time an ability works | the portrait |
| `pep` | night 4+, the first pep lost | the bulbs |
| `aide` | night 5+, after the first helper is played | the helper |
| `roam` | night 6, after the first walk | the mammoth strip |

### 3.5 The night intro teaches the idea
Night 1 shows the goal and the four steps of a turn. Nights 2 to 6 show the story, the idea (`ideaText`) and **one small moving example** of about 4 s (4.4). The idea matters: in the simulation night 2 is won in 75 % of the games, without a single toss in 43 % (BALANCE.md 5).

## 4. Screens

All screens are portrait, 360 px wide at least, and work at 360x560 (a phone with the browser bar) without scrolling the table. Side padding 8. Every button is at least 44x44. Text boxes and font sizes: `src/content/places.ts`; `uk.test.ts` proves that all given texts fit them.

### 4.1 Title (`title-screen`)
```
+----------------------------------+
|   (title art 9.7, 344x150)       |
|        Руками не чіпати          |
|   Нічна зміна в музеї на двох    |
|  Пеньківський краєзнавчий музей… |
|  Твоє ім'я                       |
|  [ Оля_________________ ]        |
|  [     Нова зміна на двох     ]  |
|  Відкриті зміни в цій мережі     |
|  [ Зміна 1111 · Андрій чекає  >] |
|  Код зміни [ 1111 ] [Приєднатися]|
|  Без другого телефона            |
|  [ З напарником від гри       ]  |
|  [ Удвох на одному телефоні   ]  |
|  (campaign strip: six lamps)     |
|  [Як грати]   Підказки: увімкнено|
+----------------------------------+
```
The page may scroll. The socket opens when the screen mounts; open rooms come from `rooms` frames; without a hub the online part shows `UK.offline` and the local buttons still work. A saved online session (`museum.session`) is rejoined by itself; a saved local night (`museum.local`) shows `btn-resume`. Name: at most 16 characters, `museum.name`, default `UK.defaultName`. `?room=1111` fills in the code. The campaign strip shows the campaign of this phone (`museum.campaign`) with the label `UK.campaignLocal`; the campaign of the hub is seen in the setup.

Test ids: `name-input`, `btn-create`, `room-<code>`, `code-input`, `btn-join`, `btn-bot`, `btn-hotseat`, `btn-resume`, `btn-howto`, `hints-toggle`, `lamps`.

### 4.2 Lobby (`lobby-screen`)
Seated, the second seat empty: `lobbyTitle`, the code in big digits (`room-code`), `lobbyWaiting`, `btn-leave`, the title art. When the second player sits down the hub creates the game and both phones go to the setup.

### 4.3 Setup (`setup-screen`), phase `setup`
```
+----------------------------------+
|       Збираємось на зміну        |
|  Яка ніч?                        |
|  (o1)(o2)(o3)(o4)(o5)(o6)        |  six lamps 52x64, stars under each
|  Удвох веселіше                  |  name of the chosen night, its `short`
|  Нове: підкинути карту.          |
|  Наскільки суворо?               |
|  [Екскурсія][Чергування][Ревізія]|  44 high; `about` of the chosen one below
|  Хто ти сьогодні?                |
|  [Стефа  ][Гнат   ]              |  two by two, 164 wide: portrait, name,
|  [Мар'яна][Тимко  ]              |  own card, ability (night 3+)
|  [         На зміну!          ]  |
+----------------------------------+
```
- `night-<n>` (a closed night: a dark lamp with a padlock; a tap shows the toast `setupNightLocked`), `level-<id>`, `keeper-<id>`, `btn-ready`, `btn-leave`.
- The page may scroll; `btn-ready` is pinned to the bottom.
- A keeper card (164 wide, 128 high, 168 from night 3 on): portrait 40x40 on the left, the name to the right of it; under both over the full width `about` and `setupOwn`, and `setupKnack` when the chosen night is 3 or later; on nights 1 and 2 `setupKnackLater` once under the four cards. The partner's caretaker carries a tag with the partner's name and cannot be tapped (toast `errors.taken`).
- After my «На зміну!» the button shows `btnReadyWait` and takes it back when tapped again. The partner's readiness: `partnerReady` above the button. When the other one changes night or level after I was ready: toast `setupChanged`.
- With the bot: a second row «А напарник?» with four round portraits (`mate-<id>`); a tap sends `keeper` as seat 1. Tapping the bot's caretaker for oneself gives the bot the first free one before. The bot gets ready as soon as the human does.
- One phone: both rows as above, headed by `UK.hotseatNames`; one «На зміну!» sends `ready` for both.

### 4.4 Night intro (`intro-screen`), phase `intro`
The page may scroll; the button is pinned to the bottom.
- `introNight` as a brass plate, the name of the night, the story in the slab serif; «Ти сьогодні …» with my portrait.
- **Night 1:** the goal (`ideaText`), then `introTurn` with the four `introSteps`, each with a 40 px drawing: a sleeping eye opening; a hand of cards; an exhibit under a glass dome; a stack of cards.
- **Nights 2 to 6:** the plate `introNew`, the heading `idea.h`, the text `ideaText`, and a **scene** of 328x132 made of the real card and exhibit components, playing in a loop of about 4 s; under `prefers-reduced-motion` its last frame:

| Night | Scene |
|---|---|
| 2 | «Швабра» flies from the lower hand (label «Ти») to the upper one; «+2 сили» rises on the boar, his bar fills, the glass dome drops |
| 3 | my caretaker (the one I play) does the trick: Стефа wipes twice (−1, −1); Гнат coughs, +1 сила; Мар'яна: a price tag 5 turns to 3; Тимко tosses a card and a new one slides in |
| 4 | five bulbs go out one after another, the caretaker nods off («хррр»), a dust cloud pops up in each of three small meters, the bulbs light again |
| 5 | the cat card slides out of the hand onto the table and stretches; two turns pass (a clock hand jumps twice), each time a dust cloud disappears |
| 6 | the mammoth squeezes through three doors in a circle and leaves a dust cloud behind each |

- Last line `introLevelNote` when the limit is not 10. Button `btn-start` «Заступаємо», then disabled with `btnStartWait`.

### 4.5 Table (`table-screen`), phase `play`
**`docs/sketch/table.png` is this screen** (night 1 at 360x640, night 6 at 360x560), drawn from the real texts, colours, fonts and the layout of 4.6 by `docs/sketch/sketch.ts`; nothing overflows in it. The faces show the style the art stream refines, the empty middle of a card is the place of its drawing.
```
+------------------------------------+
| 23:40  Твій хід            [≡] [?] |  top bar 44: clock, whose turn, log, help
| ПРИРОДА    СТАРОВИНА   ПОБУТ       |  brass plate 14, meter 16
| ▮▮▮▯▯▯▯▯▯▯ ▮▯▯…        ▮▮▮▮▯…      |
| +--------+ +--------+ +--------+   |  three exhibit cards 110 wide
| | (face) | | (face) | | тихо   |   |  name, drawing, bar «5/14»,
| | 5/14   | | 0/10   | | спить 2|   |  what it does every turn
| +--------+ +--------+ +--------+   |
| (night 6: the mammoth strip 32)    |
| [card] [card] [card] [card]        |  storeroom 4 x 83, price tag
| (Андрій ••••• 5|3) (Ти ••••• 4|6)  |  people 44: portrait, pep, deck|discard, helpers
| [hand][hand][hand][hand][hand]     |  my hand, 65 wide
| Є 5 сил. Поклади на експонат: …    |  hint line
| (2)(5)[Зіграти все][Завершити хід] |  coins, strength, two buttons
+------------------------------------+
```
- **Top bar** (`top-bar`): the clock of the night `clockText(turnNo)` (from 05:00 on it glows red); the chip (`turn-chip`) `turnYours` / `turnTheirs` / `turnBot`, during the danger phase `turnMuseum`; `btn-log`, `btn-help` 44x44.
- **Halls** (`hall-<id>`, one button per column header): brass plate with the name in engraved capitals; the meter (`mess-<id>`): `limit` places, filled ones a plum dust colour, the next `forecast.halls[h].max` places outlined red; when the outline reaches the last place, the last three places pulse and the plate gets a red edge. The number stands to the right of the plate. A tap opens the hall sheet; while a card waits for a hall, a tap anywhere in the column chooses it.
- **Exhibit** (`exhibit-<hall>`; `exhibit-roam`): 9.4. States: awake; `fresh` (tag `exhibitFresh`, eyes half closed); quiet hall (dark niche, `hallNext` with the number asleep); all back (three glass domes with tiny silhouettes, `hallDone`).
- **Mammoth strip** (`roam-strip`, night 6 only, 32 high): three door frames over the three columns, the mammoth's head in the one where he stands, an arrow to the next, his bar and `exhibitLine`. A tap = a tap on him.
- **Storeroom** (`store-<i>`): name, line, price in a gold tag (Мар'яна's reduced price with the old one struck out). Cards I cannot pay are dimmed to 60 %, not hidden.
- **People** (`mate`, `me`): halves of 170x44: portrait 36 with the coat colour, name, from night 4 five bulbs, deck and discard counts, helpers as 20 px medallions; a promise of the partner as a small «+2» with its icon. The half of the one on turn has a lamp glow. A tap opens the person sheet.
- **Hand** (`hand`; cards `card-<u>`): up to 5 side by side, from 6 on overlapping evenly; the chosen one rises by 14 px. In the partner's turn from night 2 on the cards stay bright while a toss is possible, else they are dimmed.
- **Hint line** (`hint`): up to two lines, 13 px (`PLACES.hint`), on screens under 600 px 12 px (`PLACES.hintLow`); `hintText` or, while something is chosen, 5.2.
- **Action bar** (`action-bar`): coin and glove counters (`pool-coins`, `pool-str`, 44 wide each, the number 20 px), `btn-play-all`, `btn-end`.

### 4.6 The layout as a function
`src/game/layout.ts`, pure, tested: `layoutFor(W, H, roam: boolean)`. H = height of the visual viewport.
```
hintH  = H >= 600 ? 36 : 30          roamH = roam ? 32 : 0
rest   = H - 278 - hintH - roamH     // 278 = top 44 + halls 30 + storeroom 76 + people 44 + actions 48 + gaps 32 + bottom edge 4
handH  = clamp(92, floor(rest * 0.42), 132)
exH    = clamp(112, rest - handH, 156)
gap    = 4 + floor((rest - handH - exH) / 8), at most 10
colW   = floor((W - 16 - 8) / 3)     // 112 at 360: the card takes 110
storeW = floor((W - 16 - 12) / 4)    // 83
cardW  = min(76, floor((W - 16 - 16) / 5))   // 65
```
Expected: 360x560 → exH 147, handH 105; with the mammoth 128 / 92; 360x640 → 156 / 132, gap 8; with the mammoth 156 / 123, gap 5. The figure of an exhibit gets what is left of exH after 78 (name 28, bar 13, line 28, edges 9): 50 px in the worst case, 69 to 78 otherwise. The test checks these and that everything fits for W 360 to 430 and H 560 to 900.

### 4.7 Sheets
Slide up over the table (200 ms), close by the button, the backdrop and the Android back gesture. One at a time.
- **Exhibit sheet** (`exhibit-sheet`, long press, or a tap when I have no strength): the drawing at 200 px, name, its joke (`say`), `exhibitSheet` lines, the bar.
- **Card sheet** (`card-sheet`, long press on any card): the card at 200x280 with its drawing, `cardText`, the joke.
- **Hall sheet** (`hall-sheet`): meter, `forecastText`, who is back (medallions), how many sleep.
- **Person sheet** (`person-sheet`): the hand as cards; `Зіграно`, deck and discard as counted lists of names («Дрібні з буфету × 4»); the note `personSheet.order`; the ability from night 3 on.
- **Log** (`log-sheet`): `stepsOf(view.log)` newest turn first, headings `logTurn`, one line per step from `stepText`, exhibits' and events' lines in the warning colour.
- **Help** (`help-sheet`): three tabs (`help-how`, `help-words`, `help-night`): `UK.how`; `wordsOf(night, limit)`; the idea of this night with its scene (night 1: `helpNightFirst`). Footer: the hints toggle, `btn-stop` (`stopConfirm`), `btn-leave` (`leaveConfirm` / `leaveConfirmLocal`). From the Title it opens on the first tab without the third.
- **Confirm** (`confirm`): `btn-yes`, `btn-no`.

### 4.8 Result (`result-screen`), phases `won` and `lost`, from `view.last`
**Won:** art of the morning (9.7), `wonTitle` (`result-title`), `wonSub[stars]`, three stars (`stars`) dropping in one by one, `starsText[stars]`; the three halls with their disorder; the exhibits as medallions in the order they went back; each player's portrait with `resultTitle` and the numbers of `stats` (without «Підкинуто» on night 1 and «Куняли» before night 4); `resultStats`; `resultUnlocked` as a lamp that lights up; `resultBest` when `stars > best && best > 0`; else `resultNextStar` when fewer than three.
**Lost:** art of the wrecked hall `lostHall`, `lostTitle`, `lostSub`; `lostHow` with the lines of `last.tail` (`stepsOf` + `stepText`, the last four, the one that finished it in bold); medallions of those who are back and `resultLeft`.
Buttons: `btn-again` (`btnAgainWon` / `btnAgainLost`; night 6 won: `btnAgainLast`), `btn-to-title`.
- **`last` stays in the state through the next setup.** Each phone leaves its result only by its own tap, even when the partner has already gone on: local ui state `seenResult = last.game`.
- **Toasts never cover the headline:** on this screen the toast slot is under the buttons, and toasts queued during the night are dropped when it opens (lesson).

### 4.9 Connection states
`connecting` on the Title; the banner (`net-banner`) `reconnecting` over the screen while the socket is down (input disabled); `offline` after 15 s; toasts `partnerAway` / `partnerBack`. After a hub restart the phone that is back first hears about the other one a moment later: the banner of the partner may flash, and tests must wait for it (lesson).

## 5. A turn, step by step

All of this is local ui state until the intent is sent. Nothing re-implements a rule: `whyNot`, `waysToPlay`, `previewIntent`, `forecast` and `guideFor` answer every question from the view.

### 5.1 Taps in my turn
| Tap | What happens |
|---|---|
| a card without a choice | it is played at once (`play`, pick 0): there is never a reason to keep it, the hand is discarded at the end ◆ |
| a card with a hall | it rises (`chosen`), the three columns glow with the change («−2»), the hint line says `now.hall`; a tap in a column plays it. On night 1 the column of the guide glows brighter |
| a card with «або» | it rises; the two buttons of the action bar turn into its two halves (`btn-half-0`, `btn-half-1`, texts from `cardLine` split at « або ») |
| the same card again, or `btn-cancel` | nothing is chosen any more |
| `btn-play-all` | `playAll`; disabled when no plain card is left |
| an exhibit, with strength | `calm` at once. A chip `exhibitTake` (`take-<spot>`, 44 high, over the bar) takes it back until the end of the turn |
| an exhibit, without strength | its sheet; when a card in the hand would give strength, the toast `why.noStr` instead |
| a storeroom card I can pay | it rises, the hint line shows `cardText`, the action bar shows `btn-cancel` and `btn-buy` (`buyText(costNow(...))`) |
| a storeroom card I cannot pay | its sheet with `why.noCoins` |
| `btn-end` | when a card in the hand is unplayed, strength is left while an exhibit is awake, or coins are enough for an open card that the guide would buy: the hint line shows `endWarn.cards` / `burnText`, the button becomes `btnEndAnyway` until the next other tap. Else `end` |

### 5.2 The hint line while something is chosen
`previewText(previewIntent(view, seat, intent).preview, names)` when the intent is complete («+3 сили.»); before a hall is chosen `now.hall`, before a half is chosen `now.either`; a storeroom card: `cardText`.

### 5.3 The partner's turn
- Their cards, strength and purchases play on my screen as they happen (6).
- Night 2+: a tap on my card chooses it; the action bar shows `btn-cancel` and `btn-toss`; a hall or a half is chosen as in 5.1. After the toss the button reads `btnTossOff` and my hand is dimmed. On night 1 a tap gives the toast `why.notTossing`, after a toss `why.alreadyTossed`.
- The hint line: `hintText` (`now.toss`, `now.tossed` or `now.theirs`); with the bot `now.botWants` while it waits for a card (8.2).
- If the partner ends the turn while I am choosing, the choice is dropped quietly.

### 5.4 One phone
The table shows the seat on turn. When the turn passes, a cover «Передай телефон: …» (`hotseat-pass`) stands until it is tapped, then the danger phase plays. Tossing: from night 2 on a button «Карта від напарника» (`btn-mate-hand`) opens the partner's hand as a sheet; the chosen card is sent with `session.send(intent, other(seat))`.

## 6. Playback: everything is shown before it is true

`src/game/playback.ts` (pure, tested) turns two views into steps; `<Playback>` shows them. `entriesBetween(shown, next)` gives the log entries, `stepsOf` cuts them into steps, `applyEntry` moves the shown table entry by entry. **The screen always draws the shown table**, never the newest view, until the queue is empty. When `entriesBetween` returns null (reload, another night, a gap), the new view is shown at once.

| Step | ms | What is seen |
|---|---|---|
| `night` | 0 | nothing: the table is drawn as dealt |
| `turn` | 500 | the chip turns to «Ходить музей», the light dims |
| `dawn`, `late` | 1600 | the danger stage with a window that gets lighter / a clock striking; the text; toast `toastDawn` / `toastLate` the first time |
| `event` | 1900 | the danger stage: the drawing of the event, its name, what it did |
| `act` | 1400 | the exhibit shakes and does its pose; the stage says `stepText`; the dust clouds fly into the meter one by one; coins and gloves lost crack and fall |
| `walk` | 1400 | the mammoth squeezes through the door into the next column, then as `act` |
| `wake` | 1000 | the niche lights up, the eyes open, the name drops in |
| `aide`, `knack` | 700 | the helper hops, the portrait winks; the number flies to its counter |
| `play` | 350 | the card flies to the middle and its effects to their places |
| `toss` | 900 | the card flies across from the other half with the tosser's portrait on it; toast `toastTossed` on the receiving phone |
| `calm` | 350; with `back` in `then` 1300 | gloves fly to the bar; when it is full: the glass dome drops, the exhibit freezes with a content face, three dust clouds leave the meter. `n < 0` (taken back): gloves fly from the bar to the counter |
| `buy` | 450 | the card flies to the discard pile, the next one turns over |
| `end` | 500 | the hand goes to the discard pile, five new cards come |
| `lost` | wait | see below |
| `won` | 1200 | the whole screen brightens from the windows |

Everything else in the log is a **consequence** and belongs to the step before it (`Step.then`). It is shown inside that step's time, in order, 250 ms apart:

| Entry | What is seen |
|---|---|
| `mess` | up: a dust cloud flies into the next place of that meter, the number jumps; down: a cloud leaves with a sweep of the cloth |
| `pool` | the counter rolls to its new number, a loss flashes red; below zero it stays red |
| `pep`, `doze` | a bulb goes out or on. `doze` (+900 ms to its step): the last bulb dies, the portrait nods off («хррр»), then the three clouds come, then all five bulbs light up |
| `drop` | the card turns grey and slides to the discard pile of its owner |
| `rest` | the bar drops back, gloves fall off |
| `gift` | the promise appears as «+2» in the partner's half |
| `draw` | the cards slide out of the deck count; `shuffled`: first the discard count runs into the deck count (300 ms) |

- **The danger stage** (`danger-stage`): a panel over the storeroom and the people (344 wide, 124 high): drawing 96x96 left, on the right the text (`PLACES.dangerText`) in up to three lines. It covers nothing that matters in this phase; the halls stay visible.
- A tap on the stage goes to the next step at once; `btn-skip` («Далі») in the action bar runs through all that is left. In the first two danger phases of a device every step takes 1.5 times as long.
- My own `play`, `calm` and `buy` are shown at once at half the time; input is never blocked by them. Input is blocked during the danger phase (a tap on the table then shows `why.wait`).
- **A loss in the danger phase holds** (lesson): after the step that finished it the table stays, the lost hall shakes and falls apart, the stage shows the reason (`stepText`), and the result opens only when the player taps `btn-see` («Далі»). No timer. The same after a won night, but there it opens by itself after 1200 ms.
- **The first danger phase begins only after the intro is closed on both phones**: the engine does it, the playback just must not start while `intro-screen` is still sliding away (wait 300 ms).
- `prefers-reduced-motion`: no flights and no shaking; the stage and its times stay.
- More than 40 entries waiting: skip to the last danger phase.

## 7. State, engine, wire, hub

### 7.1 Engine (given)
`newGame(seed, { campaign, night?, level?, who? })`, `applyIntent(state, seat, intent, now)` (never changes its input), `viewFor(state, seat)`, `legalIntents(tableOrView, seat)`, `whyNot`, `previewIntent(view, seat, intent)`, `forecast(view)`, `plausibleGame(x)`. Phases: `setup → intro → play → won | lost → setup …`.

Hidden and never sent: `seed`, `rs`, the order of every deck, who still sleeps. Sent sorted: what is in a deck. Hands are open ◆: partners have no secrets, and it makes tossing and advice possible without a word.

| Intent | Who, when | Effect |
|---|---|---|
| `night`, `level` | both, setup | changes it, takes back both `ready` |
| `keeper` | both, setup | one's own caretaker; `taken` when it is the partner's |
| `ready {on}` | both, setup | both on → a new night is dealt, phase `intro` |
| `start` | both, intro | both → `play`, the first danger phase |
| `play {card, pick, hall}`, `playAll`, `calm {at}`, `take {at}`, `buy {slot}`, `end` | on turn | 2.3 C, D |
| `toss {card, pick, hall}` | not on turn, night 2+ | 2.4 |
| `stop` | both, intro and play | back to the setup, no result |
| `again` | both, won and lost | to the setup; after a win of the next night |

Error codes are `IntentError`; every one has a text in `UK.errors`.

### 7.2 Wire (`src/shared/wire.ts`, given)
JSON text frames over WebSocket at `/ws`, as in `kahli/` and `tribe/`, with `app: 'museum-hub'`. `parseIntent` is strict: exact keys per type, values from the unions (`NIGHTS`, `LEVELS`, `KEEPERS`, `SPOTS`, `HALLS`), `card` and `slot` integers from 0 to 9999, `pick` 0 or 1, `hall` a hall or null; anything else is `bad_frame`. A `state` frame is at most about 40 KB (tested).

### 7.3 Hub and persistence
Copy `tribe/server/` and adapt. Port **5301**; flags `--port --host --dist --data --no-static --no-qr --no-save --code --seed`; `/healthz` → `ok`; the first free room gets the code `1111`.
- **Rooms:** `.rooms/<CODE>.json`, atomic write, debounced 200 ms, flushed on close: `{ v: 1, code, seats, game, savedAt }`. Restored when fresh (24 h) and `plausibleGame(game)`; anything else is skipped, never fatal. The full state is saved, so a restored night goes on with the same cards.
- **The campaign belongs to the hub** ◆: `.rooms/campaign.json` `{ v: 1, campaign }`, one for the household, written at once after a win. A new room starts with it. After every accepted intent whose state has another campaign than before: `merged = mergeCampaign(file, state.campaign)`, save it, and put it into the state of this room and of every other room that is in its setup. On a restore the room's campaign is merged the same way. A damaged file: warn, rename it to `campaign.bad.json`, start with `newCampaign()`. The room loader must skip this file name.
- Local modes use `museum.campaign` in `localStorage` and never touch the hub's ◆.
- `now` for `applyIntent` is `Date.now()`.
- Banner: `BANNER_TITLE`, `BANNER_CODE`, `BANNER_HELP`, `BANNER_RESTORED`, `BANNER_CAMPAIGN`.

## 8. Client

React 18, zustand, structure as `tribe/`:
```
src/main.tsx, src/App.tsx                                                     step 0
src/shared/, src/content/, src/engine/, src/ai/                               given
src/art/         index.ts, Exhibit, Keeper, CardArt, EventArt, HallArt, TitleArt, ResultArt, Icons, Gallery   art stream (step 0 leaves plain stand-ins with the same props)
src/session/     socket.ts, onlineSession.ts, fakeSocket.ts, localSession.ts (+ tests)    step 0
src/state/       store.ts (snapshot, ui state), profile.ts                    step 0; each stream adds its ui state in its marked block
src/game/        sessionHost.ts, debugApi.ts                                  step 0
                 layout.ts, choose.ts, playback.ts, tips.ts (+ tests)         WS-A
                 toasts.ts, resultControl.ts (+ tests)                        WS-B
src/platform/    wakeLock.ts, viewport.ts, useViewport.ts, haptics.ts         step 0 (copied)
src/ui/common/   Sheet, Toasts, ConnectionBanner, Confirm, Plate, Button      step 0
src/ui/table/    TableScreen, TopBar, Halls, ExhibitCard, RoamStrip, Store, People, Hand, HintLine, ActionBar, DangerStage, Playback, TipLayer, HotseatPass, and the sheets of 4.7 except help   WS-A
src/ui/screens/  TitleScreen, LobbyScreen, SetupScreen, IntroScreen, IdeaScene, HelpSheet, ResultScreen, Lamps   WS-B (step 0 leaves bare ones)
src/styles/      tokens.css, base.css (step 0), table.css, tips.css (WS-A), shell.css, result.css (WS-B)
server/          hub, rooms, parse, store, static, lanInfo, testkit (+ tests)  step 0
e2e/             helpers.ts, step0.spec.ts (step 0), *.spec.ts (WS-B)
```

### 8.1 Session (`src/shared/session.ts`, given)
- **Online:** tribe's, with the keys `museum.*`.
- **Local** (`createLocalSession({ mode: 'bot' | 'hotseat', seed?, storage?, now?, botDelay?, resume? })`): the engine in the browser. Saved after every accepted intent in `museum.local`: `{ v: 1, mode, name, state }`; another `v` or a state that fails `plausibleGame` is dropped. After a win the campaign goes to `museum.campaign`.
- `leave()` keeps the save.

### 8.2 The partner from the game (`src/ai/bot.ts`, given)
The human is seat 0, the bot seat 1 (`UK.botName`). It decides from `viewFor(state, 1)` only.
- **Setup and intro:** it presses `ready` and `start` as soon as the human has.
- **Its turn:** one `chooseIntent(view)` at a time, 900 ms apart (`botDelay`, 0 in tests), and only while the UI does not hold it. `session.hold(true)` is set by the UI while a danger phase plays, a tip or a sheet is open; so the bot's first turn also waits for the intro and for the museum.
- **It asks, it does not take:** when all its cards are played and before it puts its strength down, `wantsHelp(view)` may name a card of the human's hand. Then the hint line shows `now.botWants`, the card glows, and the bot waits until a card is tossed or for 12 s, once per turn.
- **My turn:** after the danger phase, and whenever I have drawn cards, the session asks `chooseToss(viewFor(state, 1))` once, 1500 ms after the phase; not null → the bot tosses it. It never plays, puts, buys or ends for the human.
- A decision takes about 0.02 ms on average and stays far under 50 ms (tested).

### 8.3 Debug API (`?debug`, `window.__museum`)
```ts
interface MuseumDebug {
  state(): Snapshot; view(): GameView | null; legal(): Intent[];     // legalIntents(view, view.you)
  send(intent: Intent, as?: Seat): Promise<void>;                    // resolves on the next snapshot, 3 s
  bot: { next(): Intent | null };                                    // what the bot would do in my place
  auto(): Promise<Intent | null>;                                    // one bot decision for my seat (setup: ready; intro: start; never `again`)
  autoPlay(until?: 'turn' | 'end'): Promise<number>;                 // my turn / the whole night
  scene(o: Scene): Promise<void>;                                    // local modes: put this hand-made table (engine/testkit.ts) on the screen
  ui: { choose(what: string | null): void; open(sheet: UiSheet): void; hints(on: boolean): void; motion(on: boolean): void; state(): unknown };
  local: { start(mode: 'bot' | 'hotseat', o?: { seed?: number; night?: NightNo; level?: Level; who?: [Keeper, Keeper]; open?: boolean }): Promise<void> };
  play: { skip(): void };
  net: { cut(ms: number): void };
}
```
Under `?debug` tips are off unless `ui.hints(true)`. URL shortcuts: `?bot`, `?hotseat`, `&seed=<n>`, `&night=<n>` (opens all nights), `&botdelay=<ms>`; `?debug&gallery` shows the art page.

### 8.4 Toasts (`src/game/toasts.ts`, pure, tested)
One at a time, 3 s, at the top edge under the top bar (result screen: under the buttons), queued, after the playback has reached their entry: my turn begins → `toastYourTurn` and a short vibration; a card tossed to me → `toastTossed`; `late`, `dawn`; my hall got into danger (`forecast.risk` from 0 to more, once per turn) → `toastRisk`; `partnerAway` / `partnerBack`; `setupChanged`; a refused intent → `errorText`. **When the phase becomes `won` or `lost` the queue is emptied.**

## 9. Look

Warm lamplight on dark parquet. Bold flat shapes, no outlines except on faces, one shade per shape, light always from the upper left. Brass name plates with engraved capitals; cream inventory cards with ruled lines; exhibits with big expressive eyes and **one funny attitude each that is readable at 50 px**. Nothing scary, no gradients except the lamplight, no photographs, no emoji, no fonts inside drawings.

### 9.1 Colours (`src/content/look.ts`, given; `tokens.css` repeats them as `--<name>`)
| Token | Colour | For |
|---|---|---|
| `night` | `#1B120D` | behind everything, and the shade of a sheet's backdrop |
| `parquet` | `#2A1C14` | the floor of every screen (theme colour) |
| `parquetHi` | `#3A281C` | lighter planks, panels on the floor |
| `wood` | `#5B3A29` | frames, doors, furniture |
| `woodHi` | `#7A5138` | their lit edge |
| `brass` | `#C8963E` | name plates |
| `gold` | `#F2C14E` | the main button, a star, a coin |
| `brassLo` | `#8A6224` | engraving, the lower edge of a button |
| `lamp` | `#FFE3A3` | lamplight, glow of what can be tapped |
| `cream` | `#FBF0D9` | cards, sheets |
| `creamLo` | `#EAD9B5` | ruled lines, the back of a card |
| `ink` | `#2B1D14` | text on cream, brass and gold |
| `inkLo` | `#6B5443` | second text on cream |
| `text` | `#FBEFD8` | text on the floor |
| `textLo` | `#CDB798` | second text on the floor |
| `str` | `#A8391F` | strength on cream (the rubber glove) |
| `strHi` | `#E2703A` | strength on the floor, the fill of an exhibit's bar |
| `coin` | `#7A5200` | coins on cream |
| `mess` | `#6A3F86` | disorder on cream (the dust cloud) |
| `messHi` | `#A878C8` | disorder in a meter |
| `risk` | `#B3261E` | danger on cream |
| `riskHi` | `#FF6B57` | danger on the floor: the last places of a meter, a warning |
| `good` | `#5E8C4A` | things that are well |

Halls (base / deep / light): Природа `#5E8C4A` / `#2F4A2A` / `#A9C98A`; Старовина `#B5623C` / `#5E2E1C` / `#E5A67F`; Побут `#3F7F8C` / `#1E444D` / `#93C6CE`. Coats: Стефа `#4F86C6`, Гнат `#6E7F4E`, Мар'яна `#C75B7A`, Тимко `#E09A3E` (deep: `#23405F`, `#343D24`, `#5F2838`, `#6B4517`). `look.test.ts` proves the contrasts.

### 9.2 Type
`@fontsource/bitter` 700 and 800 (headings, names, plates) and `@fontsource/golos-text` 500 and 700 (everything else), cyrillic and latin subsets. Sizes come from `PLACES`; screens: title 30/800, headings 20/800, text 15/500, small 13. Nothing under 9.5 px, and that only on cards that open big with a long press. Plates: capitals, letter spacing 0.06 em, engraved with a 1 px light edge below.

### 9.3 Surfaces
- **Floor:** herringbone parquet of `parquet` and `parquetHi`, planks 12x44 at 45°, with a round pool of lamplight (`lamp` at 14 %) over the middle of the table; in the danger phase the pool narrows to the acting column and the rest darkens to 55 %.
- **Hall column:** the wall behind an exhibit is the hall's `deep`, with a pale pattern: Природа reeds and a painted lake, Старовина a frieze of meanders, Побут wallpaper with small roses. A wooden skirting board at the foot.
- **Card:** 5 px corners, `cream`, 1 px `creamLo` rules every 11 px, a punched hole at the top right, a 2 px darker lower edge. Name in `ink`; the line under a rule. Numbers for strength, coins and disorder in `str`, `coin`, `mess`, with a 10 px icon in front of the number where the line has room (never instead of the word).
- **Storeroom card:** the same, the drawing as a pale stamp (18 %) behind the text, a gold price tag on a string at the upper left corner.
- **Button:** `gold` with a 3 px `brassLo` lower edge, `ink` text; pressed it sinks by 2 px. Secondary: `parquetHi` with a 1 px `brass` edge, `text`. Disabled: 45 % opacity.
- **Glow of what can be tapped:** a 2 px `lamp` ring with an 8 px soft halo, breathing 1.6 s; when the guide points, only one place has it.

### 9.4 The exhibit card (`<Exhibit id state size>` draws only the figure)
110 wide: name (two lines), the figure standing on a plinth with a tiny brass plate, the bar, the line. The bar is 12 high: `creamLo` track, `strHi` fill, what was put this turn hatched, the number «5/14» on it in Golos 700, 11 px. `size` 36 (medallion, head only), 96 (stage), 50 to 78 (table), 200 (sheet). States: `awake` (the attitude below), `fresh` (eyes half closed, yawning), `act` (the pose in the last column, 400 ms, twice), `back` (behind a glass dome with a highlight, eyes closed, content).

Eyes for all: white `#FFF6E0`, 14 to 18 % of the figure's height, pupil `#2B1D14` with a small light at the upper left, brows do the acting.

| Exhibit | Drawing | Attitude | `act` |
|---|---|---|---|
| boar «Скептичний кабан» | stuffed boar from the front, bristly crest, two short tusks, a moth-eaten patch sewn with a cross; browns `#5B3A29`, `#8A5A3C` | one eyebrow high up, mouth pulled to one side | snorts, straw flies out of the seam |
| hedgehog «Їжак, що все наколов» | round hedgehog; on the spines an apple, a ticket, a mitten, a museum label | proud, arms full, looking at his collection | shakes himself, one thing flies off |
| bear «Ведмідь на пенсії» | big standing bear in a knitted cardigan with one slipper, reading glasses on the nose | tired, looking at the other bare foot | bends and searches under the plinth |
| owl «Сова, яка все знає» | owl on a branch with a tassel cap, a pointer under the wing | eyes half closed, beak up | taps the pointer, a card is crossed out |
| pike «Щука-хвалько» | mounted pike on an oval board, a grin full of teeth | fins stretched wide: «this big» | the fins stretch still wider |
| armor «Надто ввічливі обладунки» | dented knight's armour, eyes in the visor's slit, a plume | hand on the heart, half a bow | bows, the visor claps shut |
| baba «Кам'яна баба з характером» | grey steppe statue, arms on the belly, necklace of grooves | arms akimbo, frown, lips pressed | pushes a vase aside with the hip |
| portrait «Портрет невідомої тітки» | gilded oval frame, a lady with a huge collar and a bun | looks down at you over the frame's edge | runs a finger along the frame, looks at the dust |
| cannon «Гармата, що чхає» | short bronze cannon on wheels, the muzzle is the nose, a scarf | watery eyes, about to sneeze | sneezes a cloud of soot |
| jug «Глек без дна» | tall painted jug, cracked, the bottom missing, a dark hum inside | mouth = the neck, round «o», eyes sad | hums, the lid of the next jar trembles |
| samovar «Самовар-пліткар» | round brass samovar, the tap as a nose, a teapot as a hat | leaning over, hand at the mouth, eyes sideways | steam in the shape of whispers |
| phone «Телефон, що дзвонить сам» | red rotary phone, the dial as a face, the receiver as hair | puzzled, receiver at his own ear | the receiver jumps, ring lines |
| carpet «Килим з оленем» | hanging carpet with fringes, a deer woven into a forest | the deer looks over its shoulder, one leg already out of the frame | the deer leaps out, threads trail |
| clock «Годинник, що поспішає» | mantel clock on two running legs, a case in the hand | sweating, looking at his own hands | the hands spin |
| featherbed «Перина, що вмовляє» | plump striped featherbed with two pillows as arms, a night cap | half asleep, inviting smile, arms open | plumps up, feathers |
| mammoth «Мамонт, що шукає вихід» | shaggy mammoth, a visitor's plan of the museum in the trunk, a rope barrier around one leg | sorry and lost, brows up in the middle | squeezes through a door frame, plaster falls |

### 9.5 Caretakers (`<Keeper id mood size>`, bust, 36 to 200 px; moods `calm`, `glad`, `doze`)
Everybody wears a museum coat in their colour with a brass badge.
- **Пані Стефа:** small, about 70, grey bun with a pencil in it, round glasses, a headscarf around the neck, yellow rubber gloves, a cloth over the shoulder. Strict mouth, kind eyes.
- **Дядько Гнат:** broad, about 60, grey walrus moustache, peaked cap, one eye open and one shut, whistle on a cord, thermos under the arm.
- **Мар'яна:** about 40, dark curly hair under a white cap, big earrings, apron with a pocket full of receipts, a pencil behind the ear, knowing half-smile.
- **Тимко:** about 20, tall and thin, ears stick out, freckles, hair in all directions, a badge «Практикант» too big, a torch in the hand, wide-open eyes.
`doze`: eyes shut, head on the shoulder, a small bubble; `glad`: eyes as arcs.

### 9.6 Icons, cards and events
**Icons** (16 grid, two tones): strength = a yellow rubber glove; coin = a gold coin with a flower; disorder = a plum dust cloud with a feather; card; pep = a light bulb (on, off); asleep = a closed eye; glass dome; star; padlock; arrow; log = a clipboard; help = «?» in a brass ring.

**Cards** (`<CardArt id>`, 40x28 in the hand when handH is 104 or more, below that a pale stamp behind the text like in the storeroom; 120x84 in the sheet; one object, `cream` background):
change: three coins and a bun · mop: a mop with grey hair · rag: a checked rag with a drip · bucket: a bucket with foam, a sponge on the rim · whistle: a brass whistle with sound lines · list: a shopping list, everything ticked except the first line · torch: a torch and its beam · gloves: a pair of yellow gloves, thumbs up · broom: a birch broom with a bow, the price tag still on it · tickets: a ticket roll and a window with a hand · dustpan: a dustpan with half a cup in it · lamp: a green desk lamp · keys: a ring with nine keys, one of them for a tin · vacuum: a round vacuum cleaner with eyes of its vents · ladder: a ladder with a mug on the top step · donation: a glass box with coins and two buttons · sign: the sign «Не чіпати» with a fingerprint on it · radio: a walkie-talkie with a bent aerial · sandwich: half a sandwich on a napkin, a bite missing · note: a note taped to a door · knife: an open pocket knife with a fork · ledger: a thick book with a ribbon · tea: a thermos and a steaming cap · coffee: two cups, the steam makes one heart · cat: a grey cat with a badge, sitting on a dustpan · piggy: a china pig with a slot, grinning · record: a gramophone with a flower horn.

**Events** (`<EventArt id>`, 96x96, scene in a round window): hush: a moonlit hall, one eye open in the dark · tip: a coin rolling out from under a till · draft: a curtain and feathers in the air · floor: a floorboard with a nail that sings · shelf: a cupboard door, a plate in mid-air · lights: a lamp flickering, shadows changing places · rain: a leaking ceiling over three buckets, the fourth drop beside them · mouse: a mouse with a crumb and a huge shadow · call: a phone with the director's silhouette in the receiver's cord · echo: a mouth and its three copies · yawn: a yawn that jumps from a mask to a vase · lullaby: a radio with notes in night caps · party: a gramophone, dancing shadows of exhibits.

### 9.7 Big pictures
- **Title** (344x150): a double door with two eyes looking out of the gap; on the left a pedestal with the boar, on the right the armour; over the door a crooked sign «Руками не чіпати»; lamplight from above.
- **Won** (344x140): morning light through tall windows, long warm beams on the parquet, all domes in a row, two mugs on the floor, the caretakers' coats on a chair.
- **Lost** (344x140): the hall that fell, in its colours: Природа: branches and feathers everywhere, the painted lake has run down the wall; Старовина: shards, the frieze hangs by one nail; Побут: wallpaper off, a chandelier on the table. In front a cone and the shadow of a repair crew.
- `public/icon.svg` (given): the boar's eyes behind glass over a brass plate; the art stream may refine it, 64 grid.

### 9.8 Motion
Springy and short: `cubic-bezier(.2,.9,.3,1.2)`, 150 to 350 ms; what exhibits do is a two-frame pose, not a glide. Only `transform` and `opacity` are animated. `prefers-reduced-motion` keeps the order of the playback and removes flights and shaking.

## 10. Project setup

- `package.json` (given): `dev`, `build`, `preview`, `typecheck`, `test`, `test:e2e`, `sim`, `hub`, `lan`. Plain command chains with `&&`, so they work from PowerShell. No env-var prefixes, no shell globs, no `rm`.
- **Ports:** hub **5301**, vite dev **5303** (proxy `/ws` → 5301), preview **4303**, e2e **4305** (`E2E_PORT`), hubs of the specs' own **4306** and up.
- `playwright.config.ts` (step 0): copy tribe's, `E2E_PORT` default 4305, `.rooms-e2e`, `--seed 7`.
- `package-lock.json` is committed. No new dependency without a line in `docs/DEVIATIONS.md`.
- Launcher (step 0): `{ id: 'museum', dir: 'museum', name: 'Руками не чіпати', port: 5301, kind: 'hub' }` in `GAMES` of `hub/launch.mjs`.
- On the owner's Windows laptop: `cd museum`, `npm ci`, `npm run lan`; the phones open `http://<laptop-ip>:5301/`.

## 11. Test plan

### 11.1 Unit (vitest)
**Given** (`npm test`, about 6 s): `engine.test.ts` (setup, dealing, every step of the danger phase, every card, every idea of a night, the end, the campaign; the input is never changed; legal = accepted; no card needs a rule its night has not introduced), `view.test.ts` (nothing hidden is sent; preview = engine; the forecast holds; the playback arrives at the next view; plausibility accepts saves and refuses 19 kinds of damage; the guide), `bot.test.ts` (legal on all nights and levels, deterministic, blind to what is hidden, ≤ 50 ms, two whole campaigns), `uk.test.ts` (no long dash, no Latin letters in Ukrainian words, cases and plurals, every sentence of 18 whole nights, everything fits at 360 px, no word before its night, the numbers of the rules), `look.test.ts` (contrast).

**Step 0:** `localSession.test.ts` (a night against the bot to its end with `botDelay: 0`; the bot does nothing before `start` and while held; hotseat with a toss `as` the other; save, resume, a damaged save is dropped; the campaign is saved), `onlineSession.test.ts`, `socket.test.ts`.
**WS-A:** `layout.test.ts` (4.6), `choose.test.ts` (every row of 5.1 and 5.3; the preview line), `playback.test.ts` (along 20 bot nights the steps end on the new view; a loss waits; `skip`; null after a gap), `tips.test.ts` (each row of 3.4, once, at most two a turn, `off`).
**WS-B:** `toasts.test.ts` (8.4; the queue is empty after the end of a night), `resultControl.test.ts` (each phone leaves its result by its own tap).

### 11.2 Hub (vitest, fake sockets)
From tribe: create, join, rejoin, leave, code 1111, `room_full`, takeover, strict `parseIntent`, rate limit, store and restore, static, lanInfo. New: a night won in one room is in `campaign.json`, in the next room, and in a room waiting in its setup; a damaged campaign file; `campaign.json` is not read as a room; both seats' frames are equal apart from `you` and `yourTurn` and hold no `seed`, `rs`, `queue`. One test plays a whole night over a real hub with two sockets driven by `chooseIntent`, stops the hub in the middle, restarts it on the same data and finishes the night.

### 11.3 End to end (Playwright, WS-B)
- `happy.spec.ts`: two contexts, create and join through the room list, setup, intro (**the table does not move until both have pressed «Заступаємо»**), real taps on night 1 by what the hint line says for two turns, then `autoPlay('end')`; both see the same result; `again` leads to night 2 with its lamp lit.
- `hints.spec.ts` `@small`: with fresh storage and tips on, a whole first turn by tapping only what glows.
- `toss.spec.ts`: night 2, a toss from the other page, the toast, the hand with four cards in the next turn.
- `danger.spec.ts` (`scene`): the steps appear one after another with their reasons; a tap goes on; a loss waits for `btn-see`, the last lines name the culprit.
- `result.spec.ts`: **no toast overlaps `result-title`** (bounding boxes) when the night ends right after a toast; one phone goes on, the other keeps its result.
- `nights.spec.ts`: `scene` for nights 3 to 6: ability, «або», dozing, a helper, the mammoth walks and goes back.
- `bot.spec.ts`, `hotseat.spec.ts`: a night to its end; the pass cover; a toss on one phone.
- `reconnect.spec.ts`: `net.cut(3000)`; page reload; **a hub restart on port 4306: wait until each page shows the other one as connected** before going on.
- `campaign.spec.ts`: win night 1 on an own hub, restart it, night 2 is open.
- `layout.spec.ts` `@small` and `@portrait`: every screen and sheet: no horizontal scroll; the table at 360x560 without vertical scroll, also on night 6 with 7 cards in the hand; every button at least 44x44; no text clipped.
Do not run `playwright install`. If browsers are missing, set `E2E_CHROME`, or say so.

## 12. Workstreams

**Step 0 lands first. Then WS-A, WS-B and the art stream run in parallel** on disjoint files.

### Step 0. Scaffold (one agent; mostly copying from `tribe/`)
Owns `server/**`, `src/session/**`, `src/state/**`, `src/platform/**`, `src/game/{sessionHost,debugApi}.ts`, `src/ui/common/**`, `src/styles/{tokens,base}.css`, `src/main.tsx`, `src/App.tsx`, `playwright.config.ts`, `e2e/{helpers,step0.spec}.ts`, the line in `hub/launch.mjs`, `docs/DEVIATIONS.md`.
Leaves working stand-ins with their final names and props: all screens of 8 bare but functional (the table prints the view as text and lists `legal()` as buttons), empty css files, `src/art/*` as coloured boxes with the name (props below), `<Playback>` and `<TipLayer>` that render nothing. After it `App.tsx`, `main.tsx` and the store's shape do not change.
Done when: `npm ci`, typecheck, test, build pass with the tests of 11.1 and 11.2 that belong to it; two browser windows on `npm run lan` with `?debug` finish a night through `autoPlay()` including one hub restart and one reload; the campaign survives the restart; `?bot` and `?hotseat` finish a night; `node hub/launch.mjs --only museum` lists the game.

### WS-A. The table
Owns `src/ui/table/**`, `src/styles/{table,tips}.css`, `src/game/{layout,choose,playback,tips}.ts` with tests; its ui state (`chosen`, `sheet`, `shown`, `queue`, `tip`, `warned`) in the block «WS-A».
Done when: 4.5, 4.6, 4.7 (without help), 5 and 6 work as written with every test id; a night with the bot and one on one phone were played by hand at 360x640 with touch emulation; a loss in the danger phase waits; the tips of 3.4 come once each; no scroll at 360x560 on night 6; screenshots of an idle turn, a danger step and a chosen card are in `docs/screens/`; typecheck, test, build pass.

### WS-B. Everything around it
Owns `src/ui/screens/**`, `src/styles/{shell,result}.css`, `src/game/{toasts,resultControl}.ts` with tests, `e2e/*.spec.ts` except step 0's, `README.md`, `docs/screens/**` except WS-A's; its ui state (`seenResult`, `helpTab`) in the block «WS-B». After WS-A is merged it makes the e2e suite green and may fix bugs in any file of `museum/` that is not given.
Done when: 4.1 to 4.4, 4.8, 4.9, help and 8.4 work as written; the five idea scenes play; `npm run test:e2e` passes, or is reported as not runnable together with a written two-window check; `README.md` starts in Ukrainian (start on Windows, joining, the rules in ten lines) and ends with a short English part for developers.

### Art
Owns `src/art/**` and `public/*.svg`. Pure SVG in React, no images, no external files; all colours from `look.ts` or the tables above; every file under 60 KB of source.
```ts
<Exhibit id={ExhibitId} state={'awake' | 'fresh' | 'act' | 'back'} size={number} />
<Keeper id={Keeper} mood={'calm' | 'glad' | 'doze'} size={number} />
<CardArt id={CardId} w={number} />        <EventArt id={EventId} size={number} />
<HallArt hall={Hall} w={number} h={number} dark?={boolean} />
<TitleArt w={number} />                   <ResultArt won={boolean} hall={Hall | null} w={number} />
<Icon name={'str' | 'coin' | 'mess' | 'card' | 'bulb' | 'bulbOff' | 'asleep' | 'dome' | 'star' | 'starOff' | 'lock' | 'arrow' | 'log' | 'help'} size={number} />
```
Done when: the gallery (`?debug&gallery`) shows everything at 36, 50, 78, 96 and 200 px on the colours it stands on; each exhibit can be told apart and its attitude read at 50 px by somebody who has not seen the list; a table with nine drawings stays under 2,500 SVG nodes.

## 13. Closed decisions
- Two players. No accounts, no sound, no chat, no timer. Nothing leaves the home network.
- The only way to lose is a full hall. A soft clock (louder events, then the dawn at turn 43) stops a night from being dragged out ◆.
- Buying goes to the discard pile; nothing is ever removed from a deck ◆: one rule less, and decks stay near 15 cards.
- Exhibits have a queue per hall and one is awake at a time ◆. It makes «what do I leave awake?» a real question: a harmless one keeps a worse one asleep.
- No card is played on the partner's turn except by tossing.
- All texts in `uk.ts`, all colours in `look.ts`.

## 14. For the owner (nothing blocks the build)
1. **The difficulty is measured with bots only.** If the first evenings feel too hard, start on «Екскурсія»; one number in `nights.ts` (the strength of every exhibit) moves a night by up to about 13 points (BALANCE.md 11), and `npm run sim` measures it.
2. **The length** is an estimate from guessed seconds (BALANCE.md 3).
3. Names of caretakers, cards and exhibits can be changed in `names.ts` at any time; the tests tell whether they fit.
