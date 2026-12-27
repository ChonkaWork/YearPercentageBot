# «Два вогнища»: build plan

A small two-player card game about an invented river tribe, for two phones and one laptop hub. Between two fires runs one path. Every turn somebody walks onto it: «Спить До Обіду», «Сама Знаю», «Знову Забув Весло». You call people of one craft to your fire, the more of them already sit there the more will come; when a crew is together you do a job for points, and the crew walks back to the path, right under your neighbour's nose. When the sun goes down behind the pines, the fire that got more done wins. About 25 minutes.

The same in Ukrainian, for the README:

> «Два вогнища»: легка гра на двох про вигадане річкове плем'я. Між двома вогнищами одна стежка, і щоходу на неї хтось виходить: «Спить До Обіду», «Сама Знаю», «Знову Забув Весло». Кличеш до себе людей одного ремесла, і що більше таких уже гріється біля твого вогнища, то більше прийде. Зібрався гурт, берешся до справи, отримуєш очки, а гурт виходить назад на стежку, просто під ніс сусідові. Коли сонце сідає за сосни, рахуємо, чиє вогнище встигло більше.

The owner's words about what they want: «проста і норм і прикольно виглядала». **Simple rules and good looks come first.** The owner has seen the sketch (`docs/sketch/screen.png`), and the game has to look like it: builders do not redesign.

A first version of this game was lost with its machine. The rules summary, the jobs, the screens up to the game screen and the whole look were recovered and are part of this plan; everything else was rebuilt. What had to be decided again is listed in 2.10, what changed in 2.11.

Already in the repo (written and tested with this plan, treat as given):

| File | What |
|---|---|
| `src/shared/types.ts` | the contract: `Rules`, `Task`, `GameState`, `Intent`, `GameView`, `LogEntry`, `TurnPreview`, `Threat`, `Result` |
| `src/shared/wire.ts`, `session.ts`, `constants.ts`, `rng.ts` | wire frames, the `Session` interface, port and storage keys, the seeded generator with an explicit state |
| `src/content/cards.ts` | `RULES` (every number of section 2), the 60 people by craft, the cakes, the 20 jobs |
| `src/content/theme/names.ts`, `look.ts` | every name; every colour, ornament and icon id (recovered) |
| `src/content/theme/uk.ts` | every UI string, the how-to, the first-game hints, and the functions that build sentences with the right cases and plurals |
| `src/content/theme/fit.ts` | the width of a text in Rubik without a browser (`textWidth`, `wrap`, `fits`); the tests use it to prove that every name fits its place |
| `src/engine/rules.ts` | the rules as pure functions on a state or a view: `previewTurn`, `legalTurns`, `whoComes`, `callMax`, `covered`, `doable`, `onlyPass` |
| `src/engine/engine.ts`, `view.ts`, `plausible.ts` | `newGame`, `applyIntent`, `legalIntents`, `resultOf`; `viewFor`; `plausibleGame` |
| `src/engine/replay.ts` | `entriesBetween` and `applyEntry`: the steps from one view to the next, for the playback of section 6 |
| `src/engine/testkit.ts` | `scene({ row, mine, theirs, tasks, next, ... })`: a hand-made state for tests |
| `src/ai/bot.ts` | `chooseIntent(rules, view, level)` for both bots |
| `scripts/balance.ts`, `docs/BALANCE.md`, `docs/balance-report.md` | the sim and what it measured |

`src/art/**` was drawn on its own branch from section 10 and is given too: import from `src/art/theme/index.ts`. If something in a given file looks wrong, write it down in `docs/DEVIATIONS.md` and report it; do not quietly change it.

---

## 1. Pillars

1. **One screen, one decision.** The whole table is visible at once: three jobs, eight people on the path, two fires. A turn is: tap somebody, read one sentence, press one button.
2. **You see the turn before you make it.** Who comes, who walks back, which job becomes possible and what the neighbour could do next are shown before the confirm. The engine carries out exactly the same preview.
3. **The crew walks back.** This is the one mechanic that needs explaining: after a job its crew returns to the path, so every scoring move hands the neighbour a ready group. The game shows it every time as a small walk.
4. **The people are the fun.** Sixty nicknames with sixty faces. The cards are big, the names are readable, and the log tells the evening with their names.
5. **The deck is the sun.** No round counter: the sun goes down as the deck runs out.
6. **Server-authoritative.** The hub runs the pure engine and sends each seat its view. The same engine runs in the browser for the bot and one-phone modes.

**What makes it its own.** The crew that walks back; the eight-place path; the ten seats; open jobs with mixed crews; the deck as a sunset clock; people known only by nicknames. Crafts have no abilities: they differ only by how many there are and by what the jobs ask for. Points come only from jobs. There are no tribe colours on people, no own or foreign colours, no people scored in the other camp, no trophies, rites or end-game multipliers, no special card that ends the game, and no board with people below and goods above. **Do not add any of these.** The tribe is invented and the jokes are about universal human habits.

## 2. Rules (exact)

All numbers come from `RULES` in `src/content/cards.ts`. The engine is the source of truth; this section describes it. English names here are the code names; the Ukrainian words are in 3.1.

### 2.1 Things
- **The deck:** 64 cards: 60 people in five crafts (`r1` boat people 14, `r2` weavers 13, `r3` cooks 12, `r4` storytellers 10, `r5` fire keepers 11) and 4 honey cakes.
- **The path** (`row`): one shared row, oldest first, room for **8** cards.
- **Two fires** (`camps[seat].home`): the people who came, in the order they sat down, room for **10**.
- **The jobs:** 20 (2.8), shuffled into a pile; **3** lie open.

### 2.2 Start
The seed shuffles the deck and the job pile and flips the coin for the first mover. Three jobs are laid open, **four cards** are laid on the path (whatever they are, a cake too). Then the first turn begins, with an arrival like every other turn, so the first mover chooses among five cards.

### 2.3 A turn
1. **Somebody arrives.** The top card of the deck walks onto the end of the path by itself. If the path now holds nine, the oldest card leaves the game.
2. **One extra look, if you like** (`flip`, «Хто ще йде?»): one more card arrives the same way. At most once a turn, before your move; it cannot be taken back, and the neighbour sees it too.
3. **Your move**, exactly one of:
   - **Call a craft** (`call`, 2.4);
   - **Take a cake** (`lure`, 2.5);
   - **Pass** (`pass`), only when there is nobody to call and nobody to lure (2.6).
4. **One job, if you like**, in the same confirm (2.7).
5. **Limits** (2.7): the fire first, then the path.
6. The turn passes to the neighbour.

### 2.4 A call
Name a craft that stands on the path. Up to **2 + the number of that craft already at your fire** come, the oldest on the path first. They sit down in that order as your newest. Everybody who can come does come: the player does not choose fewer.

### 2.5 The honey cake
Instead of a call, take a cake from the path (the oldest one if there are several) and name a craft that sits at the neighbour's fire: **the neighbour's newest person of that craft** moves to you as your newest. The cake leaves the game. This is the only mischief in the game and it moves one person. A cake cannot be taken while the neighbour's fire is empty.

### 2.6 Passing
Legal only when no person stands on the path and no cake can be used. It is very rare, because somebody arrives every turn until the deck is empty: it came up twice in 16 000 bot games. A pass may still do a job.

### 2.7 A job, and the limits
- After the call (or the cake, or the pass) you may do **one** open job whose whole crew sits at your fire, newcomers included. You take its points. It is never forced.
- **The crew walks back** to the end of the path. From each craft the longest-seated go; they walk in the order they sat.
- Then **the fire:** if more than ten sit there, the longest-seated walk back to the end of the path until ten are left. The job comes first, so its crew makes room.
- Then **the path:** if more than eight stand there, the oldest leave the game until eight are left.
- Then a new job from the pile is laid into the empty slot. When the pile is empty the slot stays empty.

### 2.8 The jobs
Crafts: r1 Човнярі, r2 Ткачі, r3 Кухарі, r4 Казкарі, r5 Вогнярі (names in `ROLE_UK`).

| id | Name (`TASK_UK`) | Crew | Points |
|---|---|---|---|
| t01 | Латка на вітрило | 2 r1, 1 r2 | 3 |
| t02 | Ковдра для малечі | 2 r2, 1 r4 | 3 |
| t03 | Юшка на всіх | 2 r3, 1 r5 | 3 |
| t04 | Плітки за вечерею | 2 r4, 1 r3 | 3 |
| t05 | Дрова з того берега | 2 r5, 1 r1 | 3 |
| t17 | Сніданок на плоту | 1 r1, 1 r3, 1 r4 | 3 |
| t18 | Чай під ковдрою | 1 r2, 1 r3, 1 r5 | 3 |
| t06 | Човен з іменем | 3 r1, 1 r4 | 5 |
| t07 | Сітка на рибу | 3 r2, 1 r3 | 5 |
| t08 | Копчена риба | 2 r3, 2 r5 | 5 |
| t09 | Вечір страшних історій | 2 r4, 2 r5 | 5 |
| t10 | Нове вітрило | 2 r1, 2 r2 | 5 |
| t19 | Постіль для гостей | 2 r2, 1 r3, 1 r5 | 5 |
| t11 | Велика риболовля | 3 r1, 2 r3 | 7 |
| t12 | Навіс від дощу | 3 r2, 2 r1 | 7 |
| t13 | Вечеря з довгими промовами | 3 r3, 2 r4 | 7 |
| t14 | Велике вогнище | 3 r5, 1 r3, 1 r4 | 7 |
| t20 | Нічна переправа | 2 r1, 2 r5, 1 r4 | 7 |
| t15 | Свято до ранку | 2 r3, 2 r4, 2 r5 | 10 |
| t16 | Великий човен під вітрилом | 3 r1, 3 r2 | 10 |

Points follow the crew: three people 3, four 5, five 7, six 10. People asked for over all jobs: r1 19, r2 17, r3 17, r4 13, r5 16, in step with how many of each exist. How many of the 20 get done depends on how the two play: 10.6 a game between two strong bots, 17.9 between two greedy ones (`docs/BALANCE.md`).

### 2.9 End and winner
- The deck is the sun. When its last card arrives (by itself or by an extra look) the current round becomes the last: **the game ends when both have had equally many turns**. If the first mover saw the last card, the second mover still gets a turn, without an arrival; if the second mover saw it, the game ends with that turn.
- **More points win. Equal: more people at the fire. Still equal: the one who moved second.** There is never a draw.
- **Rematch** (`again`, both agree): a new seed, a new deal, the loser moves first.

### 2.10 Details the recovered summary left open, and how they are settled
All tested in `engine.test.ts`; numbers in `docs/BALANCE.md`.

| Question | Decision | Why |
|---|---|---|
| Cards on the path at the start | 4 | one full row of the screen; first mover 49.4% (strong bots) and 51.6% (greedy bots) |
| Are cakes kept out of those four? | no | nothing to explain; an early cake simply waits |
| Does the first turn have an arrival? | yes, like every turn | no exception to learn |
| May I call fewer than could come? | no | one decision less; the preview shows who comes |
| Which people of the crew go? | the longest-seated of each craft | the same «who sat longest goes first» as at a full fire |
| Job or fire limit first? | the job | a crew that leaves makes room |
| Fire or path limit first? | the fire | those who walk back are part of the crowd on the path |
| Which cake is used? | the oldest on the path | it would be the next to leave |
| A used cake | leaves the game | nothing to keep track of; four cakes are four tricks a game |
| May a cake turn do a job? | yes | the job belongs to every move |
| May I look and then take a cake? | yes | the look comes before the move, whatever the move is |
| May I pass because I like it? | no | a call always helps, and nobody has to wonder whether to stall |
| A new job: when is it seen? | after the turn, by both | the preview cannot promise it |
| The job pile runs out | the slot stays empty | rare between careful players |

### 2.11 What differs from the recovered text
- The recovered summary said that all jobs together ask for 16 weavers. Its own table adds up to 17, and the crews to 82, so the table is right and 17 stands here.
- It said that a game uses 10 to 16 jobs. Measured with the new bots: 6 to 20 (`docs/BALANCE.md`).
- The hint line is two lines high from 600 px of height up, as in the sketch, so the cards are 148 px high at 360x640 instead of 150 (4.3).
- «4/10» moved from the corner of my fire, where the fifth craft cell stands, to a button in the action bar (4.3).
- The people in the sheets are full cards with their names instead of mini cards (4.4).
- New: the playback of a turn (6), so that the crew's walk back is seen on both phones.

## 3. Learnability

### 3.1 The words of the game
Few, plain, and each one is drawn on the screen. No other themed term may appear in the UI.

| On screen | Code | What it is |
|---|---|---|
| стежка | `row` | the shared path of eight places |
| вогнище | `home` | a player's fire |
| людина, люди | person | a card with a nickname |
| ремесло: човнярі, ткачі, кухарі, казкарі, вогнярі | `role` | the five crafts |
| покликати | `call` | the usual move |
| справа, гурт | `task`, crew | a job and the people it needs |
| коржик, пригостити | cake, `lure` | the honey cake |
| колода, сонце | `deck` | the deck and the clock |
| хід, коло, очки | turn, round, points | |
| сусід | the other player | also in generic texts, whoever plays |

### 3.2 What is always on the screen
- whose turn it is: the chip, and the path is dimmed to 75% on the opponent's turn;
- what I can do now: the hint line, never empty;
- how many I may call: «до 3» under every craft of my fire;
- what every job still needs: hollow pips;
- how much of the evening is left: the sun and the number of cards;
- before a confirm: who comes and in what order, which job, who walks back, what the neighbour could finish next.

### 3.3 First-game hints (`UK.tips`, `src/game/tips.ts`, `<TipLayer>`)
Small bubbles anchored to the zone they talk about, one at a time, each shown **once per device**; a bubble has the button `btnGotIt` and the link `tipsOff`. Switchable on the Title and in the how-to footer (`hintsToggle`). Storage: `tribe.hints` = `{ off: boolean, seen: TipId[] }`. A bubble never blocks input: a tap anywhere else also dismisses it, counts as seen, and goes through. Not shown under `?debug` unless `__tribe.ui.hints(true)`. Never while a playback (6) runs. Copy the mechanism from `kahli/src/game/tips.ts` and `kahli/src/ui/game/Tip.tsx`.

`tipFor(view, ui, hints): TipId | null` is pure; the first row that applies and has not been seen wins:

| `TipId` | When | Anchor (`data-testid`) | Text (`UK.tips[id].p`) |
|---|---|---|---|
| `call` | my turn, nothing picked, I have made no move in this game | `row` | «Торкнися людини на стежці. До тебе прийдуть люди її ремесла, але спершу не більше двох.» |
| `job` | a move is picked and its preview has `possible.length > 0` | `tasks` | «Справу можна зробити цим самим ходом, одну за хід. Щоб відкласти її, торкнися картки справи.» |
| `threat` | a move is picked and its preview has a threat, `job` seen | `tasks` | «Позначку «зможе сусід» видно на справі, яку після твого ходу легко зробити навпроти.» |
| `crew` | the log has a `task` entry (anybody's) and it is the first of the game | `row` | «Хто зробив справу, той знову стоїть на стежці. Тепер цей гурт може покликати будь-хто з вас.» |
| `more` | my turn, nothing picked, somebody of a craft I already have stands on the path | `my-home` | «Кожен, хто вже сидить у тебе, приведе ще одного свого. Скільки прийде щонайбільше, написано під ремеслом.» |
| `cake` | my turn, nothing picked, a cake on the path, the neighbour's fire is not empty | the cake's `card-l<n>` | «Торкнися коржика, щоб пригостити когось від сусіднього вогнища. Ця людина перейде до тебе, але кликати цього ходу вже не вийде.» |
| `look` | my turn, nothing picked, `flipsLeft > 0`, the deck is not empty, I have made at least two moves | `btn-flip` | «Раз за хід можна вивести на стежку ще одну картку. Назад її не повернути, і сусід теж її побачить.» |
| `rowFull` | my turn, the path holds 8 | the card in place 0 | «На стежці вісім місць: коли прийде ще хтось, найдавніша картка вийде з гри. На ній так і написано.» |
| `homeFull` | my fire holds 8 or more | `btn-home` | «Місць десять. Сяде одинадцята людина, і на стежку повернеться та, що сидить у тебе найдовше.» |
| `last` | `view.lastRound` | `sun-bar` | «Колода порожня, нових людей не буде. Дограйте коло, щоб ходів у вас було порівну, і рахуйте очки.» |

At most one new tip per turn of mine, so that the first turns are not a lecture.

## 4. Screens and flows

Portrait only, 360x640 minimum, designed so that the game screen fits in 360x560 (Chrome with the address bar). No page scroll on the game screen; `100dvh`. No horizontal scroll anywhere. Every tappable thing is at least 44x44 px. Routing is by state: no session → Title; seated alone → Lobby; `view.phase === 'play'` → Game; `'done'` → Result (after the last playback and the reveal).

### 4.1 Title (`title-screen`)
```
+----------------------------------+
|   (two fires on two banks, 10.7) |
|          ДВА ВОГНИЩА             |
|     Одна стежка, два вогнища     |
|  Над річкою живе плем'я, де…     |
|  Твоє ім'я                       |
|  [ Оля_________________ ]        |
|  [    Нова гра на двох      ]    |
|  Ігри в цій мережі               |
|  [ Гра 1111 · Андрій чекає   > ] |
|  Код гри [ 1111 ] [Приєднатися]  |
|  Гра з ботом                     |
|  [ Бере, Що Ближче · Хапає…  ]   |
|  [ Бачить Наперед · Рахує…   ]   |
|  [ Удвох на одному телефоні  ]   |
|  [Як грати]   Підказки: увімкнено|
+----------------------------------+
```
As the other games' Title: the socket opens when the screen mounts; open rooms come from `rooms` frames; without a hub the online part shows `UK.offline` and the local buttons still work. A saved online session (`tribe.session`) is rejoined automatically; a saved local game (`tribe.local`) shows `btnResume`. Name: max 16 characters, `tribe.name`, default `UK.defaultName`. `?room=1111` prefills the code. The how-to opens by itself once per device (`tribe.howto`). Under the title art a row of three person cards at 72 px wide, slightly fanned: `p50`, `p28`, `p01`. The page may scroll.

Test ids: `title-screen`, `name-input`, `btn-create`, `room-<code>`, `code-input`, `btn-join`, `btn-bot-greedy`, `btn-bot-strong`, `btn-hotseat`, `btn-resume`, `btn-howto`, `hints-toggle`.

### 4.2 Lobby (`lobby-screen`)
Seated, the second seat empty: `lobbyTitle`, the code in big digits (`room-code`), `UK.lobbyWaiting`, `btn-leave`. Art: `<TitleArt>`. When the second player sits down the hub creates the game and both phones go straight to the Game screen (no ready step).

### 4.3 Game (`game-screen`)
```
+------------------------------------+ y
| ТВІЙ ХІД        Оля  12 : 9  Андрій|   0  top bar 32: turn chip; the score (one button)
| ▲▲ ▲      ☀            ▲ ▲▲  · 23  |  36  sun bar 22: pines, the sun going down, cards left
|------------------------------------|
| Андрій   ⛵2  ◆0  ◡1  ☾1  ▲3   ✦2 >|  62  opponent strip 44: five craft cells with counts,
|------------------------------------|      jobs done; one button, opens the sheet
| [Юшка на всіх][Нове вітрило][Свято]| 110  jobs 62: three cards 112 wide: name,
| [ ◡◡▲     ✦3 ][⛵⛵◆◆  ✦5 ][◡◡☾☾▲▲✦10]|      crew pips (hollow = I miss it), points
|------------------------------------|
| [face] [face] [face] [face]        | 176  the path: 8 fixed places, 4 x 2,
| [name] [name] [name] [name]        |      cards 83 x cardH (116 at 360x560),
| [face] [face] [face] [ ·  ]        |      oldest top-left, newest last;
| [name] [name] [name] [вільно]      |      an empty place is a dashed outline
|------------------------------------|
|  ⛵ 1     ◆ 2     ◡ 0    ☾ 0    ▲ 1  | 416  my fire 60: five craft cells: icon, my count
|  до 3    до 4    до 2   до 2   до 3 |      (big), «до N» (how many I may call now)
|------------------------------------|
| Торкнися людини на стежці, щоб…    | 480  hint line 20 (36 from 600 px of height up)
| [ Хто ще йде? ]  [4/10] [≡] [?]    | 504  action bar 52: the look; my seats, log, how-to
+------------------------------------+ 556
```
(The glyphs stand for the craft icons: ⛵ boat, ◆ weave, ◡ bowl, ☾ moon, ▲ flame; ✦ is the points spark. The UI uses the SVG icons of 10.3, never emoji or font glyphs.) `docs/sketch/screen.png` is this screen with a move picked.

**Vertical budget:** top bar 32, sun bar 22, opponent strip 44, jobs 62, my fire 60, hint line `hintH`, action bar 52, eight gaps of 4; the path is `2 x cardH + 4`. With `H` the visual viewport height: `hintH = H >= 600 ? 36 : 20` and `cardH = clamp(104, floor((H - 308 - hintH) / 2), 150)`: 116 at 360x560, 128 at 600, 148 at 640, 150 on a Pixel 7 (the spare height goes into the gaps around the path). Below 600 px a two-line text grows upwards over the lower edge of my fire: while a move is picked nobody needs «до N». **Horizontal:** side padding 8, three gaps of 4, card width `floor((W - 16 - 12) / 4)` = 83 at 360, 96 on a Pixel 7 (412). Put these numbers into one pure `layoutFor(W, H)` with a test.

- **Top bar** (`top-bar`): the chip (`turn-chip`) `turnYours` / `turnTheirs` / `turnBot`, names through `shortName`; when `lastRound` and it is my turn, `lastRoundChip` in ember. Right: the score button (`btn-score`): me first, then the neighbour: both names (`shortName`) and both numbers, the leader's bold; opens the score sheet.
- **Sun bar** (`sun-bar`): the evening clock, drawn as in 10.6: a strip of sky with pine silhouettes, the sun at `x = 12 + (W - 24 - 40) * (1 - deckLeft / deckTotal)`, sinking as it goes; on the right the number `deckLeft` (aria `sunAria` with `plural(n, NOUNS.card)`). With `lastRound`: no sun, an afterglow, and the text `sunLast` / `sunLastYou`. Not a button.
- **Opponent strip** (`opp-strip`, one button): `shortName`, five craft cells in order (`opp-<role>`: icon on the craft's colour, 22 px, with the count beside it, 15 px bold; a count of 0 is dimmed), then a spark with the number of jobs done. Opens the opponent sheet.
- **Jobs** (`tasks`; cards `task-<id>`; an empty slot `task-empty-<i>` reads `taskSlotEmpty`): three `<JobCard>`s (10.5). The crew is a row of craft pips: solid as many as `covered(home, task)` says, the rest hollow. While a move is picked the pips are counted for `[...home, ...preview.come]`, so the call visibly fills them. A job whose whole crew I hold has the ember outline (`hot`), pulses softly and carries the tag `taskReady`. A job the neighbour could do with the people they already hold carries a small red dot (`theirs`, from `doable(tasks, their home)`). The two tags (`taskReady`, `taskThreat`) are drawn by the screen: 9 px Rubik 700, 13 px high, hanging from the middle of the card's lower edge (top at y 56, so that no pip is covered), above the path. Tap: 5.1 while a move is picked and the job is possible, otherwise the job sheet.
- **The path** (`row`; places `row-slot-<i>`, `i` = 0..7; a card inside is `card-<id>`): eight fixed places filled in order of arrival; after any change the cards close ranks (slide, 200 ms). Person card: 10.4. Cake: 10.5. When the path holds 8 and cards are still coming (`deckLeft > 0`), the card in place 0 carries the small tag `rowOldest`. A card that arrived since my last turn carries the ribbon `cardNew` (5.4).
- **My fire** (`my-home`; cells `home-<role>`): five craft cells, each a button 64x60: the craft icon on its colour with the ornament under it, my count (20 px, bold), and `capShort` («до 3», from `callMax`) under it. A cell whose craft is on the path has a brighter outline; tapping it is the same as tapping a person of that craft on the path; a long press opens the craft sheet. The cells fill the panel, as in the sketch; how many seats are taken stands in the action bar.
- **Hint line** (`hint-line`): 13 px; which text when: 5.1.
- **Action bar** (`action-bar`): 5.1. `btn-home` (the people icon over `mySeats` «4/10», 11 px, aria `mySeatsAria`, in `--ember` from 8 up; opens my home sheet), `btn-log` (≡) and `btn-help` (?) are 44x44 each, on the right.

### 4.4 Sheets
Sheets slide up over the game (200 ms) and close on the button, on the backdrop and on the Android back gesture. All carry the blanket border on top.
- **Opponent sheet** (`opp-sheet`): `oppTitle`; their people as `<PersonCard width={76}>`, four in a row, in seat order (narrower cards would not hold the longest nicknames); `homeOrder`; `doneTitle` with their jobs as small rows (name, points), or `doneEmpty`.
- **Home sheet** (`home-sheet`): the same for me, `homeTitle`.
- **Job sheet** (`task-sheet`): the job card at double size; `taskNeeds` with `crewText(task.crew)`; `taskMine` or `taskMiss` with `crewText` of what is missing; `taskTheirsReady` or `taskTheirsMiss` with `missingText(n)`; `taskAfter`; `taskPile`.
- **Craft sheet** (`role-sheet`, long-press on a craft cell of my fire): `ROLE_UK[role].many`, `.about`, `roleTotal`; four rows: on the path, at my fire, at the neighbour's, still to come (`view.deck.people[role]`); `roleCap`.
- **Score sheet** (`score-sheet`): two columns of done jobs with points and the sums.
- **Log sheet** (`log-sheet`): 5.5.
- **How to play** (`howto-sheet`): 4.6.
- **Leave** confirm (`leave-confirm`): `leaveConfirm` (online) or `leaveConfirmLocal`. Reached from the how-to footer and from the Android back gesture on the game screen.

### 4.5 Result (`result-screen`), phase `done`
The last turn's playback (6), then the staged reveal (12), then:
```
+----------------------------------+
|      (two fires, 10.7)           |   the winner's fire has a big halo
|        Перемога твоя!            |   `result-headline`
|     Оля             Андрій       |
|  Видно з того     Люди підсі-    |   UK.titles[result.titles[seat]]
|  берега           дають самі     |
|      34               28         |   `result-score-<seat>`, Rubik 900 40 px
|  Юшка на всіх  3  Чай під…    3  |   jobs in the order they were done
|  Нове вітрило  5  Нічна…      7  |
|  …                               |
|  Люди біля вогнища  4 : 6        |   only shown when it decided the game, else small
|  Ходів: 38 · справ: 11           |
|  Грали 24 хв                     |
|  [      Ще один вечір       ]    |   `btn-again`
|  [        На головну        ]    |   `btn-title`
+----------------------------------+
```
After my «Ще один вечір» the button shows `btnAgainWait`; the other phone shows `againPartner` and `againNote`. In bot and hot-seat modes one tap restarts. The job lists may scroll inside their columns; the buttons stay visible.

### 4.6 How to play: five short pages (`howto-sheet`)
A pager: one card per page (`howto-page-<id>`), dots, `btnNext` / `btnPrev`, swipe. `UK.how[i]`: heading `h`, text `p` (at most 270 characters, enforced by a test), under it a **live example**: a scene of 328x150 built from the real art components that plays by itself in a loop of about 4 s; its caption is `ex`. Under `prefers-reduced-motion` a still of its last frame.

| # | `id` | The scene |
|---|---|---|
| 1 | `goal` | the sun bar: the sun rolls to the pines while the number falls; two fires light up under it |
| 2 | `call` | four cards on the path (boat, cook, boat, boat) and a fire with one boat person: three boat people fly to it, the cell reads 1 → 4 |
| 3 | `job` | «Нове вітрило» with four solid pips flips, «+5» rises, and its four people waddle back to the path |
| 4 | `extra` | a cake on the path; «Спить До Обіду» slides from the right-hand fire to the left one; then the deck shows one more card |
| 5 | `end` | a full path: a ninth card arrives, the oldest slides out |

After the last page: `howTip`. Footer: the hints toggle and, in a game, `btn-leave`.

### 4.7 Connection states
`connecting` on the Title; a thin banner (`net-banner`) `reconnecting` over the game while the socket is down (the screen stays, input is disabled); `offline` after 15 s with no hub; `partnerAway` / `partnerBack` toasts. A pick in progress survives a reconnect; it is dropped only if it is no longer legal.

## 5. A turn, step by step

All of this is local UI state. Nothing reaches the session before a confirm button, except the extra look.

### 5.1 Pick, read, confirm
State: `sel: Selection | null` in the store (WS-A's block): `{ kind: 'call' | 'lure' | 'pass'; role: Role | null; task: TaskId | null }`. A `lure` with `role: null` means that the cake is taken and nobody is chosen yet. Pure functions in `src/game/pick.ts` (tested):
```ts
export type Tap = { sel: Selection | null } | { why: string } | { open: TaskId };     // why = a toast text from UK; open = its job sheet
export function tapCard(rules: Rules, view: GameView, sel: Selection | null, id: CardId): Tap;      // a person = call their craft; a cake = lure
export function tapRole(rules: Rules, view: GameView, sel: Selection | null, role: Role): Tap;      // a craft cell of my fire
export function tapGuest(rules: Rules, view: GameView, sel: Selection, role: Role): Tap;            // whom to lure
export function tapTask(rules: Rules, view: GameView, sel: Selection | null, task: TaskId): Tap;    // choose it, drop it, or open its sheet
export function intentOf(sel: Selection): TurnIntent | null;                                        // null while the lure has no role
export function previewOf(rules: Rules, view: GameView, sel: Selection): TurnPreview | null;        // previewTurn(rules, view, view.you, intent)
export function stillLegal(rules: Rules, view: GameView, sel: Selection): boolean;                  // after a new view
export function idleSel(rules: Rules, view: GameView): Selection | null;                            // a pass (with the best job) when only a pass is legal, else null
export function pipsOf(task: Task, home: CardId[]): { crew: Role[]; have: boolean[] };               // the props of <JobCard>, from covered()
```
1. **Tap a person on the path** (or a craft cell of my fire): the craft is picked. Everybody who would come gets the state `coming` with an order number (1, 2, 3); others of the craft who would not come this time get `staying`; the rest is `dim`. The same tap again, or `btn-undo`, clears the pick; a tap on another craft moves it.
2. **The best possible job is chosen at once** (`preview.possible[0]`), because almost always the player wants it: its card gets the solid ember outline, its crew at my fire is marked. A tap on that job card drops it («зачекає»), a tap on another possible job switches to it, a tap on a job that is not possible opens its sheet.
3. **Read:** the hint line shows `previewText(intent, preview)`: `main`, and when no job is chosen also `note` under it (12 px). The job cards show the pips with the newcomers counted; a job in `preview.threats` carries the tag `taskThreat` («зможе сусід») at its lower edge; the people in `preview.back` are named in the note; cards in `preview.leave` get the state `pushed` with the tag `cardPushed`.
4. **Confirm** (`btn-confirm`, 242 px, ember) with `confirmText(intent, preview)`: «Покликати двох», «Покликати і зробити: +5». It sends the intent and clears the pick. The next `state` frame is the truth and is played back (6); on `rejected` the error toast is shown and the pick is cleared. No undo after the confirm.

| Situation | Hint line | Action bar |
|---|---|---|
| my turn, nothing picked | for 6 s or until my first tap `changedText` (5.4), then: `pickHintReady` when `doable(tasks, my home)` is not empty; else `pickHintLook` when a look is possible; else `pickHint` | `btn-flip` (188 px, the eye icon), `btn-home`, `btn-log`, `btn-help` |
| a craft is picked | `previewText` | `btn-undo` (92 px), `btn-confirm` |
| a cake is taken, nobody chosen | `lureHint` | `btn-undo` |
| a guest is chosen | `previewText` | `btn-undo`, `btn-confirm` |
| only a pass is legal | `passText`, or `passTextTask` when a job can be done | `btn-pass` (it is the confirm: `confirmText`; 196 px when `btn-flip`, 140 px without its icon, stands beside it because a look is still possible, else the full width) |
| the opponent's turn | `waitTheirTurn` / `waitBot`; the last line of my own move stays for 2 s | `btn-home`, `btn-log`, `btn-help` |

Taps that do nothing explain themselves in a toast: on the opponent's turn `whyNotYourTurn`; a craft cell with nobody of it on the path `whyNobody`; a cake while the neighbour's fire is empty `whyNoGuest`. A sheet can be opened at any time.

### 5.2 The honey cake
A tap on a cake takes it: the card gets `coming` without a number, and **the lure panel** (`lure-panel`) replaces my fire panel (the same 60 px): one button per craft that sits at the neighbour's fire (`lure-<role>`, at least 60x56), with the mini portrait of the person who would come (`whoIsLured`) and the craft icon. The hint line says `lureHint`. A tap on a guest picks them and shows the preview as in 5.1; their button gets the ember ring. `btn-undo` first drops the guest, then the cake.

### 5.3 One more look (`btn-flip`)
Sends `{ t: 'flip' }` at once, with no confirm: a look costs nothing but the surprise, and the first-game hint `look` says that it cannot be taken back. The new card slides in from the sun bar with the ribbon `cardNew`; if it pushed the oldest card out, that is shown too. Then the button is disabled and reads `flipNone` («Лише раз за хід»), or `flipDeckEmpty` when the deck is empty. A look clears nothing: it is offered only while nothing is picked.

### 5.4 «What changed» after the opponent's turn
`seenSeq[seat]` (in the store, by seat, so that it also works in hot seat) is set to `view.seq` whenever that seat's move is accepted. When a view arrives in which it is my turn:
- the playback (6) shows what the opponent did, step by step;
- after it, every card on the path that came since `seenSeq` (from `arrive`, `task` and `back` entries) carries the ribbon `cardNew` until my first tap; the ring pulses twice;
- the hint line shows `changedText(entries, foe, name)` for 6 s or until my first tap: «Андрій кличе двох кухарів і робить «Юшку на всіх»: +3.»;
- if I lost somebody to a cake: the toast `toastLured`;
- `toastYourTurn` and `navigator.vibrate(30)`.
Pure: `src/game/changes.ts` `changesSince(view, seenSeq): { entries: LogEntry[]; fresh: CardId[]; lured: CardId | null }` (tested). Under `prefers-reduced-motion` nothing pulses; the sentence and the ribbons stay.

### 5.5 The log (`log-sheet`)
`view.log` newest first, grouped by turn (`logTurn` with the turn number and `nick(name)`), one line per entry from `logText(entry, names)`, with the craft icon in front of `call` and `lure` lines and the spark in front of `task`. The view keeps the last 120 entries, about the last 25 turns.

### 5.6 Hot seat
Nothing is hidden in this game, so there is no curtain. The session shows the view of the seat to move; "my fire" is that seat's fire. The turn chip reads `turnTheirs` with the mover's name, `hotseatBanner` replaces the empty hint line's first sentence for 2 s, and when the seat changes the strip and my fire swap with a 300 ms slide and the toast `hotseatPass`.

## 6. The playback: a turn is shown, not just applied

Both phones show every turn as a short sequence, so that the crew's walk back is seen and never read about. `entriesBetween(RULES, shown, next)` gives the log entries between the view on the screen and the new one; `applyEntry(table, entry)` gives the table after each. The screen draws the running table and only at the end switches to the new view (they are equal; a test proves it).

`src/game/playback.ts` (pure, tested): `playbackOf(rules, shown, next): { entry: LogEntry; ms: number }[] | null` (null = show the new view at once). `Playback.tsx` runs it through the store (`play: { table, entry } | null`).

| Entry | ms | What moves |
|---|---|---|
| `call` | 300 + 80 per person | the called cards fly to the fire (mine: the craft cell; theirs: the strip), oldest first; the cell bumps (1.15 → 1) and counts up |
| `lure` | 450 | the cake shrinks to nothing; the person's card (56 px wide, no name) slides across the screen from one fire to the other |
| `task` | 500 + 80 per person | the job card flips and shrinks towards the score, which ticks up; the crew walks from the fire to the end of the path one by one, 80 ms apart, 250 ms each, with a two-step waddle (±3°) |
| `back` | 250 + 80 per person | the same walk, without the job |
| `leave` | 250 | the oldest slide left and fade; the rest close ranks |
| `open` | 300 | the new job flips in |
| `arrive` | 250 | the new card slides in from the sun bar; the sun moves one step |
| `last` | 600 | the sun sinks behind the pines, the sky turns to afterglow; toast `toastLast` |
| `pass`, `start` | 0 | |

- My own confirmed move plays the same way, up to the opponent's arrival.
- A tap anywhere skips to the end. While it plays, input on the table is ignored (the tap only skips).
- If a newer view arrives during a playback (a bot answers after about a second), its steps are appended and what is still waiting plays at double speed. With more than two turns waiting, jump to the newest view.
- After a reload or a long absence `entriesBetween` returns null and the new view is simply shown.
- Reduced motion: every step is an instant change, 150 ms apart.

## 7. State model and engine

Types: `src/shared/types.ts` (given). The engine is pure; `applyIntent` never mutates its input.
```ts
// src/engine/engine.ts
export function newGame(rules: Rules, seed: number, opts?: { first?: Seat; game?: number; now?: number }): GameState;
export function applyIntent(rules: Rules, s: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome;
export function legalIntents(rules: Rules, s: GameState | GameView, seat: Seat): Intent[];
export function allCards(s: GameState): CardId[];                       // always the 64, each once
export function resultOf(rules: Rules, s: GameState): Result;
// src/engine/rules.ts: on a `Table`; a GameView is one as it is, a GameState through tableOf(s)
export function previewTurn(rules: Rules, t: Table, seat: Seat, intent: TurnIntent): { ok: true; preview: TurnPreview } | { ok: false; error: IntentError };
export function callMax(rules: Rules, home: CardId[], role: Role): number;
export function whoComes(rules: Rules, row: CardId[], home: CardId[], role: Role): CardId[];
export function whoIsLured(theirs: CardId[], role: Role): CardId | null;
export function covered(home: CardId[], task: Task): RoleCount;          // solid pips
export function doable(tasks: (TaskId | null)[], home: CardId[]): TaskId[];   // best first
export function onlyPass(t: Pick<Table, 'row' | 'camps'>, seat: Seat): boolean;
// src/engine/replay.ts
export function entriesBetween(rules: Rules, prev: GameView | null, next: GameView): LogEntry[] | null;
export function applyEntry(t: Shown, e: LogEntry): Shown;
```

### 7.1 State
`GameState`: `deck` and `pile` (arrays, taken from the end; with `seed` and `rs` the only hidden things), `row`, `tasks` (three slots), `gone`, two `Camp`s (`home`, `score`, `done`), `opener`, `turn`, `turnNo` (odd = the first mover's), `flipsLeft`, `lastRound` (= the deck is empty), `phase`, `log` (the newest 120 entries), `seq`, `again`, timestamps. **Cards are conserved:** deck + path + gone + both fires are the 64 cards, always; pile + slots + done jobs are the 20 jobs, always; a score is the sum of its done jobs. `plausibleGame` checks all of that.

### 7.2 Intents
| Intent | Checks, in order | Effect |
|---|---|---|
| `flip` | phase else `bad_phase`; my turn else `not_your_turn`; `deck_empty`; `no_flips` | one more arrival |
| `call` | phase, turn; somebody of that craft on the path else `no_people`; then the job: open else `no_task`, crew complete else `no_crew` | 2.4, 2.7, the turn passes |
| `lure` | phase, turn; `no_cake`; `no_target`; the job as above | 2.5, 2.7, the turn passes |
| `pass` | phase, turn; `must_act`; the job as above | 2.7, the turn passes |
| `again` | `done` else `bad_phase` | sets my vote; both on → `newGame`, `game + 1`, the loser first |

Log entries of a turn, in order: `arrive` (and `leave`, `last`) at its start and for a look (`look: true`); then `call` / `lure` / `pass`; `task`; `back`; `leave`; `open`. The next turn's `arrive` follows in the same state frame.

### 7.3 Views
`viewFor(rules, s, seat)`: the whole state **except** `seed`, `rs`, `deck` and `pile`. Added: `you`, `yourTurn`, `deckLeft`, `deckTotal`, `deck` (how many of each craft are still to come: anyone could count it), `pileLeft`, `result` (in `done`). Both seats get the same picture apart from `you` and `yourTurn`. The tests check that no id of a hidden card or job appears anywhere in a view.

**The UI never re-implements a rule:** `previewTurn(RULES, view, view.you, intent)` is what the engine will do. The two things a preview cannot know are the job that will be laid open and the card that arrives next; `threats` leaves them out and is otherwise exact (it even counts that a full path loses its oldest card on the next arrival).

## 8. Wire protocol, hub, persistence, reconnect

`src/shared/wire.ts` (given). JSON text frames over WebSocket at `/ws`, as kahli's, with two differences: `app: 'tribe-hub'`, and `create`, `rooms` and `RoomView` have no `free`.

`parseIntent` (strict, exact keys per type, anything else → `bad_frame`): `flip`: nothing else; `call`, `lure`: `role` one of `ROLES`, `task` null or `isTask`; `pass`: `task` null or `isTask`; `again`: `on` boolean.

Copy from `kahli/server/` and adapt: `hub.ts`, `rooms.ts`, `parse.ts`, `store.ts`, `static.ts`, `lanInfo.ts`, `qrcode-terminal.d.ts`, `testkit.ts` and their tests.
- Default port **5311** (`HUB_PORT`); the same CLI flags: `--port --host --dist --data --no-static --no-qr --no-save --code --seed`.
- Room rules as kahli (`create`: the first free room gets the home code `1111`; `join`; the game starts when both seats are filled; `intent` → `parseIntent` → `applyIntent(RULES, ...)` → a `state` frame to each seat with its own `viewFor`; `leave`, ping/pong, rate limit, idle expiry, max 20 rooms).
- Persistence: `.rooms/<CODE>.json`, atomic write, debounced 200 ms, flushed on close: `{ v: 1, code, seats: [{ name, token } | null, ...], game: GameState | null, savedAt }`. On start every valid, fresh file whose game passes `plausibleGame(RULES, game)` is restored; anything else is skipped, never fatal.
- Reconnect: `{ code, token }` in `localStorage` `tribe.session`; backoff and `rejoin` as kahli. The full state is saved, so a restored game deals the same cards it would have dealt.
- Banner texts: `BANNER_TITLE`, `BANNER_HELP`, `BANNER_CODE`, `BANNER_RESTORED` from `src/content/theme/uk.ts`. `/healthz` → `ok`. Static files from `dist/`.

## 9. Client

React 18 + zustand, structure as kahli:
```
src/main.tsx, src/App.tsx                                                     step 0
src/shared/      types.ts, wire.ts, session.ts, constants.ts, rng.ts          (given)
src/content/     cards.ts; theme/: names.ts, look.ts, uk.ts, fit.ts           (given)
src/engine/      rules.ts, engine.ts, view.ts, plausible.ts, replay.ts, testkit.ts (+ tests)   (given)
src/ai/          bot.ts (+ test)                                              (given)
src/art/         Gallery.tsx; theme/: PersonCard, CakeCard, JobCard, CraftCell, SunBar, TitleArt, ResultFire, Points, Icons, Ornament, index.ts   (given)
src/session/     socket.ts, onlineSession.ts, fakeSocket.ts, localSession.ts (+ tests)   step 0
src/state/       store.ts (snapshot + ui state), profile.ts                   step 0; each stream adds its ui state in a marked block
src/game/        sessionHost.ts, debugApi.ts                                  step 0
                 pick.ts, changes.ts, playback.ts, layout.ts, tips.ts (+ tests)   WS-A
                 reveal.ts, revealControl.ts, toasts.ts (+ tests)             WS-B
src/platform/    wakeLock.ts, viewport.ts, useViewport.ts, haptics.ts         step 0 (copied)
src/ui/common/   Sheet.tsx, Toasts.tsx, ConnectionBanner.tsx, Confirm.tsx     step 0
src/ui/game/     GameScreen, TopBar, OppStrip, Tasks, Row, MyHome, LurePanel, HintLine, ActionBar, Playback, Tip, and the sheets of 4.4 except how-to   WS-A
src/ui/screens/  TitleScreen, LobbyScreen, HowToSheet, HowToScenes, ResultScreen, Reveal   WS-B (step 0 leaves bare Title, Lobby and Result)
src/styles/      tokens.css, base.css (step 0), game.css, tips.css (WS-A), shell.css, reveal.css (WS-B)
server/          hub.ts, rooms.ts, parse.ts, store.ts, static.ts, lanInfo.ts, testkit.ts (+ tests)   step 0
e2e/             helpers.ts (step 0), *.spec.ts (WS-B)
```

### 9.1 Session (`src/shared/session.ts`, given)
The UI talks only to `Session`.
- **`onlineSession.ts`:** kahli's, without `free`; saved `{ code, token }` in `tribe.session`; `debugCut`.
- **`localSession.ts`:** `createLocalSession({ mode: 'bot' | 'hotseat', level?, seed?, storage?, now?, botDelay?, resume? })`, kahli's adapted.
  - Runs the engine in the browser. Saved after every accepted intent in `localStorage` `tribe.local`: `{ v: 1, mode, level, name, state }`; a save with another `v` or one that fails `plausibleGame` is dropped.
  - `mode: 'bot'`: the human is seat 0, the bot seat 1; `names = [name, UK.botNameGreedy | UK.botNameStrong]`. After every change, while it is the bot's turn, a timer (about a second; 0 in tests through `botDelay`; the playback of 6 catches up by itself) calls `chooseIntent(RULES, viewFor(RULES, state, 1), level)` and applies it. **A bot may answer with `flip` first and move in its next decision**: the timer runs again. In `done` the bot votes `again` as soon as the human does.
  - `mode: 'hotseat'`: `names = UK.hotseatNames`; after every accepted intent `seat = state.turn`; `setSeat` lets a tester look from the other side. In `done` one `again` restarts.
  - `leave()` keeps the save; starting a new local game from the Title overwrites it.

### 9.2 Debug API (`?debug`, `window.__tribe`)
```ts
export type UiSheet = 'opp' | 'home' | 'job' | 'craft' | 'log' | 'score' | 'howto' | null;
interface TribeDebug {
  state(): Snapshot;
  view(): GameView | null;
  legal(): Intent[];                              // legalIntents(RULES, view, view.you)
  send(intent: Intent): Promise<void>;            // resolves on the next snapshot of this client (state or rejection), 3 s timeout
  bot: { next(level?: BotLevel): Intent | null }; // what the bot would do in my place now, without doing it
  auto(level?: BotLevel): Promise<Intent | null>; // on my turn: one bot decision for my seat (a look counts as one; default 'greedy'); returns it
  autoPlay(level?: BotLevel): Promise<number>;    // repeats auto() while it is my turn (a local game: also waits for the bot) until 'done'; returns the number of intents
  ui: {
    call(role: Role): void; lure(role: Role): void; task(id: TaskId | null): void; confirm(): void; undo(): void;   // the picks of 5.1
    open(what: UiSheet): void;
    hints(on: boolean): void;                     // first-game hints are off under ?debug unless switched on
    motion(on: boolean): void;                    // off: every view is shown at once, no playback (for tests)
    state(): unknown;
  };
  local: { start(mode: 'bot' | 'hotseat', opts?: { level?: BotLevel; seed?: number }): Promise<void>; seat(seat: 0 | 1): void };
  play: { skip(): void };
  reveal: { skip(): void };
  net: { cut(ms: number): void };
}
```
`auto` calls `chooseIntent(RULES, view, level)` directly: the bots work from the view. The workstreams fill the hooks from a module that the app always imports (`debugHooks`). URL shortcuts: `?bot=greedy|strong`, `?hotseat`, `&seed=<n>`, `&botdelay=<ms>`; `?debug&gallery` shows the art page (10.9).

### 9.3 Toasts (`src/game/toasts.ts`, pure, tested)
Plugs into `snapshotHooks` (`sessionHost.ts`). Given the previous and the next view and the names, for the entries with `seq > prev.seq`: a new game → `toastFirstYou` / `toastFirst`; it became my turn → `toastYourTurn` and `vibrate(30)`; a `lure` by the opponent → `toastLured`; a `last` entry → `toastLast` (when the playback reaches it). The partner's connection → `partnerAway` / `partnerBack`. A rejected intent → `errorText(lastError)`, which step 0 already does: nobody else should. One toast (`toast`) at a time, over the sun bar, 3 s each, queued; they wait for the end of the playback; the reveal clears them.

## 10. Look

This section is the recovered specification. The drawings in `src/art/theme/` were made from it, and **where a number here and a drawing differ, the drawing is right**. Known differences: the portraits are tuned by hand, person by person, instead of being picked by a hash (10.4 lists the parts it started from; there are more now); the points stand in a burst instead of a spark; the storytellers' colour is `#3A3548`, as in the sketch. The screens import `PersonCard`, `CakeCard`, `JobCard`, `CraftCell`, `SunBar`, `TitleArt`, `ResultFire`, `Points`, `CraftChip`, `CraftIcon`, `Icon`, `Ornament` and `BlanketBorder` from `src/art/theme/index.ts` and draw nothing of their own except panels, buttons, tags and outlines.

**An evening by the river.** Deep blue-green dusk, black pines, two fires, and cards like pieces of a woven blanket: undyed wool with one bold band of colour. Flat shapes, no gradients on cards, no thin lines: every stroke is at least 1.5 px at card size, most shapes are filled. SVG and CSS only, no image files, no CDN.

What it must **not** look like: a cream page with zigzag bands and thin line icons; feather headdresses, tipis, totem poles, war paint, or any costume that points at a real people. The tribe is invented: woven shawls, round caps, straw hats, braids, beads. Its ornaments are the five of 10.2 and nothing else.

Fonts through `@fontsource`: **Rubik** only (it has the Ukrainian letters): 900 for display (title, big numbers), 700 for nicknames and buttons, 500 for text. Import only the `cyrillic`, `cyrillic-ext` and `latin` subsets of 500, 700, 900.

### 10.1 Tokens (`src/styles/tokens.css`; written from `PALETTE` and `ROLE_LOOK` in `look.ts`, which stay the source)
```css
:root {
  --night-0: #0E1B22; --night-1: #15262E; --night-2: #1F3640;    /* the evening: deep, base, raised panel */
  --pine: #0B1418;                                               /* silhouettes; the outline of every card and icon */
  --hide: #F3E7CF; --hide-2: #E4D3B0; --hide-line: #C9B48A;      /* card face (undyed wool), its shade, its weave line */
  --ink: #1B1A17; --ink-soft: #5E5546;                           /* text on a card: 14.6:1 and 6.1:1 on --hide */
  --text: #F6EBD3; --text-soft: #B9C4BE;                         /* text on the night: 13.1:1 and 8.6:1 on --night-1 */
  --ember: #FFB347;                                              /* confirm, «new», the sun, points; ink on it is --ink */
  --ok: #7FD6A8; --bad: #FF8166;
  --r1: #2F7FC1; --r1-dark: #1D5A8E; --r1-on: #F6EBD3;           /* boat people: river blue */
  --r2: #2E9E78; --r2-dark: #1D7558; --r2-on: #F6EBD3;           /* weavers: spruce green */
  --r3: #F0C13C; --r3-dark: #C4962A; --r3-on: #1B1A17;           /* cooks: maize yellow */
  --r4: #3A3548; --r4-dark: #121016; --r4-on: #F3E7CF;           /* storytellers: night, with cream stars */
  --r5: #E2552F; --r5-dark: #AE3A1C; --r5-on: #F6EBD3;           /* fire keepers: ember red */
  --lure: #D98E32; --lure-dark: #A8661C;
  --font: 'Rubik', sans-serif;
  --safe-t: env(safe-area-inset-top, 0px); --safe-b: env(safe-area-inset-bottom, 0px);
  --ease: cubic-bezier(.2, .8, .2, 1);
}
```
Five craft colours that differ in lightness as well as hue (yellow lightest, then green, blue, red, night darkest), so they hold in every kind of colour blindness; and each always travels with its ornament and icon. `--r4` is nearly as dark as the screen: wherever it sits directly on the night (chips, pips) it carries a 1.5 px `--hide` rim.

### 10.2 The five ornaments (`src/art/theme/Ornament.tsx`)
`<Ornament id role />` fills a band with an SVG `<pattern>`: tile **12 x 10**, drawn in the craft's `on` colour on the craft's `dark` colour. Shapes (tile coordinates):

| Craft | Ornament | Tile |
|---|---|---|
| r1 | **waves** | one stroke, width 2.2, round caps, no fill: `M0 6 Q3 1.5 6 6 T12 6` |
| r2 | **diamonds** | a filled rhombus `M6 1 L11 5 L6 9 L1 5 Z` with a hole: a rhombus `M6 3.6 L7.8 5 L6 6.4 L4.2 5 Z` in the band colour |
| r3 | **kernels** | five filled dots, r 1.4, in two offset rows: (2, 3) (6, 3) (10, 3) and (4, 7) (8, 7) |
| r4 | **stars** | a four-point star `M6 1 L7.1 3.9 L10 5 L7.1 6.1 L6 9 L4.9 6.1 L2 5 L4.9 3.9 Z`, and a dot r 0.8 at (0, 5) (it repeats at 12) |
| r5 | **steps** | a filled stepped hill `M0 9 V6.5 H3 V4 H5 V1.5 H7 V4 H9 V6.5 H12 V9 Z` |

The **blanket border** (top edge of the screen, of every sheet and of the title): a band 14 px high: a 2 px `--pine` line, then three stripes of 4 px in the order `--r1` waves, `--r3` kernels, `--r5` steps, each a miniature of its ornament at tile height 4. It is the only place where several ornaments meet.

### 10.3 Icons (`src/art/theme/Icons.tsx`)
All in `viewBox="0 0 24 24"`, **filled**, one colour (`currentColor`), no outline. A craft icon is always shown inside its craft's colour: a rounded square (radius 28%) or a circle filled with the craft colour, the icon in the craft's `on` colour.

| Icon | Shape |
|---|---|
| **boat** (r1) | a hull: `M2 12 H22 C20.5 17.5 16 19.5 12 19.5 C8 19.5 3.5 17.5 2 12 Z`; a paddle across it: a bar from (7, 4) to (15, 12), width 2.4, round caps, with a blade: an ellipse rx 2.6 ry 4.2 at (6.2, 3.6) turned -45° |
| **weave** (r2) | a rhombus `M12 2 L22 12 L12 22 L2 12 Z` with a rhombus hole `M12 7 L17 12 L12 17 L7 12 Z` and a filled dot r 2 at the centre |
| **bowl** (r3) | a half disc `M3 11 H21 A9 9 0 0 1 3 11 Z`, a foot `M9 19.5 H15 V21.5 H9 Z`, two steam strokes (width 2, round): `M9 8 C7.5 6.5 10.5 5 9 3` and `M14.5 8 C13 6.5 16 5 14.5 3` |
| **moon** (r4) | a crescent `M15 3 A9 9 0 1 0 21 14.5 A7.5 7.5 0 0 1 15 3 Z` and a four-point star of radius 2.6 at (17.5, 6.5) |
| **flame** (r5) | `M12 2 C13 6 18 8.5 18 14.5 A6 6 0 0 1 6 14.5 C6 11.5 8 10 8.5 7 C10 8 11.5 6.5 12 2 Z` with a drop-shaped hole `M12 12 C13.5 14 14.5 15 14.5 16.5 A2.5 2.5 0 0 1 9.5 16.5 C9.5 15 10.5 14 12 12 Z` |
| **cake** (lure) | a disc r 9 at (12, 12) with a bite: a circle r 4 at (19, 6) cut out; three dots r 1.1 cut out at (8, 10), (12, 14), (9, 16) |
| **spark** (points) | a four-point star `M12 2 L14.2 9.8 L22 12 L14.2 14.2 L12 22 L9.8 14.2 L2 12 L9.8 9.8 Z` |
| others | log (three bars), question mark, cross, tick, undo arrow, eye (flip): simple filled shapes of the same weight |

No emoji in the UI.

### 10.4 A person card (`src/art/theme/PersonCard.tsx`, `Portrait.tsx`, `parts.ts`)
`<PersonCard id width height state? />`. Designed in a box **80 x 112** and scaled; when the card is taller (up to 150) the extra height goes to the portrait field. Layers, bottom to top:

1. **Card:** a rounded rectangle, radius 8, fill `--hide`, outline 1.5 px `--pine`. A soft shadow `0 2px 0 rgba(0,0,0,.35)` (flat, no blur).
2. **Portrait field:** x 3, y 3, 74 x 60, radius 6, filled with the **craft colour**. The portrait (below) is clipped to it.
3. **Ornament band:** x 3, y 63, 74 x 10, the craft's ornament (10.2). Its top edge is a 1.5 px `--pine` line.
4. **Craft badge:** a circle r 9 at (13, 13), fill `--hide`, outline 1.5 px `--pine`, the craft icon inside at 12 px in the craft colour (`--r4` for the storytellers).
5. **Nickname:** centred in x 4..76, y 76..110: Rubik 700, 11.5 px, line height 11.5, `--ink`, at most three lines, wrapped at spaces only (every nickname fits: the theme test checks 11 letters a line). A one-line nickname is centred vertically.

**The portrait** is a pure function of the card id and its hints (`PEOPLE_UK[id].look`, `.mood`): `portraitOf(id): PortraitSpec` in `parts.ts`, with `h = fnv1a(id)`; no randomness at render time. Coordinates in the 80-wide card box; the bust is centred on x = 37 (the tool stands on the right).

| Part | Choice | Shapes |
|---|---|---|
| **skin** | `PALETTE.skin[h % 4]` | flat; the neck and the ears are the same colour darkened by 12% |
| **body** | always | shoulders `M11 63 C11 50 23 44 37 44 C51 44 63 50 63 63 Z` in the cloth colour; neck: a rounded bar x 32..42, y 34..47 |
| **cloth** | `(h >> 2) % 5` of: `--hide-2`, clay `#B9603A`, slate `#4B5F6B`, moss `#55703F`, soot `#2B2A28`; never the craft's own colour (take the next) | plus a trim `(h >> 5) % 4`: none; a V-neck (two 2 px `--hide` lines from the shoulders to (37, 56)); a chest band (y 52..57) carrying the craft's ornament; a bead necklace (five dots r 1.5 on an arc under the neck, `--ember`) |
| **head** | `(h >> 7) % 3` | round: ellipse rx 13.5 ry 14 at (37, 26); long: rx 12 ry 15.5; broad: a rounded rectangle 27 x 28, radius 10, centred at (37, 26) |
| **ears** | always | circles r 3 at (23.5, 27) and (50.5, 27); an earring (dot r 1.5, `--ember`) when `(h >> 9) % 4 === 0` |
| **hair** | colour `PALETTE.hair[(h >> 11) % 4]`; style `(h >> 13) % 6`, limited by `look` | 0 **short cap**: the top half of the head shape, cut at y 21; 1 **bald with side tufts**: two half circles r 5 at the ears; 2 **long**: a shape behind the head from the crown down to y 50 on both sides; 3 **two braids**: style 0 plus two bars 5 px wide from (25, 30) and (49, 30) down to y 56, each with three cross cuts; 4 **top knot**: style 0 plus a circle r 5 at (37, 9); 5 **curls**: seven circles r 4.5 along the crown. `look: 'm'` uses 0, 1, 4, 5; `look: 'f'` uses 2, 3, 4, 5 |
| **headwear** | `(h >> 16) % 5` | 0-1 none; 2 **headband**: a bar y 16..19 across the head in the craft's `dark`, with one `--ember` bead at (37, 17.5); 3 **straw hat**: an ellipse rx 20 ry 5 at (37, 15) in `#D9B45A` with a dome `M27 15 C27 6 47 6 47 15 Z` and a 2 px `--pine` band; 4 **round woven cap**: the top third of the head shape in the craft's `dark` with a row of three `on`-coloured dots. Never feathers |
| **facial hair** | `(h >> 19) % 4`, only when `look` is not `'f'` | 0-1 none; 2 moustache: two drops meeting under the nose, 8 px wide, hair colour; 3 chin beard: a rounded triangle from y 34 to y 42 |
| **nose** | `(h >> 21) % 3` | a 2 px stroke in the darkened skin: a short «L» (36, 25)→(36, 30)→(39, 30); a «C» curve; a dot r 1.6 at (37, 29) |
| **face** | from `mood` (default `calm`) | see below |
| **cheeks** | when `(h >> 23) % 3 === 0` | two discs r 3 at (28, 31) and (46, 31), `--r5` at 30% |
| **tool** | from the craft (`ROLE_LOOK.tool`) | **paddle** (r1): a 3 px bar from (67, 62) to (67, 16) in wood `#8A5A33`, a blade: ellipse rx 5 ry 9 at (67, 13). **shawl** (r2): a wide collar over the shoulders `M9 63 C12 48 24 46 37 52 C50 46 62 48 65 63 Z` in `--hide` with the diamond ornament along its edge, and a ball of yarn: a circle r 6 at (67, 55) in `--r5-dark` with two arcs. **ladle** (r3): a 3 px bar from (67, 62) to (67, 22) in wood, a bowl: a circle r 6 at (67, 17) in `#5A3A22` with a `--hide` half-moon highlight. **swirl** (r4): a speech swirl in `--hide`, width 2.5, round caps, to the right of the mouth: `M56 34 C62 34 64 28 60 25 C56 22 52 27 56 29 C58 30 59 28 58 27`, and two small stars above it. **torch** (r5): a 3 px bar from (67, 62) to (67, 30) in wood, a flame (the icon's outer shape, 14 px high) at (67, 20) in `--ember` with a `#FFE08A` core |

**Faces by mood** (eyes at (31, 25) and (43, 25); brows 5 px above; mouth around (37, 34); all in `--pine`, strokes 2 px with round caps):

| Mood | Eyes | Brows | Mouth | Extra |
|---|---|---|---|---|
| `calm` | dots r 1.8 | none | a gentle smile: arc 8 px wide, 2 px deep | |
| `sleepy` | closed: arcs opening upward, 5 px wide | none | a short flat line, 4 px | three small «z» strokes rising from (50, 12) in the craft's `on` colour |
| `smug` | half-closed: dots r 1.8 with the upper half covered by a skin-coloured lid and a lid line | the left one raised by 2 px | a smirk: a line rising to the right, 7 px | |
| `grin` | happy arcs opening downward, 5 px wide | none | a big grin: a filled half-disc 10 x 5 with a `--hide` teeth line | cheeks always |
| `oops` | wide: `--hide` discs r 3 with pupils r 1.3 | both raised, short | a small «o»: an ellipse rx 1.8 ry 2.2, filled | a sweat drop at (49, 16) in `--r1` |
| `talk` | dots r 1.8 | both raised, arched | open: a filled half-ellipse 7 x 4.5 | |
| `grumpy` | dots r 1.8 | slanted inward (\ /), 5 px | a downturned arc, 7 px wide | |

51 of the 60 people have a mood chosen to fit the nickname («Спить До Обіду» sleeps, «Сама Знаю» is smug, «Риба Була Отака» grins, «Знову Забув Весло» is startled). The parts give 3 x 6 x 5 x 4 x 4 x 5 x 4 x 3 combinations before colour, so no two cards look alike; `parts.test.ts` checks that all 60 portraits render to different strings.

**Sizes.** Width ≥ 72 (the path, sheets): everything. 40 ≤ width < 72 (mini cards in the opponent and home sheets, name chips): the card without the nickname and without the badge: portrait field and ornament band only; no cheeks, no trim. Below 40 (never used for people): the craft icon chip instead.

**States** (`state` prop; the words of a tag come in through `tag`, from `UK`): `coming` (lifted, a 2.5 px `--ember` ring, an order number, prop `order`, in an ember disc at the top right); `staying` (opacity 0.6); `dim` (opacity 0.85); `new` (a ribbon `cardNew` across the top right corner: `--ember`, 9 px Rubik 700, `--ink`; the ring pulses twice); `oldest` (a tag `rowOldest` at the bottom edge, `--night-2` with `--text`); `pushed` (the tag `cardPushed` in `--bad`).

### 10.5 The cake card and the job card
- **Cake card** (`CakeCard.tsx`, same box as a person): card as in 10.4; the field (3, 3, 74 x 70, no ornament band) filled `--lure` with a pattern of small `--lure-dark` rhombi (tile 10, a 3 px rhombus); in the middle the cake icon at 40 px in `--hide` with a `--pine` drop shadow offset 2 px; name `LURE_UK.name` where a nickname would be.
- **Job card** (`JobCard.tsx`), box **112 x 62**: a rounded rectangle radius 8, fill `--hide-2`, outline 1.5 px `--pine`, and inside it a 1 px `--hide-line` frame inset 3 px (the «woven edge»). Top left, x 7..80, y 6..30: the name, Rubik 700 11 px, `--ink`, at most two lines. Top right: the points: the spark icon 26 px in `--ember` with a 1.5 px `--pine` outline and the number in it, Rubik 900 13 px, `--ink`. Bottom, x 7..105, y 38..56: the crew as **pips**, one per person, grouped by craft in craft order, 2 px apart, 6 px between crafts: a pip is a rounded square 16 x 16 (radius 4) in the craft colour with the craft icon at 11 px in the craft's `on` colour. **Solid** when I hold that person; **hollow** when I miss one: the square filled `--hide-2` with a 1.5 px outline in the craft colour (for r4: `--ink`) and the icon in that colour. Six pips fit (6 x 16 + 3 x 2 + 2 x 6 = 114 → for crews of six the pips are 14 px). At double size (job sheet) the same drawing.
- **Empty job slot:** a dashed 1.5 px `--text-soft` outline, `taskSlotEmpty` in the middle.

### 10.6 The game screen's surfaces
- **Background:** `--night-1`, flat. Along the bottom edge behind the action bar, 40 px of `--night-0`.
- **Sun bar** (22 px): a strip of sky: a horizontal gradient from `#2B5566` to `#3D3A4E` (the one gradient in the game, and the only violet-grey: the afterglow), a horizon: the lower 5 px in `--pine` with **pine silhouettes** rising from it: five pines at fixed x (10, 26, 300, 322, 344 at 360 wide), each a stack of three triangles (base 12, 10, 8; total height 16), `--pine`. The **sun**: a disc r 7 in `--ember` at `y = 7 + 9 * progress` (so it is half below the horizon at the end), behind the horizon strip, with a flat halo: a disc r 11 in `--ember` at 25%. The number of cards left: Rubik 700 12 px, `--text`, right-aligned at x = W - 46, on a `--night-0` pill at 60%. With `lastRound`: no disc; the sky is `#4A3440`.
- **Panels** (opponent strip, my fire, preview panel): `--night-2`, radius 10, no outline.
- **Craft cell** (my fire, 64 x 60): a rounded rectangle radius 8 in the craft colour; the ornament band along its bottom (8 px); the icon 20 px at the top left in the craft's `on`; my count, Rubik 900 20 px, in the craft's `on`, at the top right; «до N» on the ornament band, Rubik 700 10 px. With a count of 0 the cell is drawn at 55% opacity (icon and «до 2» still readable).
- **Opponent cell** (strip): a circle 22 px in the craft colour with the icon, the count beside it in `--text`.
- **Buttons:** primary (confirm): `--ember` fill, `--ink` text, Rubik 700 15 px, radius 12, 44 px high, a 2 px `--pine` bottom edge (flat «pressed» look: the edge disappears and the button moves down 2 px on press). Secondary: `--night-2` fill, `--text`, 1.5 px `--text-soft` outline.
- **Hint bubble:** `--hide` fill, `--ink` text 13 px, radius 10, a 4 px `--ember` left edge, a small flame icon.
- **Empty place on the path:** a dashed 1.5 px outline in `--night-2` lightened 15%, radius 8, `rowSlotEmpty` at 10 px `--text-soft`.

### 10.7 Title art and the result
- **Title art** (`TitleArt.tsx`, 328 x 150): night sky `--night-0`; a moon: a `--hide` disc r 14 at (270, 30); a river: a band `--r1-dark` curving from the bottom centre to the horizon (`M120 150 C150 110 190 100 200 78 L212 78 C214 104 230 116 250 150 Z`) with three short `--r1` wave strokes; two banks in `--pine` with pine stacks of three sizes; on each bank a **fire**: the flame icon 34 px in `--r5` with an `--ember` core and a flat halo (a disc r 30 in `--ember` at 18%); between the fires, on the near bank line, a dotted path (`--hide-line` dots r 1.5, 8 px apart) crossing a small plank bridge over the river. Three tiny seated figures (circles and trapezoids in `--pine` with a rim of `--ember`) at the left fire, two at the right one.
- **Result:** the winner's column sits under a fire with a big halo, the loser's under a small one.
- **Favicon / icon:** two flames (`--r5` and `--ember`) side by side on `--night-1`, a `--hide` dot between them.

### 10.8 Motion
A called card flies to my fire in 300 ms and the craft cell bumps (scale 1.15 → 1); a returning crew walks to the end of the path one by one (80 ms apart, 250 ms each) with a two-step «waddle» (rotate ±3°); a pushed card slides left and fades (250 ms); a new arrival slides in from the sun bar (250 ms); a job done flips (rotateY, 300 ms) and shrinks towards the score, a new job flips in; sheets 200 ms; the «new» ring pulses twice (2 x 600 ms). Everything is off under `prefers-reduced-motion` except state changes. Viewport guards, wake lock and haptics: copy `src/platform/` from kahli. Section 6 has the timing of a whole turn.

### 10.9 Gallery
`?debug&gallery` (not part of the app): all 60 person cards in craft order, 5 per row at 83 px, then at 150 px tall; the cake card; the 20 job cards; the five ornaments as bands; the icons at 24 and 48; the craft cells; the sun bar at 0%, 50%, 100% and `lastRound`. A screenshot goes to `docs/screens/gallery.png`. This page is what the owner looks at first.

## 11. Bots (`src/ai/bot.ts`, given)

`chooseIntent(rules, view, level, params?)` returns one legal intent for the seat `view.you`, which must be on turn: a `flip`, or the move. It decides from the **view** only; a test shuffles the hidden deck and job pile and gets the same decision. Deterministic.

- **«Бере, Що Ближче»** (`greedy`): takes the most points it can get now; without points, the call that brings the most people. It looks at the deck only when that would be a single person. It never looks at the opponent.
- **«Бачить Наперед»** (`strong`): values both fires by how close they are to the open jobs (each missing person costs 40% of a job's points, less when they stand on the path) plus a little for everybody who sits there. It tries every move with and without its jobs, lets every kind of card arrive with its true probability, lets the opponent give the best answer, and plays the last turn out exactly. It looks at the deck whenever the average over the possible cards is better than moving now.
- Strength and cost: `docs/BALANCE.md`. A decision takes about 0.6 ms on the dev machine (slowest seen 25 ms), so far under the 300 ms allowed on a phone. Run it on the main thread inside the bot's "thinking" timeout; no worker.

The bots live only in the browser (`createLocalSession`, mode `bot`). The hub has no bot.

## 12. End of the game: the staged reveal

After the playback of the last turn. `src/game/reveal.ts` exports a pure `revealScript(view)`; `Reveal.tsx` (`reveal-screen`) plays it; a tap anywhere or `btn-skip` (`revealSkip`) jumps to the final table (4.5). It plays once per game and device (`sessionStorage` `tribe.revealed.<code or 'local'>.<game>`).

| # | At | What |
|---|---|---|
| 1 | 0.0 s | The game screen darkens to the afterglow; the title art slides in with both fires small. `revealClose`, `revealCloseSub`. One vibration (60 ms). |
| 2 | 1.0 s | The jobs, turn about, in the order they were done (the k-th job of the one who moved first, then the k-th of the other): a small job card drops under its fire, «+5», the number under the fire ticks up **and the fire grows a step**. 350 ms each, 200 ms each from the seventh pair on. A fire with no job: `revealNoTasks`. |
| 3 | after 2 | Only on equal points: `revealTiePeople`, and the people of both fires walk in as small figures, counted (`revealPeople`); if that is equal too: `revealTieSecond`. |
| 4 | +0.6 s | The winner's fire flares (halo 1 → 1.6 → 1.3), the other one burns down to embers. `revealWinnerYou` / `revealWinner` (in hot seat always `revealWinner`); the loser's phone adds `revealLoserYou`. A double vibration on the winner's phone. |
| 5 | +1.2 s | The table of 4.5. |

At most about 9 s. Under `prefers-reduced-motion` only step 5 is shown.

## 13. Project setup

- `package.json` (given): scripts `dev`, `build`, `preview`, `typecheck`, `test`, `test:e2e`, `sim`, `hub`, `lan`. Every script is a plain command chain with `&&` only, so it works from PowerShell. No env-var prefixes, no shell globs, no `rm`.
- Ports: hub **5311**, vite dev **5313** (proxy `/ws` → `ws://localhost:5311`), preview **4313**, e2e **4315** (`E2E_PORT`; hubs of the specs' own use +1 .. +4).
- `playwright.config.ts` (step 0): copy kahli's; `E2E_PORT` default 4315; data dir `.rooms-e2e`; projects `desktop`, `small` (360x640, touch, `@small` only), `portrait` (Pixel 7, `@portrait` only); `webServer.command` as kahli with the port and `--seed 7`.
- `package-lock.json` is committed; the owner runs `npm ci`. Do not add dependencies without a line in `DEVIATIONS.md`.
- `index.html` (given): theme colour `#15262E`. `public/favicon.svg` and `icon.svg` come from 10.7.
- Launcher: add `{ id: 'tribe', dir: 'tribe', name: 'Два вогнища', port: 5311, kind: 'hub' }` to `GAMES` in `hub/launch.mjs` (step 0).
- Windows run: `cd $HOME\YearPercentageBot`, `git pull`, `cd tribe`, `npm ci`, `npm run lan`; phones open `http://<laptop-ip>:5311/`.

## 14. Test plan

### 14.1 Unit (vitest, `src/**/*.test.ts`)
Given:
- `cards.test.ts`: the deck, the crafts by id range, the jobs and their worth.
- `engine.test.ts`: the start; arrivals and looks; calls; cakes; passes; jobs; both limits and their order; the end in both cases; both tie-breaks; the rematch; every error code; **the preview equals the engine over 300 random games, from both seats' views, and every announced threat is really legal for the opponent**; cards and jobs are conserved after every intent of 300 random games; the input is never changed; the view hides the deck, the pile, the seed and the generator.
- `plausible.test.ts`: accepts every state of 25 real games after a JSON round trip; refuses 22 kinds of damage.
- `replay.test.ts`: the log entries between two views lead exactly from one to the other, also when a phone missed frames.
- `bot.test.ts`: only legal moves; games end; deterministic; blind to the hidden order; strong beats greedy, greedy beats random.
- `uk.test.ts`: every name, job, craft and error has a text; cases and plurals; the sentence of the sketch word for word; every text fits its place at 360 px in real Rubik widths (a chosen move in two lines, buttons, chips, tags, card names); no long dashes; the how-to states the numbers of `RULES`.

Step 0 adds: `localSession.test.ts` (bot mode plays to `done` with `botDelay: 0`, also when the bot looks first; hot seat follows the turn; save and resume; a damaged save is dropped), `onlineSession.test.ts`, `socket.test.ts` as kahli.
WS-A: `pick.test.ts` (every branch of the taps; `previewOf` equals the log entries along 30 bot games; `stillLegal`), `changes.test.ts`, `playback.test.ts` (along 30 bot games the steps end on the new view; a skipped frame; null after a reload), `layout.test.ts` (4.3 at 360x560, 360x600, 360x640, 412x839), `tips.test.ts` (each row of 3.3; a seen tip never returns; `off` silences all; one per turn).
WS-B: `reveal.test.ts` (turn about; no jobs; both tie-breaks), `toasts.test.ts` (9.3).

### 14.2 Hub (vitest, `server/*.test.ts`, fake sockets)
Adapted from kahli: create/join/rejoin/leave, home code 1111, `room_full`, takeover of a disconnected seat, strict `parseFrame`/`parseIntent` (an unknown craft, `task: 't21'`, a missing `task`, extra keys → `bad_frame`), rate limit; both seats' `state` frames are equal apart from `you` / `yourTurn` and never contain `seed`, `rs`, `pile` or a hidden card; `store`/`restore`: save, atomic write, a game restored mid-way continues with the same cards (compare with an uninterrupted run), corrupt and implausible files are skipped; `static`, `lanInfo`. One test plays a whole game over a real hub (`startHub({ port: 0 })`) with two sockets driven by `chooseIntent`, kills the hub half-way, restarts it on the same data dir and finishes the game.

### 14.3 End-to-end (Playwright, WS-B)
`e2e/helpers.ts` as kahli's, with `__tribe` and the `tribe.*` keys.
- `happy.spec.ts`: two contexts; create + join through the room list; both see the same path; real taps: a person, the preview sentence, `btn-confirm`; the other page shows «what changed» and the ribbons; a look by `btn-flip` is seen on both; then `__tribe.auto()` on whichever page is on turn; both pages reach the result with the same totals and winner; `again` on both starts game 1.
- `pick.spec.ts` `@small`: pick, move the pick, undo; the best job is chosen by itself, dropped by a tap and chosen again; the button text follows; nothing is sent before the confirm (the other page's view does not change). Seeds with these situations: find them once with a small script and note them in the spec.
- `cake.spec.ts`: a hot-seat game with a fixed seed driven to a turn with a cake: the panel, a guest, the confirm; the person is at the other fire.
- `playback.spec.ts`: after an opponent's job the crew's cards appear on the path one by one; a tap skips; after a reload nothing replays.
- `tips.spec.ts`: with `ui.hints(true)` and a fresh storage: `call` on the first turn, `job` when one becomes possible, neither returns after «Зрозуміло»; `tipsOff` silences the rest; the Title toggle brings them back.
- `bot.spec.ts`: a bot game from the Title by tap, `autoPlay()` to the result, the reveal can be skipped; both levels.
- `hotseat.spec.ts`: the fires swap with the turn; the banner names the mover; `autoPlay()` finishes it.
- `reconnect.spec.ts`: mid-game `net.cut(3000)` → banner → same state; page reload → same seat and state.
- `shell.spec.ts`: the how-to opens once by itself, its five pages turn, the scenes render.
- `layout.spec.ts` `@small` and `@portrait`: Title, Lobby, Game (idle, a move with a job picked, the lure panel, the opponent's turn, the last round, every sheet), Result: `scrollWidth <= innerWidth`; at 360x560 the game screen has no vertical scroll and the action bar is fully visible; every visible `button`, `[role=button]`, `input` is at least 44x44; no text is clipped in the hint line and the buttons.
Do not run `playwright install`. If the browsers are missing, set `E2E_CHROME` to a system Chrome, or say so and rely on the unit and hub tests plus a manual two-window run.

## 15. Workstreams

**Step 0 lands first, alone. Then WS-A and WS-B run in parallel** from the step-0 commit and touch disjoint files. Nobody edits the given files (the table at the top) or `src/art/**`.

### Step 0. Scaffold: hub, sessions, store, bare screens (one agent, mostly copying from kahli)
Owns: `server/**`, `src/session/**`, `src/state/**`, `src/platform/**`, `src/game/sessionHost.ts`, `src/game/debugApi.ts`, `src/ui/common/**`, `src/styles/tokens.css`, `src/styles/base.css`, `src/main.tsx`, `src/App.tsx`, `playwright.config.ts`, `e2e/helpers.ts`, `e2e/step0.spec.ts`, the line in `hub/launch.mjs`, `docs/DEVIATIONS.md`.
It also leaves working stubs with their final names: bare `TitleScreen` and `LobbyScreen` (functional, unstyled), a `GameScreen` that prints the view as text with the test id `game-screen` and lists `legal()` as buttons, a `ResultScreen` with `btn-again` and `btn-title`, a plain `HowToSheet`, `<TipLayer />` and `<Playback />` that render nothing, `installToasts()` that does nothing, and the empty css files, so that `main.tsx` and `App.tsx` never change again.
Done when:
- `npm ci`, `npm run typecheck`, `npm test`, `npm run build` pass; the tests of 14.2 and the step-0 part of 14.1 exist and pass;
- `npm run hub` starts on 5311 and prints the banner with the code 1111; `node hub/launch.mjs --only tribe` lists «Два вогнища»;
- two browser windows on `npm run lan` with `?debug` finish a whole game through `__tribe.autoPlay()`, including one hub restart and one page reload in the middle;
- `?bot=greedy`, `?bot=strong` and `?hotseat` start local games that `autoPlay()` finishes; `?debug&gallery` still shows the art page.

### WS-A. The evening: game screen, picking, preview, playback, hints, log
Owns: `src/ui/game/**`, `src/styles/game.css`, `tips.css`, `src/game/pick.ts`, `changes.ts`, `playback.ts`, `layout.ts`, `tips.ts` and their tests; its ui state (`sel`, `sheet`, `seenSeq`, `play`) in the block «WS-A ui state» of `src/state/store.ts`; it reads and sets `tip` and `hints`, which step 0 put into the other block, and does not change their types; fills `debugHooks.ui` (except `hints`) and `play`.
Done when:
- the game screen is 4.3 and looks like `docs/sketch/screen.png` side by side at 360x640, with every test id of 4.3, 4.4, 5.1 and 5.2 (`game-screen`, `top-bar`, `turn-chip`, `btn-score`, `sun-bar`, `opp-strip`, `opp-<role>`, `tasks`, `task-<id>`, `task-empty-<i>`, `row`, `row-slot-<i>`, `card-<id>`, `my-home`, `home-<role>`, `btn-home`, `hint-line`, `action-bar`, `btn-flip`, `btn-confirm`, `btn-undo`, `btn-pass`, `btn-log`, `btn-help`, `lure-panel`, `lure-<role>`, `opp-sheet`, `home-sheet`, `task-sheet`, `role-sheet`, `score-sheet`, `log-sheet`, `tip-<id>`, `btn-tip-ok`, `btn-tips-off`);
- sections 5 and 6 work exactly as written, checked by hand at 360x640 with touch emulation in a bot game and a hot-seat game: a call with and without a job, a declined job, two possible jobs, a cake, a look on a full path, a full fire, a forced pass (with `scene` in a unit test if it does not come up), the last round, every refusal toast, undo, the ribbons;
- the crew's walk back is seen on both phones after every job;
- the hints of 3.3 appear at their moments, once each, at most one a turn;
- no horizontal scroll and no vertical scroll on the game screen at 360x560; tap sizes as 14.3 `layout`;
- every string comes from `uk.ts`; `npm run typecheck`, `npm test`, `npm run build` pass; a screenshot of the game screen idle and with a job picked is in `docs/screens/`.

### WS-B. Before and after: title, lobby, how-to, result with the reveal, toasts, e2e, README
Owns: `src/ui/screens/**`, `src/styles/shell.css`, `reveal.css`, `src/game/reveal.ts`, `revealControl.ts`, `toasts.ts` and their tests, `e2e/*.spec.ts` (except step 0's), `README.md`, `docs/screens/**` (except WS-A's two); its ui state (`revealed`; the hints switch of the Title) in the block «WS-B ui state»; fills `debugHooks.ui.hints` and `reveal`. After WS-A is merged, WS-B makes the e2e suite green and may fix bugs in any file of `tribe/`.
Done when:
- Title, Lobby, how-to, Result and Reveal are 4.1, 4.2, 4.6, 4.5 and 12 with their test ids (`title-screen`, `name-input`, `btn-create`, `room-<code>`, `code-input`, `btn-join`, `btn-bot-greedy`, `btn-bot-strong`, `btn-hotseat`, `btn-resume`, `btn-howto`, `hints-toggle`, `lobby-screen`, `room-code`, `btn-leave`, `leave-confirm`, `howto-sheet`, `howto-page-<id>`, `reveal-screen`, `btn-skip`, `result-screen`, `result-headline`, `result-score-<seat>`, `btn-again`, `btn-title`, `net-banner`, `toast`); the five how-to scenes play;
- the reveal shows points one job at a time and both tie-breaks (forced through a unit-tested script and a hand-made save in `tribe.local`);
- the toasts of 9.3 work;
- `npm run test:e2e` passes after the merge, or is reported as not runnable for lack of browsers together with a written manual two-window check;
- `README.md`: Ukrainian part first (how to start on Windows, how to join, the rules in ten lines, the two bots), a short English dev section (scripts, ports, `?debug`, `npm run sim`);
- screenshots of every screen at 360x640 are in `docs/screens/`; `npm run typecheck`, `npm test`, `npm run build` pass.

## 16. Decisions that are closed, and the theme layer

- Two players only. No spectators, no accounts, no sound, no chat, no timer. Nothing leaves the LAN.
- No ready step: the game starts when the second player sits down. The first mover is a coin from the seed; in a rematch the loser.
- A move is tap, read, confirm. No drag and drop. No undo after the confirm. The extra look has no confirm.
- The best possible job is chosen by default; dropping it is one tap.
- Nothing on the table is secret; only the order of the deck and of the jobs is.
- Cut from the first draft and not coming back: craft abilities (of the two tried, one became near-mandatory and the other was ignored), an opening restriction for the first turn, starting points for the second mover, a second look per turn.
- The player is addressed neutrally («ти», the present or future tense). «Сусід» is the word for the other player in general texts.
- **The theme layer.** A re-theme replaces `src/content/theme/` (names, colours, all texts, font widths) and `src/art/theme/`, and nothing else: no Ukrainian text and no colour lives outside them, apart from `tokens.css`, which repeats `PALETTE` and `ROLE_LOOK`, and `index.html` / `public/` (title, icons). The engine, the bots and the screens know only `r1`..`r5`, `p01`..`p60`, `l1`..`l4`, `t01`..`t20`.

## 17. For the owner to decide (none blocks the build)

1. **The name** «Два вогнища» and the nicknames: any of the 60 can be changed in `names.ts` at any time; the tests say whether a new one fits its card.
2. **The length.** The estimate is 21 to 28 minutes at 30 s a turn; nobody has played it yet. If it feels long, leave a few cards out of the deck at the start (a new number in `RULES`) and measure again with `npm run sim`.
3. **Few swings.** The leader at half-time wins about 65% of the games between bots. If real games feel decided early, add one or two more 10-point jobs rather than stronger mischief.
