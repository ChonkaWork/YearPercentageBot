# ЧУХ-ЧУХ ЕКСПРЕС, second ruleset: «Нічний рейс» - design and implementation plan

## Коротко для власника (українською)

- **Що це.** Другий режим у тій самій грі. У лобі з'явиться вибір: «Пасажири» (те, що є зараз, лишається без змін) або **«Нічний рейс»** (новий). Запуск той самий: `npm run lan`, одна адреса, один QR.
- **Дві мережі.** Колії для Гоґвортс-експреса і дороги для Лицарського автобуса. З'єднати колію з дорогою можна лише **пересадкою**.
- **Одна мапа на двох.** Обидва малюють на однаковій мапі 7×7 з однаковими кубиками. На краях 10 зупинок із назвами (Платформа 9¾, Гоґсмід, Дірявий Казан, Барліг…): 5 колійних і 5 дорожніх. У центрі - Гоґвортс 3×3.
- **Бали тільки наприкінці.** Під час гри жодних сум. Хід суперника в поточному раунді прихований. Є лише особистий «записник» із підказками по власній мапі (можна вимкнути).
- **Фінал - вистава.** Обоє тиснуть «Відкрити конверти», і бали відкриваються по черзі: вікна Гоґвортсу, мережі, найдовша дорога (їде автобус), найдовша колія (їде потяг), стрічки, завдання, і насамкінець мінуси за обірвані кінці.
- **За що бали.** Мережі, що з'єднують зупинки (що більше зупинок в одній мережі, то щедріше); найдовша колія й найдовша дорога (1 за клітинку); стрічка +3 тому, в кого лінія довша; вікна Гоґвортсу в центрі; три спільні завдання; мінус 1 за кожен обірваний кінець.
- **Особливі шматки.** У кожного свій ряд із шести власних малюнків (вузол «Кінгс-Крос», двір «Дірявого Казана», «Розминка», «Подвійна колія», «Подвійний віраж», «Дві пересадки»). Один на раунд, три на гру, кожен лише раз.
- **Кубики наші.** Колійний, дорожній, мандрівний (форма задана, тип обираєш сам) і чарівний (пересадки, віадук, сова, паличка). Каміна й верби немає: чари дають лише вибір шматка, а не безкоштовні з'єднання.
- **Потяг і автобус їздять.** Щойно з'єднуєш дві зупинки, ними одразу проїжджає рейс, із пересадкою з потяга на автобус на станції.
- **Тривалість.** 7 раундів, 15-20 хвилин удвох, фінальне відкриття близько хвилини.
- **Чесність.** Мапа й кубики однакові, тож різницю робить лише гра. Баланс перевіряють боти: тисячі партій, таблиця цілей у розділі 5.
- **Не копія.** Власна шкала мереж, власні шматки, власні кубики, власна нічна мапа. Механіки схожі на класичні «намалюй маршрут», цифри й малюнки - наші.

---

Ukrainian mode name: **«Нічний рейс»** (ruleset id `night`). The existing game becomes the ruleset **«Пасажири»** (id `pax`) and is not changed.
Folder: `/home/user/YearPercentageBot/express/`. Hub port stays **5191**. One app, one hub, one `npm run lan`.

This file is the single source of truth for v2. Implementers follow it literally. `docs/PLAN.md` stays the source of truth for v1 and for everything this file says is "as v1". Private fan game for one couple; the limits of `docs/PLAN.md` (code-drawn original art, no logos or crests, no book text, Ukrainian UI text only from the strings section) apply unchanged.

A v1 fix pass (Floo at most once per game, the «same map / different maps» option with `mapMode`, a per-round summary and a live score sheet) lands before v2 starts. **Every workstream re-reads the files it edits**; where this plan quotes v1 code, the code in the repository wins.

---

## 0. Decisions at a glance

| Topic | Decision |
|---|---|
| Packaging | **Second ruleset inside the same app** (section 3). New code lives in new folders (`engine2`, `ai2`, `sim2`, `content2`, `ui2`, `game2`); v1 folders are not edited except the named shell files of 3.4, and only additively. |
| Board | One shared layout per game: 7x7, **10 exits** (3 on the west side, 3 on the east side, 2 on the north side, 2 on the south side), 5 rail and 5 road, each a named place. Exit types and places are drawn from the game seed, the same for both players. Central 3x3 zone is Hogwarts. |
| Networks | Rails (train «Гоґвортс-експрес») and roads (bus «Лицарський автобус»). They join only inside station pieces. |
| Round | 7 rounds. 4 dice per round, the same for both players: rail die, road die, free die (shape fixed, the player picks rail or road), magic die. Optionally 1 special piece. Simultaneous play. |
| Hidden information | No points are shown during play. The opponent's pieces of the **current round** are hidden until both press Done. A private notebook shows my own category values, never a grand total and never the opponent's (2.9). |
| Scoring | Only at the end: network scale, longest rail, longest road, ribbons for the longer line (the only comparative category), Hogwarts windows, 3 public quests, minus loose ends. |
| Reveal | A `sealed` phase where both tap «Відкрити конверти», then a staged, skippable animated reveal (section 6), about 45-60 s. |
| Specials | 6 own designs per player, at most 1 per round, at most 3 per game, each design once. |
| Magic | No Floo, no willow. Magic faces only widen the choice of piece (owl, wand). |
| Reuse | Hub, rooms, store, socket, sessions, audio, platform, persistence, styles tokens, fonts, train motion (`ui/train/motion.ts`, `run.ts`, `particles.ts`, engine/carriage sprites), path type and `pointAt`. |
| Language | UI Ukrainian only, all strings in section 9. Code, comments, tests, docs in English. |

### 0.1 What is ours and must stay ours

Similar mechanics to the classic route-drawing games are intended. These things are our own and reviewers reject changes that drift away from them:

- the exit arrangement (10 exits, 3/3/2/2, types and places drawn per game) and the named places;
- the network scale `NET_SCALE` (2.6), which must never become `4 * (exits - 1)`;
- the six special pieces (2.4): none is a four-way all-joined piece;
- the dice (2.3): dedicated rail and road dice, a free-type die, a magic die with owl and wand;
- ribbons, Hogwarts windows with the full-castle bonus, the quest race;
- the night-map look (7.3).

---

## 1. Why this design (short rationale for the owner's feedback)

| Feedback | Answer in «Нічний рейс» |
|---|---|
| Scoring was hard to follow | Six plain categories counted once, shown one by one in the reveal with the counted things lighting up on the board. The notebook teaches them during play by highlighting what counts. |
| Quests unfair because maps differed | One shared layout; quests name places that sit at the same exits for both. |
| Rails and ordinary roads that you join | Two networks, transfer stations, a viaduct. |
| Floo overpowered | Nothing in v2 creates a connection or points for free. Magic faces only change which piece you may draw, and both players get the same face (2.3.1). |
| No intrigue | Points are sealed until the end; the opponent's current round is hidden; the reveal is staged with minus points last. |
| Global goals | Longest rail, longest road, ribbons, Hogwarts zone. |
| Special pieces, limited | Row of six, 1 per round, 3 per game. |
| Keep v1 | Untouched; the lobby picks the ruleset. |

---

## 2. Game rules (exact)

### 2.1 Board, exits, places

- Cells `cell = y * 7 + x`, `x`, `y` in `0..6`, `(0,0)` top-left. `Dir`: `0 N, 1 E, 2 S, 3 W`, `opposite(d) = (d + 2) % 4` (as v1).
- No terrain. Every cell is empty or holds one piece.
- **Castle zone** `CASTLE_CELLS = [16,17,18,23,24,25,30,31,32]` (x and y in 2..4). The centre cell is 24.
- **Exit slots**, clockwise, fixed positions:

| Slot | Side | Cell | (x,y) |
|---|---|---|---|
| 0 | N | 2 | (2,0) |
| 1 | N | 4 | (4,0) |
| 2 | E | 13 | (6,1) |
| 3 | E | 27 | (6,3) |
| 4 | E | 41 | (6,5) |
| 5 | S | 46 | (4,6) |
| 6 | S | 44 | (2,6) |
| 7 | W | 35 | (0,5) |
| 8 | W | 21 | (0,3) |
| 9 | W | 7 | (0,1) |

- Each slot has a net (`rail` or `road`) and a place. Places:

| `PlaceId2` | Net | Ukrainian name | Icon (`IconId` of `content/places.ts`, or new) |
|---|---|---|---|
| `platform` | rail | Платформа 9¾ | the v1 depot icon (`depotIcon()`) |
| `hogsmeade` | rail | Гоґсмід | `village` |
| `gringotts` | rail | Ґрінґотс | `bank` |
| `quidditch` | rail | Квідичне поле | `pitch` |
| `shack` | rail | Верескли́ва Халупа | `shack` |
| `cauldron` | road | Дірявий Казан | `pub` |
| `privet` | road | Тисова вулиця, 4 | `house` |
| `burrow` | road | Барліг | `burrow` |
| `godric` | road | Ґодрикова Долина | `valley` |
| `diagon` | road | Алея Діаґон | `street` |

Hogwarts is not an exit; it is the castle zone (icon `castle` as a watermark).

- **Layout draw** `drawLayout(rng)`: rejection sampling, at most 500 tries, then `FIXTURE_LAYOUT`.
  1. Shuffle 5 `rail` and 5 `road` over the 10 slots. Reject unless: the E side (slots 2-4) has both nets; the W side (7-9) has both nets; the four N and S slots (0, 1, 5, 6) together have both nets; and at least one pair of ring-neighbouring slots (`i`, `(i + 1) % 10`) has the same net (never a fully alternating ring).
  2. Shuffle the 5 rail places over the rail slots and the 5 road places over the road slots. Reject unless these pairs sit on **different sides**: `platform`/`hogsmeade`, `cauldron`/`privet`, `burrow`/`quidditch` (the named quests of 2.8 are then never trivial).
- `FIXTURE_LAYOUT` (also the layout of the how-to pictures and of engine tests): slots 0..9 = `cauldron`(road), `hogsmeade`(rail), `gringotts`(rail), `burrow`(road), `diagon`(road), `shack`(rail), `privet`(road), `platform`(rail), `godric`(road), `quidditch`(rail).

### 2.2 Pieces

A piece occupies one cell. It has **exits**, each with a net, split into **groups**; exits of one group are joined inside the cell. A group that contains both nets is a **station group** (a transfer). Base shapes at `rot 0`, `flip false`:

| `Kind2` | Class | Ukrainian name | Groups at rot 0 (`R` rail, `D` road) | Stations |
|---|---|---|---|---|
| `railS` | basic | Пряма колія | `[[N:R, S:R]]` | - |
| `railC` | basic | Поворот колії | `[[N:R, E:R]]` | - |
| `railT` | basic | Стрілка | `[[N:R, E:R, S:R]]` | - |
| `roadS` | basic | Пряма дорога | `[[N:D, S:D]]` | - |
| `roadC` | basic | Поворот дороги | `[[N:D, E:D]]` | - |
| `roadT` | basic | Розвилка | `[[N:D, E:D, S:D]]` | - |
| `stS` | transfer | Пересадка | `[[N:R, S:D]]` | 1 |
| `stC` | transfer | Пересадка на розі | `[[N:R, E:D]]` | 1 |
| `via` | transfer | Віадук | `[[N:R, S:R], [E:D, W:D]]` (rail on a bridge over the road, not joined) | - |
| `kingsX` | special | Вузол «Кінгс-Крос» | `[[W:R, E:R, N:D]]` | 1 |
| `kazan` | special | Двір «Дірявого Казана» | `[[W:D, E:D, N:R]]` | 1 |
| `weave` | special | Розминка | `[[N:R, E:R], [S:D, W:D]]` (a rail curve and a road curve, not joined) | - |
| `twinRail` | special | Подвійна колія | `[[N:R, E:R], [S:R, W:R]]` | - |
| `twinRoad` | special | Подвійний віраж | `[[N:D, E:D], [S:D, W:D]]` | - |
| `duo` | special | Дві пересадки | `[[N:R, E:D], [S:R, W:D]]` (two corner transfers, not joined to each other) | 2 |

- **Orientation** = `rot` (0..3 clockwise quarter turns) and `flip` (boolean). `exitsOf2(kind, rot, flip)`: take the base groups; if `flip`, swap E and W; then rotate every exit by `rot`. Unlike v1, `flip` is stored, because `stC` and `duo` have mirror forms that no rotation produces.
- `orientsOf(kind)`: the list of `(rot, flip)` with pairwise different exit layouts, lowest `flip` then lowest `rot` first, found by brute force over the 8 combinations. Expected sizes: `railS 2, railC 4, railT 4, roadS 2, roadC 4, roadT 4, stS 4, stC 8, via 2, kingsX 4, kazan 4, weave 4, twinRail 2, twinRoad 2, duo 4`. A unit test asserts exactly these.
- `canonOrient(kind, rot, flip)`: the member of `orientsOf(kind)` with the same exit layout. The engine stores placed pieces canonically.
- Station kinds (`isStationKind`): `stS`, `stC`, `kingsX`, `kazan`, `duo`.

### 2.3 Dice

Each round the hub rolls four dice from the game seed (`rollRound2`, stateless, `rng = mulberry32(hash32(seed, 2, round))`). Both players use the same roll. Weights are digital; the dice are drawn as cubes.

| Die | Index | Name | Faces and weights | What the player draws |
|---|---|---|---|---|
| Rail die | 0 | Колійний кубик | `railS` 3, `railC` 3, `railT` 2 | that piece |
| Road die | 1 | Дорожній кубик | `roadS` 3, `roadC` 3, `roadT` 2 | that piece |
| Free die | 2 | Мандрівний кубик | shape `S` 3, `C` 3, `T` 2 | the rail **or** the road piece of that shape (`S`: `railS`/`roadS`, and so on) |
| Magic die | 3 | Чарівний кубик | `stS` 3, `stC` 3, `via` 2, `owl` 1, `wand` 1 | see below |

Magic faces:

| `MagicFace2` | Ukrainian name | Effect |
|---|---|---|
| `stS` | Пересадка | place `stS` |
| `stC` | Пересадка на розі | place `stC` |
| `via` | Віадук | place `via` |
| `owl` | Сова-листоноша | place one more piece allowed by die 0, 1 or 2 of this round (for the free die: either net) |
| `wand` | Чарівна паличка | place any one basic or transfer piece (9 kinds). Never a special. |

`kindsForDie2(dice, die)`: die 0 `[dice.rail]`; die 1 `[dice.road]`; die 2 the two kinds of the shape; die 3: `[face]` for `stS`/`stC`/`via`, the union of dice 0-2 for `owl` (without duplicates, order rail, road, free), the 9 non-special kinds for `wand`.

#### 2.3.1 The Floo lesson (design rule for magic)

Floo broke v1 because one face created a permanent connection without any drawing. In v2 a die face or a special piece may only decide **which piece** is drawn. Nothing creates a connection across empty cells, nothing scores by itself, nothing touches the other player's board. Target N14 (5.4) checks that games with many owl or wand faces do not score differently.

### 2.4 Special pieces

- Every player has the same row of six: `kingsX`, `kazan`, `weave`, `twinRail`, `twinRoad`, `duo`.
- A special is an extra action in a round; it does not use a die.
- Limits: at most `SPECIALS_PER_ROUND = 1` per round, at most `SPECIALS_PER_GAME = 3` per game, each kind at most once per game.
- A special is never mandatory. It obeys the placing rule of 2.5 like any piece.

### 2.5 Placing (the legality rule)

A piece `(kind, rot, flip)` may be placed on cell `c` if and only if:

1. `c` is empty (`occupied` otherwise);
2. **no mismatch** (`mismatch` otherwise): for every exit `(d, net)` of the piece, if the neighbour cell in direction `d` holds a piece with an exit facing back (`opposite(d)`), that exit has the same net; and if `c` has a board exit on side `d`, the board exit has the same net;
3. **at least one exit links** (`no_link` otherwise): for some exit `(d, net)`, the neighbour holds a piece with a same-net exit facing back, or `c` has a same-net board exit on side `d`.

`canPlace2` returns `'ok' | 'occupied' | 'mismatch' | 'no_link'`, checked in that order. Nothing else is checked. An exit may point at an empty cell, at a blank side of a neighbour or at a plain board edge. A blank side of the new piece may face a neighbour's exit or a board exit (which is then blocked). Pieces placed earlier in the same round count as placed.

- You **must** use every die that has at least one legal action; `done` is rejected with `must_place` otherwise. A die with no legal action when you press Done is skipped with no penalty.
- Undo is a stack over this round's actions (dice and special alike); `reset` removes all of them. After Done nothing can be changed.

### 2.6 Networks, lines, castle, loose ends (definitions used by scoring)

Graph of one board (`analyze2`):

- Nodes: every group of every placed piece; every exit slot.
- Edges: two piece groups in neighbouring cells with same-net exits facing each other; a piece group and the exit slot of its cell when the group has a same-net exit on the slot's side.
- A **component** is a connected set of nodes. A **network** is a component with at least 2 exit slots. A component is **served** if it has at least 1 exit slot.

**Network points.** Each network with `n` exits scores `NET_SCALE[n]`:

| Exits `n` | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|
| Points | 2 | 5 | 8 | 12 | 16 | 21 | 27 | 33 | 40 |

The scale is convex on purpose: one network of 6 (16) beats two of 3 (10), so joining rail and road networks through transfers is always worth it.

**Longest line** of a net (`longestLine(pieces, net)`): the longest sequence of **distinct cells** `c1..ck` such that consecutive cells are neighbours with exits of that net facing each other, and in every inner cell the two exits used belong to one group of the piece. A cell is used at most once (also a `twinRail`, a `via`). Length is `k`; each cell scores `LINE_POINT = 1`. A single piece of that net has length 1. The line does not need to touch an exit. Ties between equally long lines are broken deterministically (lowest start cell, then lexicographically lowest cell sequence) so both clients animate the same one. Implementation: depth-first search from every cell that has an exit of the net, with a visited-cell mask; a hard cap of 200000 expansions returns the best line found so far (a test shows a full 49-cell board stays far below the cap).

**Ribbons** (the only category that compares the players). For rail, and separately for road: if the longer of the two players' lines has at least `RIBBON_MIN = 4` cells, its owner gets `RIBBON = 3`. If both are equal and at least `RIBBON_MIN`, both get `RIBBON_TIE = 1`.

**Hogwarts windows.** A castle cell is **lit** when it holds a piece with at least one group in a served component. Each lit cell scores `CASTLE_CELL = 1`; all nine lit adds `CASTLE_FULL = 2` (maximum 11).

**Loose ends.** An exit `(d, net)` of a piece on cell `c` is loose when the neighbour cell in direction `d` is on the board and is empty or holds a piece with no exit facing back. An exit that points off the board is **not** loose (it either meets a board exit, which is the same net by rule 2 of 2.5, or it fades into the fog at the map edge). Each loose end costs `LOOSE2 = 1`. Unused board exits cost nothing.

### 2.7 End of game and total

After round 7 both players are done, the phase becomes `sealed` (no scores exist yet in the state). When both players have sent `ready`, the engine computes `final` and the phase becomes `over`.

`total = networks + rail line + road line + rail ribbon + road ribbon + castle + quests - loose ends`. The total may be negative in theory; it is not clamped.

Winner: higher total. Tie-breakers in order: fewer loose ends; more exits in the largest network; otherwise a shared win.

### 2.8 Quests

Three public quests per game, the same for both players. They are checked for both players at the end of every round (1..7), on the full boards. The round of first fulfilment is recorded in `questsDone` and becomes public at once (a rosette on the quest chip). A fulfilled quest stays fulfilled.

Points are added only in the final scoring: `QUEST_FIRST = 6` if the opponent had not fulfilled the quest in an **earlier** round, else `QUEST_SECOND = 3`. Same round: both get 6. Each quest pays a player at most once.

Pool of 10:

| `QuestId` | Ukrainian title | Fulfilled when | Group |
|---|---|---|---|
| `express` | Гоґвортс-експрес | exits `platform` and `hogsmeade` are in one component of the **rail-only** graph (ignore road exits; station groups keep only their rail exits) | A |
| `nightBus` | Маршрут Лицарського автобуса | exits `cauldron` and `privet` are in one component of the **road-only** graph | A |
| `crossTown` | На матч із пересадкою | exits `burrow` and `quidditch` are in one network | A |
| `fiveStops` | П'ять зупинок | some network has at least `QUEST_N.fiveStops = 5` exits | B |
| `fourSides` | Чотири сторони світу | some network has an exit on each of the four sides | B |
| `heart` | Серце замку | the centre cell 24 holds a station kind and is lit | - |
| `threeTransfers` | Три пересадки | at least `QUEST_N.threeTransfers = 3` station-kind pieces have no loose end | - |
| `ring` | Кільцева | the graph of piece groups (exit slots left out) has a cycle: `edges - nodes + components > 0` | - |
| `tidy` | Чиста робота | at least `QUEST_N.tidyPieces = 12` pieces on the board and no loose end | - |
| `longBoth` | Довга колія, довга дорога | longest rail and longest road are both at least `QUEST_N.longBoth = 6` | - |

Draw for a game (`drawQuests(rng)`): shuffle the pool with the game RNG and take quests in that order, skipping a quest whose group (A or B) is already taken, until 3 are chosen.

Every quest has `questFulfilled(id, layout, pieces): boolean` and `questProgress(...)` in `[0, 0.95]` while unfulfilled and exactly 1 when fulfilled (bots, and the three progress dots of the chip). Progress is about **my own** board; the dots are shown only for my seat.

### 2.9 What a player sees during play (the intrigue rules)

- **Own board:** everything.
- **Opponent's board:** the state at the end of the previous round. Pieces and specials of the current round are removed by `redactFor2`; only the number of actions done this round (`pendingCount`) and the `done` flag are visible. Reason: the layout and the dice are identical, so a live view would let the second player copy the first. It also gives each round end a small reveal: the opponent's new pieces draw themselves on the mini board.
- **Quests:** who has fulfilled which quest, as of the last round end. Quest reward values are printed in the quest sheet. This is the only public score information, and it is an event, not a sum.
- **No totals.** No screen shows a total for anyone before the reveal.
- **Private notebook** («Мій записник», test id `notebook`): my own board only. Per category it shows the current count and what it would score if the game ended now (networks with their exit counts, longest rail, longest road, lit windows, quests fulfilled with 6 or 3, loose ends), and tapping a row highlights the counted cells on my board. It has **no sum line** and shows the ribbons as «?». Setting `hints` (default on) switches the numbers off; the notebook then shows only the rules and the scale.
- Justification for private hints: on paper every player can count their own sheet at any time, so hiding my own category values protects nothing; it only makes the scoring opaque, which was the main complaint about v1. The intrigue is the opponent's sheet and the comparison, and both stay sealed: the opponent's final round is invisible, ribbons depend on both sheets, and second-place quest values and the loose-end sting are only settled in the reveal.

### 2.10 Play length

7 rounds x (4 dice + at most one special) = at most 31 pieces on 49 cells. Target 15-20 minutes for two people including a reveal of about one minute (measured in workstream V7).

---

## 3. Architecture decision: one app, two rulesets

**Decision: v2 is a second ruleset inside `express`.** One `npm run lan`, one port, one QR code, one lobby that lists rooms of both rulesets.

Why not a sibling app: a sibling would duplicate about 6000 lines that are ruleset-agnostic (hub, static server, LAN banner, room store, reconnecting socket, online session, audio, platform, persistence, settings, styles, fonts) and would give the owner two commands, two ports and two home-screen icons. The game-specific surface the hub and the sessions touch is small: `newGame`, `applyIntent`, `redactFor`, `encodeGame`, `decodeGame`, "is the game over", and intent parsing. That is a seven-function interface (3.3).

Why not parameterise the v1 engine: v1 rules are built on one track type, a depot, coloured station pairs, terrain, Floo and per-round scoring. v2 has typed exits, flips, board exits and end scoring. A shared engine would be mostly `if (rules === ...)`. Separate pure engines with a shared wire and shell are simpler and keep every v1 engine, bot, sim and UI test byte-for-byte untouched.

### 3.1 How v1 keeps working untouched

- **"Absent means pax."** Every new field on the wire, in saved rooms and in session snapshots is optional and is **omitted** for v1 games. The hub never writes `rules` for a `pax` room. v1 frames, saved room files and snapshots stay byte-identical, so no v1 test needs an edit. (The fix pass uses the same pattern for `mapMode`.)
- v2 intents travel in their own frame type `intent2`; the v1 `intent` frame and its parser are not changed.
- v1 folders `src/engine`, `src/ai`, `src/sim`, `src/content`, `src/ui`, `src/audio` (except additive SFX, 7.6), `scripts`, and every existing `*.test.ts` and `e2e/*.spec.ts` are **read-only** for v2 work. The only v1 files that may be edited are the shell files of 3.4.
- Acceptance for every v2 workstream: `npm run typecheck`, `npm test` and (for V2, V5, V6, V7) the existing e2e specs pass **without any change to an existing test file**. If an existing assertion truly cannot survive, stop and write `docs/requests/v2-<ws>-<topic>.md`; V7 and the coordinator decide.

### 3.2 Shared types that generalise (`src/shared/`, all additive, done by V0)

New file `src/shared/ruleset.ts`:

```ts
import type { GameState, Intent, IntentError } from './types';
import type { Game2State, Intent2, IntentError2 } from './types2';
export type RulesetId = 'pax' | 'night';
export const RULESET_IDS: RulesetId[] = ['pax', 'night'];
export type AnyGame = GameState | Game2State;            // discriminated by `v`: 1 or 2
export type AnyIntent = Intent | Intent2;
export type AnyIntentError = IntentError | IntentError2;
export const rulesOf = (g: AnyGame): RulesetId => (g.v === 2 ? 'night' : 'pax');
```

`src/shared/session.ts` (the existing names keep their exact meaning):

```ts
export interface SessionSnapshotOf<G, E> { /* every field of today's SessionSnapshot, with game: G | null and lastError: E | RoomError | null */
  rules?: 'night';                         // absent = pax
}
export type SessionSnapshot = SessionSnapshotOf<GameState, IntentError>;        // v1, unchanged shape
export type Session2Snapshot = SessionSnapshotOf<Game2State, IntentError2> & { rules: 'night' };
export interface SessionOf<G, I, E> { get(): SessionSnapshotOf<G, E>; subscribe(fn: (s: SessionSnapshotOf<G, E>) => void): () => void;
  send(intent: I): void; rematch(): void; leave(): void; dispose(): void }
export type Session = SessionOf<GameState, Intent, IntentError>;                // v1, unchanged
export type Session2 = SessionOf<Game2State, Intent2, IntentError2>;
```

`src/shared/wire.ts` (WIRE_VERSION stays 1):

```ts
// RoomView:      game: AnyGame | null;   rules?: 'night';
// C2S create:    { t: 'create'; name: string; mapMode?: MapMode; rules?: 'night' }
// C2S new:       { t: 'intent2'; intent: Intent2 }
// S2C rooms:     open: { code: string; name: string; mapMode?: MapMode; rules?: 'night' }[]
// S2C rejected:  error: IntentError | IntentError2 | RoomError
```

`RoomView.game` widening is the only non-optional type change. v1 client code that reads `room.game` as `GameState` sits in `onlineSession.ts`, which is a shell file and narrows by `room.rules`.

### 3.3 Hub: the ruleset registry (`server/rulesets.ts`, new, V2)

```ts
export interface ServerRuleset<G, I> {
  id: RulesetId;
  newGame(o: { seed: number; firstSeed: number; gameIndex: number; mapMode?: MapMode; pairs: MapPair[] }): G;
  apply(g: G, seat: Seat, intent: I): { ok: true; state: G } | { ok: false; error: AnyIntentError };
  redact(g: G, seat: Seat): G;
  encode(g: G): string;
  decode(text: string): G | null;
  isOver(g: G): boolean;
  parseIntent(x: unknown): I | null;        // strict; night: cell 0..48, rot 0..3, flip boolean, die 0..3, known kind
}
export const RULESETS: { pax: ServerRuleset<GameState, Intent>; night: ServerRuleset<Game2State, Intent2> };
```

- `pax` wraps exactly the calls `rooms.ts` makes today (move the current `pick`/`startGame` logic and `parseIntent` into it unchanged).
- `night`: `newGame2({ seed })`, `applyIntent2`, `redactFor2`, `encodeGame2`, `decodeGame2`, `phase === 'over'`.
- `rooms.ts`: `Room` gains `rules: RulesetId` (from `create.rules`, default `pax`). The call sites (`startGame`, `intent`, `rematch`, `view`, `toSaved`, `restore`) go through `RULESETS[room.rules]`. `intent` frames in a `night` room and `intent2` frames in a `pax` room are rejected with `bad_intent`. `rematch` in a `night` room starts a new game with a new seed (new layout, new quests). `view` and `openRooms` add `rules: 'night'` only for night rooms.
- `store.ts`: `SavedRoom` gains optional `rules?: 'night'`; `restore` decodes with the matching ruleset.
- Server import rule gains `../src/engine2/**` and `../src/shared/**` (already allowed).

### 3.4 Client shell (the only v1 files that may be edited, and by whom)

| File | Change | Workstream |
|---|---|---|
| `src/shared/wire.ts`, `src/shared/session.ts` | 3.2 | V0 |
| `src/shared/imports.test.ts` | new folders and rules of 3.5 (a rule file, not a game test) | V0 |
| `src/state/settings.ts` | add `ruleset: RulesetId` (default `'pax'`), `hints: boolean` (default `true`), `seenHowTo2: boolean` (default `false`), sanitised | V0 |
| `src/state/store.ts` | `Screen` gains `'game2' \| 'results2' \| 'howto2'`; add `session2: Session2Snapshot \| null` and `setSession2` | V0 |
| `server/rooms.ts`, `server/store.ts` | 3.3 | V2 |
| `src/session/onlineSession.ts` | accepts `state` frames of both rulesets (validate night games with `decodeGame2`), exposes `rules` on the snapshot (omitted for pax), `create(name, o?: { rules?: RulesetId; mapMode?: MapMode })`, `send2(intent: Intent2)` which sends `intent2` | V2 |
| `src/game/sessionHost.ts` | routes snapshots: `rules === 'night'` goes to `game2/host2.ts` (`handleSnapshot2`), everything else follows today's path unchanged; `startSolo` reads `settings.ruleset` and calls `startSolo2` for `night`; `detach` also clears the v2 host | V2 |
| `src/App.tsx` | renders `Game2Screen`, `Results2Screen`, `HowTo2Screen` for the new screens; renders `Gallery2` instead of the app when the URL has `?gallery2`; music key for `game2`/`results2` | V2 |
| `src/main.tsx` | with `?debug`, also calls `installDebugApi2()` after v1's installer (it adds `window.__chuh.v2`) | V2 |
| `src/ui/screens/TitleScreen.tsx` | the ruleset switch (`rules-pax`, `rules-night`), stored in `settings.ruleset`; `btn-howto` opens the how-to of the selected ruleset; `btn-resume` also considers `chuh.solo2` | V2 |
| `src/ui/screens/LobbyScreen.tsx` | the same switch above «Створити гру»; a ruleset badge on each open room (`room-rules-<CODE>`); `mapMode` control (from the fix pass) is shown only for `pax` | V2 |
| `src/ui/screens/SettingsScreen.tsx` | row `set-hints` | V2 |

Default `settings.ruleset` is `'pax'`, so every existing e2e spec (which taps `btn-solo` or `btn-create` on a fresh profile) still starts v1.

### 3.5 New folders and dependency rules

```
src/shared/    types2.ts constants2.ts ruleset.ts                                   V0 (frozen after V0)
src/engine2/   pieces.ts (V0)  layout.ts board.ts legal.ts graph.ts longest.ts quests.ts scoring.ts
               game.ts routes.ts path.ts links.ts serialize.ts testkit.ts index.ts *.test.ts      V1
               tuning.ts (V1 creates with the values of 4.2, V4 owns afterwards; engine and bots read numbers through it)
src/content2/  uk2.ts places2.ts fixtures.ts                                        V0
src/ai2/       fast.ts eval.ts bot.ts weights.ts variants.ts index.ts *.test.ts     V4
src/sim2/      runner.ts metrics.ts *.test.ts                                       V4
src/session/   localSession2.ts localSession2.test.ts                               V4
scripts/       balance2.ts lib2/*                                                   V4
server/        rulesets.ts rulesets.test.ts rooms2.test.ts                          V2
src/ui2/            Gallery2.tsx (V0 stub that renders null, V3 owns)
src/ui2/board/      Board2.tsx Glyph2.tsx geometry2.ts exits.tsx castle.tsx ghost2.ts *.test.ts    V3
src/ui2/vehicles/   sprites2.tsx vehicleRun.ts VehicleLayer.tsx *.test.ts           V3
src/ui2/components/ Dice2.tsx SpecialsRow.tsx                                       V3
src/ui2/components/ QuestStrip.tsx Notebook.tsx                                     V5
src/ui2/screens/    Game2Screen.tsx HowTo2Screen.tsx                                V5
src/ui2/reveal/     RevealStage.tsx Ledger.tsx SealedOverlay.tsx  + screens/Results2Screen.tsx     V6
src/game2/     host2.ts (V2 creates, V5 owns) linkDirector.ts linkRuntime.ts debugApi2.ts devSession.ts   V5
src/game2/     revealScript.ts revealPlayer.ts *.test.ts                            V6
src/styles/    night.css (V3)  game2.css (V5)  reveal.css (V6)
src/audio/     additive entries only (7.6)                                          V3
e2e/           helpers2.ts v2-*.spec.ts                                             V7
docs/          PLAN-V2.md  DEVIATIONS-V2.md  BALANCE-V2.md  balance-v2.json  requests/v2-*.md
```

Import rules added to `imports.test.ts`:

- `engine2` imports only `shared` and `engine/path` (the `TrainPath`/`PathSeg` types and `pointAt`).
- `content2` imports `shared`, `engine2`, `content/places` (for `IconId`).
- `ai2` imports `shared`, `engine2`, `content2`. `sim2` adds `ai2`.
- `session/localSession2.ts` may import `shared`, `engine2`, `content2`, `ai2`, `state`. `onlineSession.ts` may additionally import `engine2/serialize`.
- `ui2` and `game2` may import everything `ui` and `game` may, plus `engine2`, `content2`, `ai2`, `ui`, `game`, and each other. They may import React.
- From v1 UI code only the shell files of 3.4 import `game2` or `ui2` (`game` gains `game2` in its allow list; `ui` gains nothing: `App.tsx` is a root file).
- `engine`, `ai`, `sim`, `content`, `audio`, `platform`, `state` never import a `*2` folder.
- `engine2`, `ai2`, `content2`, `sim2` are pure (no DOM, timers, `Math.random`, `Date`).
- `server/**` may import `../src/engine2/**`.

---

## 4. Data model and engine API

### 4.1 `src/shared/types2.ts` - V0 writes exactly this

```ts
import type { Dir, Rot, Seat } from './types';
export type Net = 'rail' | 'road';
export type BasicKind = 'railS' | 'railC' | 'railT' | 'roadS' | 'roadC' | 'roadT';
export type TransferKind = 'stS' | 'stC' | 'via';
export type SpecialKind = 'kingsX' | 'kazan' | 'weave' | 'twinRail' | 'twinRoad' | 'duo';
export type DieKind = BasicKind | TransferKind;
export type Kind2 = DieKind | SpecialKind;
export type Shape = 'S' | 'C' | 'T';
export type MagicFace2 = 'stS' | 'stC' | 'via' | 'owl' | 'wand';
export type PlaceId2 = 'platform' | 'hogsmeade' | 'gringotts' | 'quidditch' | 'shack'
  | 'cauldron' | 'privet' | 'burrow' | 'godric' | 'diagon';
export type QuestId = 'express' | 'nightBus' | 'crossTown' | 'fiveStops' | 'fourSides'
  | 'heart' | 'threeTransfers' | 'ring' | 'tidy' | 'longBoth';

export interface Exit2 { dir: Dir; net: Net }
export interface BoardExit { slot: number; cell: number; side: Dir; net: Net; place: PlaceId2 }   // slot 0..9, see 2.1
export interface Layout2 { exits: BoardExit[] }                                                  // exactly 10, index = slot
export interface Placed2 { cell: number; kind: Kind2; rot: Rot; flip: boolean; round: number }

export interface Dice2 { rail: 'railS' | 'railC' | 'railT'; road: 'roadS' | 'roadC' | 'roadT'; free: Shape; magic: MagicFace2 }

export type Action2 =
  | { t: 'die'; die: 0 | 1 | 2 | 3; kind: DieKind; cell: number; rot: Rot; flip: boolean }
  | { t: 'special'; kind: SpecialKind; cell: number; rot: Rot; flip: boolean };
export type Intent2 =
  | { t: 'act'; action: Action2 }
  | { t: 'undo' } | { t: 'reset' } | { t: 'done' }
  | { t: 'ready' };                                    // phase 'sealed'
export type IntentError2 = 'wrong_phase' | 'already_done' | 'die_used' | 'bad_kind' | 'occupied' | 'mismatch' | 'no_link'
  | 'special_round' | 'special_limit' | 'special_used' | 'nothing_to_undo' | 'must_place' | 'bad_intent';

export interface Player2 {
  pieces: Placed2[];                      // the board; this round's pieces are included (removed in a redacted opponent view)
  pending: Action2[];                     // this round's actions in order (empty in a redacted opponent view)
  pendingCount: number;                   // = pending.length, survives redaction
  done: boolean;
  specialsUsed: SpecialKind[];            // in order of use (this round's hidden in a redacted opponent view)
  questsDone: Partial<Record<QuestId, number>>;   // round of fulfilment, public
  skipped: number;
  ready: boolean;                         // phase 'sealed'
}
export interface NetScore { exits: number[]; cells: number[]; points: number }        // exits = slots, ascending
export interface LineScore { cells: number[]; points: number }                        // cells in travel order
export interface Final2 {
  networks: NetScore[];                   // only networks (>= 2 exits), most exits first, then lowest slot
  netPoints: number;
  rail: LineScore; road: LineScore;
  railRibbon: number; roadRibbon: number; // 0, RIBBON_TIE or RIBBON
  castle: { cells: number[]; full: boolean; points: number };
  quests: { id: QuestId; round: number | null; points: number }[];   // the 3 quests in game order
  questPoints: number;
  loose: { cell: number; dir: Dir }[];
  total: number;
}
export interface Game2State {
  v: 2;
  rules: 'night';
  seed: number;
  layout: Layout2;
  quests: [QuestId, QuestId, QuestId];
  round: number;                          // 1..7; stays 7 in 'sealed' and 'over'
  phase: 'place' | 'sealed' | 'over';
  dice: Dice2;
  players: [Player2, Player2];
  final: [Final2, Final2] | null;         // null until 'over'
  winner: Seat | 'tie' | null;
}
```

### 4.2 `src/shared/constants2.ts` - V0 writes exactly this (tunables: see 5.5)

```ts
export const ROUNDS2 = 7;
export const RAIL_WEIGHTS = { railS: 3, railC: 3, railT: 2 } as const;
export const ROAD_WEIGHTS = { roadS: 3, roadC: 3, roadT: 2 } as const;
export const FREE_WEIGHTS = { S: 3, C: 3, T: 2 } as const;
export const MAGIC2_WEIGHTS = { stS: 3, stC: 3, via: 2, owl: 1, wand: 1 } as const;
export const NET_SCALE = [0, 0, 2, 5, 8, 12, 16, 21, 27, 33, 40] as const;   // index = exits in the network
export const LINE_POINT = 1, RIBBON = 3, RIBBON_TIE = 1, RIBBON_MIN = 4;
export const CASTLE_CELL = 1, CASTLE_FULL = 2;
export const QUEST_FIRST = 6, QUEST_SECOND = 3;
export const QUEST_N = { fiveStops: 5, threeTransfers: 3, tidyPieces: 12, longBoth: 6 } as const;
export const LOOSE2 = 1;
export const SPECIALS_PER_ROUND = 1, SPECIALS_PER_GAME = 3;
export const CASTLE_CELLS = [16, 17, 18, 23, 24, 25, 30, 31, 32] as const;
export const SLOTS = [ { cell: 2, side: 0 }, { cell: 4, side: 0 }, { cell: 13, side: 1 }, { cell: 27, side: 1 }, { cell: 41, side: 1 },
  { cell: 46, side: 2 }, { cell: 44, side: 2 }, { cell: 35, side: 3 }, { cell: 21, side: 3 }, { cell: 7, side: 3 } ] as const;
```

### 4.3 Engine API (`src/engine2/index.ts` re-exports exactly these)

```ts
// pieces.ts  (V0 implements fully, with tests)
export const KINDS2: Kind2[]; export const DIE_KINDS: DieKind[]; export const SPECIAL_KINDS: SpecialKind[];
export interface Orient { rot: Rot; flip: boolean }
export function exitsOf2(kind: Kind2, rot: Rot, flip: boolean): Exit2[][];
export function orientsOf(kind: Kind2): Orient[];
export function canonOrient(kind: Kind2, rot: Rot, flip: boolean): Orient;
export function isStationKind(kind: Kind2): boolean; export function isSpecial(kind: Kind2): kind is SpecialKind;
export function stationGroups(kind: Kind2, rot: Rot, flip: boolean): boolean[];   // per group: contains both nets
// layout.ts
export function drawLayout(rng: () => number): Layout2;
export function exitAt(layout: Layout2, cell: number, side: Dir): BoardExit | null;
export function slotOfPlace(layout: Layout2, place: PlaceId2): number;
// board.ts
export function grid2(pieces: Placed2[]): (Placed2 | null)[];       // 49 entries
export function neighbour2(cell: number, d: Dir): number | null;
// legal.ts
export type PlaceCheck = 'ok' | 'occupied' | 'mismatch' | 'no_link';
export function canPlace2(layout: Layout2, pieces: Placed2[], kind: Kind2, cell: number, rot: Rot, flip: boolean): PlaceCheck;
export function kindsForDie2(dice: Dice2, die: 0 | 1 | 2 | 3): DieKind[];
export function usedDice2(p: Player2): boolean[];                   // length 4
export function legalActions2(g: Game2State, seat: Seat, die: 0 | 1 | 2 | 3): Action2[];   // distinct orientations only
export function hasLegalAction2(g: Game2State, seat: Seat, die: 0 | 1 | 2 | 3): boolean;
export function specialsLeft(p: Player2): { kinds: SpecialKind[]; thisRound: boolean };    // thisRound: one may still be placed this round
export function legalSpecials2(g: Game2State, seat: Seat): Action2[];
// graph.ts
export interface Comp { exits: number[]; cells: number[] }          // slots ascending; cells ascending, each cell once
export interface Analysis2 {
  comps: Comp[];
  compOf(cell: number, group: number): number;
  networks: Comp[];                    // comps with >= 2 exits, most exits first, then lowest slot
  lit: number[];                       // lit castle cells
  loose: { cell: number; dir: Dir }[];
  cycles: number;
  exitComp: number[];                  // per slot: comp index, or -1 when nothing is attached
}
export function analyze2(layout: Layout2, pieces: Placed2[], opts?: { only?: Net }): Analysis2;   // only: the rail-only or road-only graph
// longest.ts
export function longestLine(pieces: Placed2[], net: Net): number[];
// quests.ts
export const QUEST_IDS: QuestId[]; export const QUEST_GROUP: Partial<Record<QuestId, 'A' | 'B'>>;
export function questFulfilled(id: QuestId, layout: Layout2, pieces: Placed2[]): boolean;
export function questProgress(id: QuestId, layout: Layout2, pieces: Placed2[]): number;
export function drawQuests(rng: () => number): [QuestId, QuestId, QuestId];
// scoring.ts
export interface BoardScore { networks: NetScore[]; netPoints: number; rail: LineScore; road: LineScore;
  castle: Final2['castle']; loose: Final2['loose'] }
export function scoreBoard(layout: Layout2, pieces: Placed2[]): BoardScore;        // one board, no ribbons, no quests (notebook, bots)
export function questPoints(g: Game2State, seat: Seat): Final2['quests'];
export function finalScores(g: Game2State): [Final2, Final2];
export function decideWinner2(f: [Final2, Final2]): Seat | 'tie';
// game.ts
export function rollRound2(seed: number, round: number): Dice2;
export function newGame2(o: { seed: number; layout?: Layout2; quests?: [QuestId, QuestId, QuestId] }): Game2State;   // overrides are for tests and debug
export function applyIntent2(g: Game2State, seat: Seat, intent: Intent2): { ok: true; state: Game2State } | { ok: false; error: IntentError2 };
export function redactFor2(g: Game2State, seat: Seat): Game2State;
// routes.ts, path.ts, links.ts: see 6.1
// serialize.ts
export function encodeGame2(g: Game2State): string;
export function decodeGame2(text: string): Game2State | null;       // strict; null on anything malformed or inconsistent
// testkit.ts (also used by game2/devSession.ts)
export function randomRound2(g: Game2State, seat: Seat): Intent2[];   // legal uniformly random play for the current phase
```

`applyIntent2` never mutates its input and never throws:

- `act` with `die`: phase `place`, not done, die unused (`die_used`), kind in `kindsForDie2` (`bad_kind`), `canPlace2` `ok` (else its error). Stores the piece with `canonOrient` and `round`.
- `act` with `special`: phase `place`, not done; `special_round` if this round's `pending` already has a special; `special_limit` if `specialsUsed.length >= SPECIALS_PER_GAME`; `special_used` if the kind is in `specialsUsed`; then `canPlace2`. Appends to `specialsUsed`.
- `undo` / `reset`: phase `place`, not done; `nothing_to_undo` when `pending` is empty. Undoing a special removes it from `specialsUsed`.
- `done`: every unused die must have no legal action (`must_place`). When both are done, `endRound`: for both seats set `questsDone[id] = round` for every quest newly fulfilled; clear `pending`, `pendingCount`, `done`; if `round === ROUNDS2` the phase becomes `sealed`, else `round += 1` and `dice = rollRound2(seed, round)`.
- `ready`: phase `sealed` only; sets `ready`. When both are ready: `final = finalScores(g)`, `winner = decideWinner2(final)`, phase `over`.
- `newGame2`: `rng = mulberry32(hash32(seed, 2, 0))`; `layout = drawLayout(rng)`; `quests = drawQuests(rng)`; dice of round 1.
- `redactFor2(g, seat)`: while the phase is `place`, in the **other** seat's `Player2`: drop pieces with `round === g.round`, set `pending = []`, drop from `specialsUsed` the specials placed this round. `pendingCount`, `done`, `questsDone` stay. In `sealed` and `over` nothing is hidden.

`decodeGame2` checks: field types and ranges; 10 exits matching `SLOTS`, 5 per net, each place once with its net; no two pieces on one cell; every piece stored in canonical orientation; `specialsUsed` distinct, at most 3, and equal to the special kinds on the board (for an unredacted state); `phase over` iff `final` and `winner` are set.

---

## 5. Bots, simulation, balance

### 5.1 Evaluation (`src/ai2/eval.ts`, weights in `src/ai2/weights.ts`)

`evaluate2(g, seat, w)` estimates my final total from my board in round `r` with `L = ROUNDS2 - r` rounds left after this one. All board facts come from `src/ai2/fast.ts`, a typed-array re-implementation of `analyze2`, loose ends, lit cells and a bounded longest-line search, cross-checked against the engine in `fast.test.ts` (same pattern as v1's `ai/fast.ts`).

Terms:

- **Networks now:** sum of `NET_SCALE[n]` over my networks.
- **Network potential:** for each exit slot not in my best network: `need(slot)` = cheapest 4-neighbour walk over empty cells from the slot's cell (or from any open end of its component) to any open end of the best network (each empty cell costs 1; cells holding pieces are impassable; unreachable = infinity). Value `w.future * gain * max(0, 1 - need / (w.piecesPerRound * (L + 0.5)))`, where `gain` is the scale increase from adding that exit (or its whole component) to the best network. A net change on the way (rail end to road end) adds `w.transferCost` to `need`.
- **Lines:** `w.line * (railLen + roadLen)` plus `w.lineOpen` for each line end that is an open end with an empty cell in front (it can still grow), times `min(L, 3)`.
- **Ribbons:** `w.ribbon * RIBBON * s(my - opp)` per net, where `opp` is the opponent's longest line on the visible (redacted) board and `s(d) = clamp(0.5 + d / 4, 0, 1)`; 0 while my line is shorter than `RIBBON_MIN - L`.
- **Castle:** `w.castle * lit`, plus `w.castleReach` for each unlit castle cell that has one of my served open ends pointing into it, plus `CASTLE_FULL * w.castle` when all nine are lit.
- **Quests:** for each of the 3 quests I have not fulfilled: `w.quest * reward * questProgress^2`, `reward` 6, or 3 when the opponent already has it.
- **Loose ends:** `- w.loose[r] * LOOSE2 * looseCount` with `w.loose = [0, 0.15, 0.2, 0.3, 0.45, 0.65, 0.85, 1]` indexed by round. An open end pointing at an occupied cell's blank side or into a dead pocket (an empty cell whose every other neighbour is the edge or a blank side) counts at weight 1 in every round, because it can never be closed.
- **Specials held:** `w.specialHold * min(SPECIALS_PER_GAME - used, L)`. This is the opportunity cost that stops the bot from burning all three in round 1 or hoarding them to the end.
- **Mobility:** `w.mobility * min(openEnds, 6)` in rounds 1-5.
- **Noise:** `w.noise * u`, `u` uniform in `[-1, 1]` from `hash32(seed, round, seat, boardKey)`. See 5.2.

Start weights: `future 0.75, piecesPerRound 4, transferCost 1.5, line 1, lineOpen 0.3, ribbon 0.6, castle 1, castleReach 0.3, quest 0.6, specialHold 2.2, mobility 0.15, noise 0`.

### 5.2 Bots (`src/ai2/bot.ts`)

```ts
export type BotLevel2 = 'random' | 'greedy' | 'strong';
export function botRound2(g: Game2State, seat: Seat, level: BotLevel2, w?: Weights2, beam?: number): Intent2[];
// all intents for the current phase: actions then 'done' in 'place'; ['ready'] in 'sealed'; [] in 'over'
```

- `random`: for each die in order a uniformly random legal action (seeded from `hash32(g.seed, g.round, seat)`); a special with probability 0.3 when allowed.
- `greedy`: repeat over dice 0..3 until nothing more can be placed: apply the legal action with the best `evaluate2`. Then, if a special is allowed: place the best special action if it beats the current evaluation by more than `w.specialMin` (start 1.5).
- `strong`: beam search (`BEAM2 = 24`) over the unused dice in any order plus at most one special at any point of the sequence. At each depth expand every beam state by every legal action of every unused die and, if no special was used yet in this sequence, by the best 12 special actions (ranked by a one-step evaluation). Deduplicate by a Zobrist board key plus the multiset of remaining dice plus the special flag. Continue until no die has a legal action; the best final state wins.
- **Noise and identical play.** The layout and dice are identical for both seats, so two deterministic copies of one bot would draw the same board and tie every game. Every sim match therefore runs both bots with `noise = 0.6` (seeded, so runs are reproducible), which makes equally good moves resolve differently per seat. The solo opponent «Бот Добрик» uses the same noise so it is not a mirror of a careful player. `noise = 0` is used only in the deterministic bot tests.
- Performance requirement: 100 strong-vs-strong games in under 60 s on the build machine (test timeout 120 s).

`src/ai2/variants.ts`: weight sets for degenerate-strategy checks:

| Variant | Definition |
|---|---|
| `netOnly` | `line 0, lineOpen 0, ribbon 0, castle 0, castleReach 0, quest 0` |
| `longOnly` | `future 0`, network term x 0, `castle 0, quest 0`, `ribbon 1.2` |
| `castleOnly` | only the castle terms and loose ends |
| `tidyOnly` | `loose` all 1.5, `mobility 0`, `lineOpen 0` |
| `noQuests` | `quest 0` |
| `noSpecials` | never places a special |
| `earlySpecials` | `specialHold 0` (uses specials as soon as they help at all) |
| `railOnly` | values only rail: the free die and owl always pick rail when legal, road line and road potential x 0 |

### 5.3 Simulation harness (`src/sim2/`, `scripts/balance2.ts`, `npm run sim2`)

- `runner.ts`: `playGame2(seed, botA, botB): GameResult2` plays a full game through `applyIntent2` (including `ready`), and records for each seat: `Final2`, the stage totals in reveal order (castle, networks, road, rail, ribbons, quests, loose), specials used with the round of each, per-die skips, the kind chosen for free, owl and wand faces, quest rounds, pieces placed, empty cells. `runBatch2` and a paired runner (the same seed with the seats swapped) for variant matches.
- `metrics.ts`: aggregates into the report of 5.6 and evaluates the targets of 5.4.
- `scripts/balance2.ts --games 3000`: strong vs strong (noise 0.6) over fresh seeds; each variant match 600 games (300 seeds x both seat orders); greedy vs strong 600; random vs greedy 300. Uses the worker pool of `scripts/lib/pool.ts` through its own job module `scripts/lib2/jobs2.ts` (do not edit `scripts/lib/*`). Writes `docs/BALANCE-V2.md` and `docs/balance-v2.json`.
- `package.json` gains one script: `"sim2": "tsx scripts/balance2.ts --games 3000"` (V4 adds it; the only `package.json` change in v2).

### 5.4 Balance targets

Strong vs strong with noise 0.6 unless noted. V4 tunes until all hold, or records the miss and the reason in `docs/DEVIATIONS-V2.md`.

| # | Metric | Target |
|---|---|---|
| N1 | Win share of seat 0 (ties count half) | 48-52% (the rules are seat-symmetric; this is a harness check) |
| N2 | Mean final total | 45-75 |
| N3 | Standard deviation of final total | 7-14 |
| N4 | Games decided by fewer than 5 points | 25-50% |
| N5 | Exact ties on total (before tie-breakers) | under 8% |
| N6 | Strong beats greedy (win share) | at least 65% |
| N7 | Greedy beats random | at least 95% |
| N8 | Share of positive points by category | networks 30-45%, lines including ribbons 22-36%, castle 8-18%, quests 8-20% |
| N9 | Mean loose-end penalty | 1.5-6 |
| N10 | **Intrigue:** games where the leader after the networks stage of the reveal is not the final winner | 15-40% |
| N11 | **Intrigue:** games where the last stage (loose ends) changes who is ahead, or makes or breaks a tie | 3-15% |
| N12 | Specials used per player per game (mean) | 2.3-3.0 |
| N13 | Each special kind: share of player-games in which it is used | 20-75% for every kind |
| N14 | Mean round of the first special; share of player-games with all three used by round 3 | 2.5-5.0; under 25% |
| N15 | Standard strong beats `noSpecials` and beats `earlySpecials` | 55-80%; at least 52% |
| N16 | Standard strong beats each of `netOnly`, `longOnly`, `tidyOnly`, `railOnly` | at least 60% each |
| N17 | Standard strong beats `castleOnly` | at least 80% |
| N18 | Standard strong beats `noQuests` | 55-80% (quests matter but do not decide alone) |
| N19 | Skip rate per die face (skipped / rolled); mean dice skipped per player per game | under 6% for every face; at most 1.0 |
| N20 | **Magic is not overpowered:** mean total in games with at least 2 `wand` faces minus mean total in games with none; the same for `owl` | each within -5..+5 points |
| N21 | Choice diversity: largest share of one kind among wand picks; among owl picks; rail share of free-die picks | at most 50%; at most 60%; 35-65% |
| N22 | Each quest: share of games (where it is in play) in which at least one player fulfils it | 25-90% |
| N23 | Each quest: both fulfil in the same round, among games where both fulfilled it | under 60% |
| N24 | Exits in a player's largest network (mean); share of player-games with all 10 exits in one network; mean number of scoring networks | 5.5-8.0; under 8%; 1.2-2.2 |
| N25 | Mean longest rail; mean longest road; share of ribbons that are ties | 6-10; 6-10; under 25% |
| N26 | Mean lit windows; share of player-games with a full castle | 5-8; 10-45% |
| N27 | Mean empty cells at game end (information, no target) | reported |

No dominant degenerate strategy means N15-N18 hold together with N8.

### 5.5 What may be tuned, and how

Only V4 (and V7 in the final pass) changes numbers, only these, each change logged in `docs/DEVIATIONS-V2.md`. Because `shared` is frozen after V0, V4 keeps tuned values in `src/engine2/tuning.ts` (`TUNING2`, read by the engine and bots; initial values are the constants of 4.2) and V7 copies the final values into `constants2.ts` and section 9 text. All Ukrainian texts render numbers from the constants.

- `NET_SCALE`: must stay convex (non-decreasing increments), increments in 2..8, `NET_SCALE[10] <= 48`, and must differ from `4 * (n - 1)` at every `n` except at most one.
- `RIBBON` 2-5, `RIBBON_TIE` 0-2, `RIBBON_MIN` 3-6, `CASTLE_FULL` 0-4, `QUEST_FIRST` 4-8, `QUEST_SECOND` 2-4, `QUEST_N.*` (each by at most 2).
- The four dice weight tables (integers 1-4).
- `SPECIALS_PER_GAME`: 3 or 4.
- Bot weights, `BEAM2`, `noise` (0.3-1.0).

Not tunable without a `docs/requests/v2-*.md` note: grid, slot positions, rounds, dice count, the piece set, the legality rule, `LINE_POINT`, `CASTLE_CELL`, `LOOSE2` (they keep the rules explainable in one sentence each), the hidden-information rules of 2.9. A quest that cannot reach N22 after tuning its threshold is removed from `QUEST_IDS` (the pool keeps at least 7) and the removal is logged.

Order of tuning: (1) N19 skips, by dice weights; (2) N24 networks, by `NET_SCALE` and the T and transfer weights; (3) N2, N3, N8 category shares, by `NET_SCALE`, `RIBBON`, `CASTLE_FULL`, quest rewards; (4) N25, N26; (5) N12-N15 specials (first `specialHold`, then `SPECIALS_PER_GAME`); (6) N22, N23 quest thresholds; (7) N10, N11 intrigue (`RIBBON`, quest rewards, loose-end weight in bots only); (8) confirm N6, N7, N16-N18, N20, N21.

### 5.6 Report format (`docs/BALANCE-V2.md`, generated; never hand-edited)

```
# Balance report: Нічний рейс
Generated: <ISO date>  commit: <short sha>  games: <n>  bot: strong (BEAM2 <n>, noise <x>)
## Constants          every constant of 5.5 with its final value
## Targets            | # | Metric | Target | Result | Pass |
## Categories         | Category | Mean points | Share | p10 | p50 | p90 |
## Reveal stages      | Stage | Leader changes after it | Mean absolute lead after it |
## Specials           | Kind | Used (share of player-games) | Mean round | ; uses per game histogram
## Dice               | Die | Face | Rolled | Skipped | Skip rate | ; free, owl, wand choice tables
## Quests             | Quest | In play | Fulfilled by >=1 | By both | Same round | Mean round of first |
## Networks and lines exits-in-largest histogram, longest rail and road histograms, ribbon outcomes
## Score distribution mean, sd, p10, p50, p90, 5-point histogram (text bars), decided by <5, ties
## Variants           | Opponent | Games | Standard win share |
```

`docs/balance-v2.json` holds the same numbers as one object.

### 5.7 Solo session (`src/session/localSession2.ts`, V4)

`createLocalSession2(o: { seed: number; name: string; botLevel: 'greedy' | 'strong'; storage: StorageLike; resume?: boolean; fast?: boolean; timers?: TimerLike; slot?: string | null }): Session2 & { setFast(on: boolean): void }`. Same behaviour as v1's local session: the bot is seat 1 «Бот Добрик», sends its intents one at a time with a 500-900 ms delay (0 when `fast`), sends `ready` at once in `sealed`. The snapshot game is `redactFor2(game, 0)` and `rules: 'night'`. Saves the versioned envelope under the key base `solo2` (`chuh.solo2`). Rematch starts a new game with `hash32(seed, gameIndex)`.

---

## 6. Vehicles: routes, paths, the link moment, the reveal

### 6.1 Engine part (pure, V1)

```ts
// routes.ts
export type Endpoint = { slot: number } | { cell: number };
export interface Step2 { cell: number; enter: Dir | null; exit: Dir | null; netIn: Net | null; netOut: Net | null; station: boolean }
// enter null on the first step when it starts inside a cell; exit null on the last step when it ends inside a cell.
// A step that starts at a board exit has enter = the exit's side and edge: 'in'; one that ends at a board exit has exit = its side and edge: 'out'.
export function routeBetween2(layout: Layout2, pieces: Placed2[], from: Endpoint, to: Endpoint): (Step2 & { edge?: 'in' | 'out' })[] | null;   // shortest in cells, BFS over groups
export function lineSteps(pieces: Placed2[], cells: number[], net: Net): Step2[];        // steps along a longest line, ends inside the end cells
export function diameterRoute(layout: Layout2, pieces: Placed2[], net: Comp): (Step2 & { edge?: 'in' | 'out' })[];   // route between the two exits of the network that are farthest apart (ties: lowest slots)
export function waveOrder(layout: Layout2, pieces: Placed2[], net: Comp): { cell: number; d: number }[];          // BFS distance in cells from the network's lowest slot, for the flood highlight
// path.ts
export interface VehiclePath {
  path: TrainPath;                                  // v1 type from engine/path.ts; one continuous path
  switches: { at: number; cell: number; from: Net; to: Net }[];   // distances where the vehicle changes (always at a station stop)
  startNet: Net;
  cellAt: { at: number; cell: number }[];           // distance at which each cell of the route is entered (for per-cell counters)
}
export function buildPath2(layout: Layout2, pieces: Placed2[], steps: (Step2 & { edge?: 'in' | 'out' })[]): VehiclePath;
export { pointAt } from '../engine/path';
// links.ts
export interface Link { slots: [number, number]; via: 'rail' | 'road' | 'mixed' }   // [newly joined exit, nearest exit of the network it joined]
export interface BoardEvents { links: Link[]; castleFull: boolean }
export function diffLinks(layout: Layout2, before: Placed2[], after: Placed2[]): BoardEvents;
```

**Path geometry** (board units, cell 100, as v1: edge midpoints N `(50,0)`, E `(100,50)`, S `(50,100)`, W `(0,50)`):

- Traversal between opposite sides: one `line`, length 100. Between adjacent sides: one quarter-circle `arc` of radius 50 around the shared corner, length `25 * PI`. Exactly as the rails and roads are drawn.
- A traversal through a **station group** puts a stop at the middle of that segment (`stops`). If the net changes there, the stop is also a `switches` entry. With this piece set a same-net traversal of a station group is always a straight line (the through line of `kingsX` and `kazan`), and a net-changing traversal is a line (`stS`) or an arc (`stC`, `duo`, the stem of `kingsX` and `kazan`).
- Board exits: a route that starts or ends at an exit gets an extra `line` of 45 units outside the board, perpendicular to the edge (from the place sign to the edge midpoint), with a stop at its outer end.
- Routes that start or end inside a cell use the half segment from or to the cell centre for a line, and half of the arc for an arc.
- `via`: the rail traversal is a normal line; the UI adds the v1 bridge bob while the train is on it. No hidden segments exist in v2.
- The path is continuous (each segment starts where the previous ended; headings match at every cell border). No `getPointAtLength` in logic.

`diffLinks`: compare `analyze2` before and after. For every exit slot whose component now has more exit slots than before (or which had no component before and is now in a network): emit a link from that slot to the nearest other exit of its new network (by `routeBetween2` length; ties: lowest slot). When two networks merge, emit one link: from the lowest slot of the smaller side to its nearest exit on the other side. At most 2 links per action. `castleFull` is true when all nine windows are lit after and were not before. Removing pieces (undo) yields no events.

### 6.2 The vehicle run (`src/ui2/vehicles/`, V3)

- `sprites2.tsx`: `Bus` - our own triple-decker night bus drawn in code: a tall violet body (`--bus`), three rows of lit amber windows, a round headlamp with a soft cone, two wheels, a small destination board. Same footprint and anchor as v1's `Engine` so the same transforms work. Re-exports `Engine`, `Carriage`, `Passenger` from `ui/train/sprites`.
- `vehicleRun.ts` (pure, tested without a DOM): wraps v1's `createRun`/`advanceRun` from `ui/train/run.ts` around `VehiclePath.path`.

```ts
export interface VehicleAudio { chuff: AudioManager['chuff']; hum: AudioManager['hum']; playSfx(name: 'whistle' | 'bell' | 'horn' | 'chime', o?: { far?: boolean }): void }
export interface VehicleRun { run: Run; vp: VehiclePath; net: Net; swapMs: number }           // net = current vehicle; swapMs > 0 while a transfer plays
export function createVehicleRun(id: number, vp: VehiclePath, o: { far: boolean; mini: boolean; targetMs?: number }): VehicleRun;
export function advanceVehicleRun(v: VehicleRun, dtMs: number, audio: VehicleAudio): { started: boolean; swapped: Net | null; arrived: boolean; done: boolean; cell: number };
```

  - The current net is `startNet` flipped at every `switches.at` the run has passed. Speed comes from v1's `speedAt` (ease-in, cruise, ease-out, 40% dip at stops), so the vehicle already slows at every station.
  - At a switch the run holds for `SWAP_MS = 450`: the old sprite fades out, a puff, the passengers hop (reuse `Passenger`), the new sprite fades in. Under `fast` or `mini` the hold is 0 and the sprite just changes.
  - Audio routing: while on rail, the chuff voice follows the speed exactly as v1; while on road, the `hum` voice does. On a switch the old voice stops and the other starts. Arrival: `whistle` (rail) or `horn` (road), fired by the arrival event, never by a timer.
  - `targetMs` overrides the cruise speed so a run takes about that long (the reveal uses it).
- `VehicleLayer.tsx`: an SVG layer for `Board2`, written after the model of `ui/train/TrainLayer.tsx` (transform-only updates, particle pool, no per-frame allocation): renders a list of sprite states `{ id, net, x, y, angle, scale, fade, carriage, pax }`, pops and highlights supplied by the caller.

### 6.3 The link moment during play (`src/game2/linkDirector.ts`, `linkRuntime.ts`, V5)

The owner loved the train of v1; v2 keeps a completion moment that leaks no score.

- Trigger: when my own action is accepted, `diffLinks(before, after)` on my board. Each link plays a run from `slots[0]` to `slots[1]` along `routeBetween2`: a train on rail parts, the bus on road parts, the transfer hop at stations. Departure and arrival as v1 5.4 (passengers board and alight, whistle or horn, bell).
- Pop at arrival: «Новий рейс: {a} - {b}» with the two place names. **No points.** `castleFull`: the nine windows flash and the pop «Усі вікна Гоґвортсу світяться!».
- Queue of at most 3 waiting runs; more become pops only. Input is never blocked. If the action is undone, the run fades out in 200 ms.
- Opponent's links: their round becomes visible at round end. Their new pieces draw themselves on the mini board (350 ms each, staggered 120 ms), each new link gets a gold route highlight (900 ms) and one quiet `far` whistle or horn. No runs on the mini board.
- **Ambient vehicles** (setting `trainAfter`, default `ambient`): at most one train and one bus on my own board. The train rides my current longest rail line back and forth, the bus my longest road, at 30% of cruise speed, silent, 1.5 s pause at each end. They start once the line has at least 3 cells and are recomputed when the board changes. With `parked` they stand at the line's end. They double as a hint of what the longest line currently is.
- Reduced motion: no travel; the linked route is highlighted (gold stroke, 900 ms), the pop shows, one whistle or horn. No ambient vehicles; a parked icon at the end of each longest line.
- Round end (both done): no score presentation at all. The opponent's pieces draw in, quest chips that were fulfilled flip to a rosette (gold for the first, silver for the second) with the `fanfare`, the toast «Раунд {n} позаду. Бали - у запечатаному конверті.», then the new dice tumble. At most 2.5 s, skippable by tap. Before round 7 the toast is «Останній раунд!».

`linkDirector` is pure and time-free (fed snapshots, answers events), like v1's completion director: `{ type: 'start'; play } | { type: 'cancel'; id } | { type: 'ambient'; plan } | { type: 'roundEnd'; info } | { type: 'reset' }`.

### 6.4 The sealed phase

When the phase becomes `sealed`, the game screen shows an overlay (`sealed-overlay`): two wax-sealed envelopes with the two names, the text of 9.1, and the button `btn-ready` («Відкрити конверти»). Both boards are now fully visible behind it (round 7 included). When I have tapped, my envelope's seal glows and the line «Чекаємо, поки {name} теж буде готовий…» shows; `ready-opp` shows the opponent's state. When both are ready the hub sets `over` and both phones start the reveal at the same moment (they sit side by side; this is the shared drum roll). In solo the bot is ready at once.

### 6.5 The reveal

**Script** (`src/game2/revealScript.ts`, pure, V6):

```ts
export type RevealCat = 'castle' | 'networks' | 'road' | 'rail' | 'ribbons' | 'quests' | 'loose' | 'total';
export type RevealVisual =
  | { t: 'castle'; cells: number[]; full: boolean }
  | { t: 'network'; exits: number[]; wave: { cell: number; d: number }[]; ride: VehiclePath | null; points: number }
  | { t: 'networksRest'; count: number; points: number }                 // networks after the third, shown as one line
  | { t: 'line'; net: Net; cells: number[]; ride: VehiclePath | null }
  | { t: 'ribbons'; rail: [number, number]; road: [number, number]; railAward: [number, number]; roadAward: [number, number] }   // lengths and awards by seat
  | { t: 'quests'; rows: { id: QuestId; rounds: [number | null, number | null]; points: [number, number] }[] }
  | { t: 'loose'; ends: { cell: number; dir: Dir }[] }
  | { t: 'total' };
export interface RevealStep {
  i: number; cat: RevealCat;
  seat: Seat | null;                     // whose board is on stage; null = both (ribbons, quests, total)
  visual: RevealVisual;
  delta: [number, number];               // points this step adds, by seat
  ledger: { cat: RevealCat; value: [number | null, number | null] };   // the ledger row after this step (null = still hidden)
  running: [number, number];             // totals after this step
  ms: number;                            // nominal duration
}
export function buildRevealScript(g: Game2State, viewer: Seat, o?: { reduced?: boolean }): RevealStep[];
```

Order of steps (viewer's board first inside each category, then the opponent's):

| # | Category | Steps | What happens on stage | Nominal time |
|---|---|---|---|---|
| 1 | `castle` «Вікна Гоґвортсу» | 1 per seat | The castle watermark brightens. Lit windows light up one by one (120 ms apart, `tick` each) while a counter climbs. Full castle: sparkles and «Усі дев'ять вікон: +2». The value lands in the ledger with `stamp`. | 2.5 s each |
| 2 | `networks` «Мережі» | per seat: 1 step per network for the three largest, then `networksRest` | A glow floods the network from its lowest exit (`wave`, 12 ms per cell of distance, at least 600 ms). Each exit sign lights and dings as the wave reaches it; the counter shows «2… 3… 4 зупинки» and the scale value under it. Then one vehicle rides the `diameterRoute` (train on rail, bus on road, transfer hop) in `targetMs 2400`. A seat without networks gets one step with the line «Жодної мережі з двох зупинок». | about 4 s per network |
| 3 | `road` «Найдовша дорога» | 1 per seat | The bus rides the longest road (`lineSteps`, `targetMs 2800`). The cells under it turn amber one by one and the counter ticks once per cell (`cellAt`). Horn at the end. | 3.5 s each |
| 4 | `rail` «Найдовша колія» | 1 per seat | The train rides the longest rail with the chuff building up; cells turn silver; whistle at the end. | 3.5 s each |
| 5 | `ribbons` «Стрічки» | 1 | Both boards side by side, both lines glowing. The two rail lengths count up next to each other, a short `drum`, then a ribbon stamps onto the longer one («+3») or both («Однаково! Обом по 1») or none. The same for road. | 4 s |
| 6 | `quests` «Завдання» | 1 | The three quest chips flip one after another: gold rosette «+6» for the first, silver «+3» for the second, with the round number («раунд 4»). `fanfare` per fulfilled quest. | 3.5 s |
| 7 | `loose` «Обірвані кінці» | 1 per seat | Red buffer stops flash one by one on the board (150 ms apart, `minus` thud each), the ledger value counts down. None: «Жодного обірваного кінця. Чиста робота!». | 2.5 s each |
| 8 | `total` «Разом» | 1 | The two totals roll up, the winner's column gets the ribbon, sparkles; `win` or `lose`; then the buttons. | 3 s |

- The minus is last on purpose: the totals just before it are the "paper" result, and the sting can still turn the game (target N11).
- The ledger (`ledger`) is a two-column table (my name, opponent's name) with one row per category and a «Разом» row. A row shows «?» until its step has played. «Разом» shows the running sum of the revealed rows from the first step on, so the lead can change in front of both players.
- Nominal total: 45-60 s for a typical game (2 networks each). Invariants (unit tests): the sum of all `delta` equals `final.total` for each seat; `running` of the last step equals the totals; every category of `Final2` appears exactly once per seat; steps of a seat reference only that seat's board.

**Player** (`src/game2/revealPlayer.ts`, V6): runs the script on a clock.

```ts
export interface RevealPlayer {
  state(): { step: number; total: number; done: boolean; ledger: { cat: RevealCat; value: [number | null, number | null] }[]; running: [number, number] };
  tick(dtMs: number): void;
  tap(): void;        // finish the current step now (jump to its end state)
  skip(): void;       // jump to the end
  replay(): void;
  subscribe(fn: () => void): () => void;
}
export function createRevealPlayer(script: RevealStep[], o: { audio: VehicleAudio & { playSfx(name: SfxName): void }; fast(): boolean; reduced(): boolean }): RevealPlayer;
```

- It starts when the client sees the phase change `sealed -> over`. If the page loads into a game that is already `over` (reload, late rejoin), the Results2 screen shows the final state at once with the button `btn-replay` («Переглянути ще раз»).
- `tap` anywhere on the stage finishes the current step; `btn-reveal-skip` («Пропустити») jumps to the end. Under `fast` every step takes 0 ms.
- Reduced motion: no travel and no flood; routes and lines are highlighted at once, counters jump, each step lasts 1.2 s.
- Stage layout (portrait): the stage board (side `min(100vw - 16px, 100dvh - 300px)`) with a caption «Мапа: {name}»; under it the stage title and counter; under it the ledger. For `ribbons`, `quests` and `total` the stage shows both boards side by side at half size. Landscape: board left, ledger right.
- After the reveal the screen stays as the results screen: both final boards (tap to enlarge), the full ledger, winner line, `btn-rematch2`, `btn-home2`, `btn-replay`.

---

## 7. Client: screens, layout, look, audio

### 7.1 Screens and test ids

| Screen | Content | `data-testid`s |
|---|---|---|
| Title (v1 screen, shell edit) | ruleset switch with a one-line hint under it | `rules-pax`, `rules-night`, `rules-hint` (plus all v1 ids) |
| Lobby (v1 screen, shell edit) | ruleset switch above create; badge on open rooms | `rules-pax`, `rules-night`, `room-rules-<CODE>` (plus all v1 ids) |
| Game 2 | see 7.2 | `game2-screen`, `board2-own`, `board2-opp-mini`, `board2-opp-full`, `c2-<n>` (own cells), `exit-<slot>`, `die2-0`..`die2-3`, `kind2-<Kind2>` (picker), `specials-row`, `special-<SpecialKind>`, `specials-count`, `btn2-rotate`, `btn2-flip`, `btn2-confirm`, `btn2-undo`, `btn2-done`, `round2-label`, `done2-own`, `done2-opp`, `quest-<QuestId>`, `btn-notebook`, `notebook`, `nb-<category>` (`networks`, `rail`, `road`, `castle`, `quests`, `loose`), `net-banner`, `toast`, `sealed-overlay`, `btn-ready`, `ready-opp` |
| Results 2 (reveal, then results) | 6.5 | `results2-screen`, `reveal-stage`, `reveal-board`, `reveal-title`, `reveal-counter`, `ledger`, `ledger-<cat>-own`, `ledger-<cat>-opp` (`cat` = `castle`, `networks`, `road`, `rail`, `ribbons`, `quests`, `loose`, `total`), `btn-reveal-skip`, `btn-replay`, `winner2`, `final2-own`, `final2-opp`, `btn-rematch2`, `btn-home2` |
| How to play 2 | 6 swipeable cards from 9.4 with small SVG demos; shown automatically the first time «Нічний рейс» is started (`seenHowTo2`) | `howto2-screen`, `howto2-next`, `howto2-close` |
| Settings (v1 screen) | new row | `set-hints` |

Flow: Title -> (Solo, ruleset night) Game 2; Title -> Lobby -> create or join -> Game 2 starts when the second player sits down (the joiner's client follows the room's ruleset, whatever its own switch says). `place` x 7 -> `sealed` overlay -> `over`: Results 2 with the reveal. Rematch needs both players; in solo it restarts at once.

### 7.2 Game 2 screen layout (portrait first, 360x640 minimum, nothing scrolls horizontally)

1. **Top bar** (48 px): opponent mini board (48x48, the last revealed state; tap opens `board2-opp-full` as an overlay), names with done indicators (quill with `n/4` from `pendingCount`, wax-seal tick when done), `round2-label`, `btn-notebook`. **No score numbers anywhere.**
2. **Quest strip** (36 px): three chips with icon, 0-3 progress dots (mine only), rosettes showing who has it (gold = first, silver = second). Tap opens a sheet with title, description and the reward line.
3. **Own board**: a square, side = `min(100vw - 16px, 100dvh - 48 - 36 - 176 - safe areas)` (328 px at 360x640). SVG `viewBox="-50 -50 800 800"`: the 7x7 grid is `0..700`, the 50-unit margin holds the exit signs.
4. **Tray** (176 px), three rows:
   - four dice (52 px): rail die (silver ink on night blue), road die (amber ink), free die (half silver, half amber, the shape drawn in both), magic die (violet with gold ink). Used dice are dimmed with a tick; dice with no legal action show a small «×».
   - `specials-row`: the six specials as 44 px tiles with `specials-count` («1 з 3»). A used kind is crossed out; all are dimmed when this round's special is placed or the limit is reached.
   - `btn2-rotate`, `btn2-flip`, `btn2-undo`, and the wide primary button: `btn2-confirm` («Намалювати») while a ghost is on the board, else `btn2-done` («Готово»), disabled with a hint while a die with a legal action is unused.

Landscape and desktop (`min-aspect-ratio: 1/1`): board left, right column with the opponent board, quests and tray.

Interaction (as v1 5.2 unless stated):

- The first unused die is auto-selected. Tapping a die selects it; tapping a special tile selects that special. A picker (`kind2-*`) opens for the free die (2 kinds), `owl` (the distinct kinds of dice 0-2) and `wand` (9 kinds).
- With a kind selected, every cell where some orientation is legal gets a small gold dot.
- Tap a cell: a ghost appears with the current orientation if legal there, else the next legal orientation in `orientsOf` order; if none is legal the ghost is red with a shake and `invalid`, and a toast gives the reason (`mismatch`, `no_link`).
- Tap the ghost or `btn2-rotate`: next rotation with the same flip. `btn2-flip`: toggles flip. Both move through `orientsOf` (duplicates skipped); an illegal orientation shows red.
- `btn2-confirm` sends the `act`. The piece draws itself (350 ms, `scribble`). Drag from a die or special tile to the board works as in v1.
- `btn2-undo`: tap = `undo`, long press 600 ms = `reset` after a confirm.
- Loose ends of my own board get a tiny red buffer mark from round 5 on. Exits facing the plain map edge get a faint fog wisp instead (they are free).
- Notebook (`btn-notebook`): a sheet with the six rows of 2.9; tapping a row closes the sheet and highlights the counted cells for 3 s.
- Errors show as a `toast` with the text of 9.1.
- Input is never blocked by animations.

Pure UI logic (tested without a DOM): `src/ui2/board/ghost2.ts` (`placeGhost2`, `rotateGhost2`, `flipGhost2`, `legalCells2`).

### 7.3 Visual identity: the night map

v1 is warm parchment at dusk. v2 is the same world after midnight: a deep-blue map sheet under moonlight, with silver ink and lantern light. The page background (sky, stars, moon glow) is v1's.

Tokens (`src/styles/night.css`, added to the existing ones, v1 tokens untouched):

```
--sheet:#1f2748; --sheet-shade:#171d38; --sheet-line:#3a4472; --silver:#dfe6ff; --silver-soft:#9aa6d6;
--lantern:#f2b65a; --lantern-soft:#b98a45; --bus:#7a4fd0; --castle-glow:#ffd98a; --buffer:#e0604f; --fog:#8f9bd0;
```

- **Rail:** two thin silver rails with sleepers (v1's rail drawing, recoloured). **Road:** one wide lantern-amber band with a dashed centre line. The two nets differ by form, not only by colour (colour-blind safe); dice and exit signs repeat the form (a tiny rail or road stub).
- **Station:** a small roofed platform with a lit lamp on the group's segment middle; rail on one side, road on the other. `via`: a stone arch carrying the rails over the road. `duo`: two small corner platforms.
- **Exits:** in the margin, a signpost with the place icon (36 units) and a stub of rail or road reaching the board edge. The name appears on tap, on long-press, always on the enlarged views and in the reveal.
- **Castle zone:** a faint castle silhouette watermark across the 3x3 with nine dark windows; a window glows `--castle-glow` when its cell is lit. A thin dotted frame marks the zone.
- **Cells:** a faint dotted silver grid. The map edge between exits fades into fog.
- Pieces of earlier rounds are slightly dimmer than this round's. A piece draws itself with `stroke-dasharray`.
- All drawing code is pure functions from data to SVG paths in `src/ui2/board/` (`glyphPaths(kind, rot, flip)`), shared by the board, the mini board, dice, the specials row and the how-to demos. Reuse `ui/board/geometry.ts` (`traversal`, `MID`, `cellX`, `cellY`) and `ui/board/stationIcons.tsx`.
- Fonts, motion rules and reduced-motion behaviour as v1.

`Board2` contract (V3; V5 and V6 build on it):

```ts
export interface Board2Props {
  layout: Layout2; pieces: Placed2[]; round: number;
  variant: 'own' | 'mini' | 'full' | 'stage' | 'final';
  ghost?: { cell: number; kind: Kind2; rot: Rot; flip: boolean; legal: boolean } | null;
  dots?: ReadonlySet<number>;                      // legal-cell dots
  highlight?: { cells: number[]; tone: 'rail' | 'road' | 'gold' | 'castle' } | null;
  litWindows?: number[];                           // castle cells drawn glowing (default: computed from pieces)
  looseMarks?: { cell: number; dir: Dir }[];
  litExits?: number[];                             // slots drawn lit
  drawIn?: number[];                               // cells whose pieces animate drawing in
  onCell?(cell: number): void;
  testIdPrefix?: string;                           // 'c2-' on the own board
  children?: ReactNode;                            // overlay layers (VehicleLayer)
}
```

### 7.4 Debug API (`?debug`, `window.__chuh.v2`, `src/game2/debugApi2.ts`)

Installed next to v1's `window.__chuh` (which is not changed).

```ts
interface Debug2 {
  state(): Session2Snapshot;
  startSolo(o?: { seed?: number; bot?: 'greedy' | 'strong' }): void;
  fast(on: boolean): void;                         // no bot delays; runs, round ends and the reveal finish at once
  legal(die: 0 | 1 | 2 | 3): Action2[];
  legalSpecials(): Action2[];
  send(intent: Intent2): void;
  playRound(): Promise<void>;                      // the strong bot plays my current phase (also sends 'ready' in 'sealed')
  playToEnd(): Promise<void>;                      // solo only; stops in 'over'
  score(): BoardScore;                             // my own board now (what the notebook shows)
  links(): { slots: [number, number]; played: 'run' | 'highlight' | 'pop' }[];
  vehicles(): { board: 'own' | 'stage'; net: 'rail' | 'road'; mode: 'run' | 'ambient' | 'parked'; x: number; y: number }[];
  reveal(): { step: number; total: number; done: boolean; cat: string | null; running: [number, number] };
  revealSkip(): void;
  audioLog(): { name: string; t: number; far: boolean }[];
  net: { cut(ms: number): void };
}
```

URL flags: `?debug`, `?seed=<int>`, `?slot=`, `?room=<CODE>`, plus `?rules=night|pax` (overrides `settings.ruleset` for this page load; used by the e2e specs).

### 7.5 State and persistence

Settings additions (3.4): `ruleset`, `hints`, `seenHowTo2`. Storage keys: `chuh.solo2` (solo save of v2). `chuh.seat` is shared: the seat token of a room is the same whatever the ruleset; the client learns the ruleset from the first `state` frame.

### 7.6 Audio (additive, V3)

`SfxName` gains `horn`, `drum`, `stamp`, `minus`, `seal`; the manager gains `hum`, a second speed-driven voice with the same interface as `chuff`. Nothing existing changes; the v1 audio tests keep passing because they iterate `SFX_NAMES`.

| Sound | Recipe |
|---|---|
| `hum` (voice) | Bus engine: sawtooth at `55 + 45 * speedFrac` Hz through a low-pass at 420 Hz with a slow 6 Hz tremolo, plus soft tyre noise (band-pass 900 Hz, gain rising with speed). Silent below `speedFrac 0.03`. Gain 0.35 near, 0.1 far. At most 2 voices; a third steals the oldest. |
| `horn` | Two-tone bus horn: square-ish tones at 311 and 392 Hz through a band-pass, 160 ms, gap 70 ms, 260 ms. |
| `drum` | Short snare roll: 8 band-passed noise taps accelerating over 500 ms, then a low thump. |
| `stamp` | Wax stamp: a low sine thud (90 Hz, 120 ms) with a short noise slap. |
| `minus` | Buffer-stop bump: descending triangle 220 to 130 Hz, 140 ms. |
| `seal` | Envelope seal cracking: two noise ticks 50 ms apart and a soft upward chime. |

Music: `journey` during play; the reveal and results use `lobby` (as v1's results). Music ducks by 6 dB while a near chuff or hum voice runs.

---

## 8. Workstreams

Eight workstreams, V0 to V7, each for one Sonnet agent in its own git worktree (branch `express-v2/<ws>`), merged by the coordinator.

**Order:** V0 alone. Then V1, V2, V3 in parallel. Then V4, V5, V6 in parallel. Then V7.

| WS | Title | Needs | E2E_PORT | Hub dev port | Vite dev port |
|---|---|---|---|---|---|
| V0 | Foundation: shared types, pieces, strings, shell types | - | - | - | - |
| V1 | Engine 2 | V0 | - | - | - |
| V2 | Hub and client shell: ruleset registry, lobby switch, routing | V0 | 4610 | 4611 | 4612 |
| V3 | Drawing kit: board, glyphs, dice, specials row, bus, vehicle run, audio | V0 | - | - | 4622 |
| V4 | Bots, sim, balance, solo session | V1 | - | - | - |
| V5 | Game 2 screen, link moment, notebook, how-to | V1, V2, V3 | 4630 | 4631 | 4632 |
| V6 | Sealed phase, reveal, results | V1, V2, V3 | 4640 | 4641 | 4642 |
| V7 | Integration, e2e, final balance, README | all | 4650 | 4651 | 4652 |

Ports: run Playwright as `E2E_PORT=<port> npx playwright test --trace off`; the hub for manual work as `npm run hub -- --port <hub port>`; Vite as `npx vite --port <vite port>` (the dev proxy targets 5191; for manual two-player checks in a worktree use `?hub=ws://localhost:<hub port>/ws`). Never use 5191, 5193 or 4191-4193 in a worktree: the owner or the v1 fix pass may be using them.

### 8.0 Rules for every workstream

- Touch only files your workstream owns (3.4, 3.5). Never edit `src/shared/**` after V0. Never edit a v1 file that is not in the table of 3.4 for your workstream. Never edit an existing test file or e2e spec (3.1).
- If a shared type, another workstream's API or a v1 file must change, write `docs/requests/v2-<ws>-<topic>.md`, work around it inside your own folder, and V7 reconciles. Every deliberate departure from this plan goes into `docs/DEVIATIONS-V2.md` (what, why).
- Keep the signatures of sections 3, 4, 6 and 7 exactly. Extra exports inside your folder are fine.
- Commands from `express/`: `npm ci` only if `node_modules` is missing; `npm run typecheck`, `npm test`, `npm run build`. Never run `playwright install`. While iterating run only your tests (`npx vitest run src/<folder>`). Done means: typecheck passes, your tests pass, the whole unit suite is green, and (where the table gives an `E2E_PORT`) the existing e2e specs are green on your port.
- TypeScript strict, no `any` in public signatures, no default exports, no new dependencies.
- UI text only from `src/content2/uk2.ts` (v1 strings from `content/uk.ts` may be reused by reference). If a string is missing, add it to your own file in the same tone and list it in `docs/requests/` for V7 to move.
- No emoji in code or UI. `npm test` (all unit tests, v1 and v2) must stay under 180 s.
- Commit only your paths; do not reformat files you do not own; do not push unless told.

### 8.1 V0 - Foundation (first and alone)

Owns: `src/shared/types2.ts`, `constants2.ts`, `ruleset.ts`; the additive edits of `src/shared/wire.ts`, `session.ts`, `imports.test.ts`; `src/state/settings.ts`, `src/state/store.ts` (3.4); `src/engine2/pieces.ts` + test, `src/engine2/index.ts` with stubs that throw `new Error('not implemented')` for everything else in 4.3 and 6.1; `src/content2/uk2.ts` (every string of section 9 as a typed object `UK2`), `places2.ts` (`PLACES2: Record<PlaceId2, { name: string; net: Net; icon: IconId | 'depot' }>`), `fixtures.ts` (`FIXTURE_LAYOUT`, and `FIXTURE_BOARD`: a hand-made legal board of about 16 pieces on that layout containing both nets, two transfers, a `via`, one special, one loose end and a 2-exit plus a 3-exit network, for V3, V5 and V6 to render before the engine exists); stubs `src/ai2/index.ts`, `src/session/localSession2.ts`, `src/game2/host2.ts`, `src/game2/debugApi2.ts` (`installDebugApi2`, empty), `src/ui2/Gallery2.tsx` (signatures only).

Tests: `pieces.test.ts`: `exitsOf2` for all 15 kinds against a hand-written table at rot 0; rotation and flip laws (`rot` four times is identity; flip twice is identity); `orientsOf` sizes exactly as 2.2; `canonOrient` idempotent and exit-preserving for all 15 x 8 inputs. `imports.test.ts` has the rules of 3.5. Settings: new fields default and sanitise; an old saved settings object without them loads with the defaults.

Acceptance: `npm run typecheck`, `npm test`, `npm run build` green; **no existing test file edited**; `git diff --stat` shows only the files listed above.

### 8.2 V1 - Engine 2

Owns `src/engine2/**` except `pieces.ts`. Implements sections 2, 4.3 and 6.1. Every tunable number of 5.5 is read through `src/engine2/tuning.ts` (`TUNING2`, created here with the values of 4.2; V4 owns it afterwards), never straight from `constants2.ts`; tests that state the rules with the plan's numbers call a `usePlanDefaults2()` helper in `testkit.ts`, as v1's engine tests do.

Required tests (each bullet at least one `describe`):

- **Layout:** 500 seeds give layouts satisfying every rule of 2.1 (one assertion per rule); determinism; `exitAt`, `slotOfPlace`; `FIXTURE_LAYOUT` satisfies the rules.
- **Legality:** `occupied`; `mismatch` against a neighbour's facing exit of the other net and against a board exit of the other net; `no_link` for a piece touching nothing, touching only blank sides, touching only the plain edge; `ok` from a board exit, from a neighbour exit, from a piece of the same round; a blank side facing a board exit is legal; the order of the checks.
- **Every die and face:** `kindsForDie2` for all faces; the free die offers both nets; `owl` with duplicate faces; `wand` offers 9 kinds and never a special; `die_used`, `bad_kind`.
- **Specials:** one per round (`special_round`), three per game (`special_limit`), each kind once (`special_used`), undo restores the allowance, a special is never required by `done`.
- **Undo/reset/done:** stack order across dice and special; `must_place`; skip with no penalty; `already_done`; `wrong_phase` in `sealed` and `over`.
- **Graph:** hand-built boards for: rail-only network of 2 exits; a rail exit and a road exit joined by `stS`; **not** joined by `via`; not joined by the two groups of `weave`, `twinRail`, `duo`; `kingsX` joining three ways; components without exits are not networks; `exitComp`; the `only` option; `cycles` 0, 1, 2.
- **Longest line:** straight, with a branch (takes the longer arm), through `railT`, a loop (visits each cell once), through `via` and `twinRail` (cell counted once), station pieces as line ends, the tie-break, an empty board (`[]`), a full random 49-cell board within the expansion cap and under 50 ms.
- **Scoring:** `NET_SCALE` for every `n` on constructed boards; ribbons: longer wins, tie, below `RIBBON_MIN`, zero lengths; castle: unserved pieces do not light, `CASTLE_FULL`; loose ends: empty neighbour, blank side, plain edge is free, board exit is not loose; quest points: first 6, later 3, same round 6 and 6; total; each tie-breaker; shared win.
- **Every quest:** for each of the 10 a board that just fulfils it and one that just fails; `progress` is 1 exactly when fulfilled and never above 0.95 otherwise; `drawQuests` never returns two of one group and is deterministic.
- **Phases:** round 7 done by both leads to `sealed` with `final === null`; `ready` by one does nothing else; by both gives `over` with `final` and `winner`; `ready` outside `sealed` is `wrong_phase`.
- **Redaction:** the opponent's current-round pieces, `pending` and this round's specials are hidden in `place`; `pendingCount`, `done`, `questsDone` stay; own data untouched; nothing hidden in `sealed` and `over`; redaction never mutates.
- **Serialisation:** round trip for states in every phase, redacted and not; malformed inputs (truncated, wrong types, 11 exits, a place on the wrong net, two pieces on a cell, a non-canonical orientation, four specials) return null.
- **Determinism and fuzz:** the same seed and intents give byte-identical states; 300 `randomRound2` games reach `over` with no throw and with frozen inputs never mutated; 5000 garbage intents never throw.
- **Routes and paths:** for every kind, every orientation and every ordered pair of exits within one group: `buildPath2` over a 3-cell route through that piece is continuous (gap < 0.001), headings are perpendicular at every cell border, the length is 100 or `25 * PI`; station groups put a stop at the segment middle; a net change puts a `switches` entry exactly there and nowhere else; exit lead-ins are 45 units with a stop; `pointAt` sampled every 2 units never jumps more than 2.01; `routeBetween2` is shortest, never crosses between two groups of one piece, returns null when not connected; `lineSteps` follows `longestLine`; `diameterRoute` picks the farthest exit pair; `waveOrder` distances are BFS distances.
- **Links:** an exit joining a network; two networks merging (one link); a first network of two exits (one link); nothing on an ordinary placement; `castleFull`; undo yields nothing.

Acceptance: all green; `npx vitest run src/engine2` under 40 s; imports only `shared` and `engine/path`.

### 8.3 V2 - Hub and client shell

Owns `server/rulesets.ts` and its tests, `server/rooms2.test.ts`, and the V2 rows of 3.4. Creates `src/game2/host2.ts` as a working minimal host (`handleSnapshot2` stores the snapshot with `setSession2` and navigates to `game2` / `results2`; `startSolo2` creates `createLocalSession2`; `send2`, `leave`), and a placeholder `Game2Screen`/`Results2Screen` in `src/ui2/screens/` that render the round, the phase and a JSON dump inside the right test ids (`game2-screen`, `results2-screen`). V5 and V6 replace the placeholders.

Until V1 and V4 land, test against the V0 stubs by injecting a fake night ruleset into `Rooms` (`RoomsOptions.rulesets?: Partial<typeof RULESETS>`, new optional option).

Tests:

- `rulesets.test.ts`: the `pax` adapter gives exactly the states the direct engine calls give for a scripted game; `parseIntent` of `night` accepts every valid `Intent2` shape and rejects wrong types, ranges, unknown kinds and extra-long input.
- `rooms2.test.ts`: `create` with `rules: 'night'` makes a night room; `create` without `rules` makes a pax room whose frames contain no `rules` key (assert on the raw JSON text); the open-room list carries `rules` only for night rooms; `intent2` in a pax room and `intent` in a night room are rejected with `bad_intent` and change nothing; a full scripted night game through two fake clients reaches `over` (fake or real ruleset); each client receives a state redacted for its seat; rematch in a night room starts a new game with a different seed; save and restore of a night room; a saved pax room file from before this change (fixture text without `rules`) restores as pax; fuzz: 20000 random frames including random `intent2` bodies never throw.
- Online session (new test file `src/session/onlineSession2.test.ts`): a night `state` frame yields a snapshot with `rules: 'night'` and a `Game2State`; a pax frame yields a snapshot without `rules`; `send2` sends `intent2`; a malformed night game is ignored like a malformed pax game.
- All existing server, session and e2e tests pass unchanged.

Acceptance: tests green; existing e2e green on port 4610; manual check with two browser tabs: the Title switch persists, creating a «Нічний рейс» room shows the badge in the other tab's list, joining it lands both on the placeholder Game 2 screen, a «Пасажири» room still plays v1 end to end.

### 8.4 V3 - Drawing kit

Owns `src/ui2/Gallery2.tsx`, `src/ui2/board/**`, `src/ui2/vehicles/**`, `src/ui2/components/Dice2.tsx`, `SpecialsRow.tsx`, `src/styles/night.css`, and the additive audio entries of 7.6 in `src/audio/` (new file `hum.ts` after the model of `chuff.ts`; new recipes appended to the SFX table; `AudioManager` gains `hum`; `fakeAudio.ts` gains what the new voice needs). Works from `pieces.ts`, `FIXTURE_LAYOUT` and `FIXTURE_BOARD`; for paths it uses a small local fixture of `VehiclePath` objects until V1 lands.

Deliverables: `Board2` (7.3 contract), `glyphPaths`, `Glyph2`/`PieceIcon2`, exit signs, castle watermark with windows, `ghost2.ts`, `Dice2` (four dice with the looks of 7.2, tumble animation, used and dead states), `SpecialsRow`, `Bus` sprite, `vehicleRun.ts`, `VehicleLayer`. A dev gallery page behind `?gallery2` (`src/ui2/Gallery2.tsx`; V2 mounts it in `App.tsx`, until then open it through a temporary local edit that is not committed) showing every kind in every orientation, the fixture board in every variant, the dice, the specials row and a looping demo run with a transfer.

Tests (no DOM): `glyphPaths` returns rail and road strokes whose end points are exactly the edge midpoints of `exitsOf2` for all kinds and orientations; `ghost2`: first-legal-orientation rule, rotate keeps flip, flip toggles, duplicates skipped, legal dots equal the cells where `canPlace2` is `ok` for some orientation; `vehicleRun`: the net flips exactly at each switch distance, the hold lasts `SWAP_MS` (0 under mini), chuff `setSpeed` is called only on rail and `hum.setSpeed` only on road, exactly one arrival sound of the right kind fires on the arrival event, `targetMs` is met within 15%; audio: every new `SfxName` schedules at least one node, `hum` at speed 0 is silent, `stop` silences within 150 ms, a third voice steals the oldest, `far` routing.

Acceptance: tests green; the v1 audio tests green and unedited; screenshots of the gallery at 360x640 and 1280x800 saved to `docs/screens/v2-gallery-*.png`; rail and road are distinguishable in a greyscale screenshot.

### 8.5 V4 - Bots, sim, balance, solo session

Owns `src/ai2/**`, `src/sim2/**`, `src/session/localSession2.ts` + test, `scripts/balance2.ts`, `scripts/lib2/**`, `src/engine2/tuning.ts` (new; V1 reads constants through it from the start: V1 creates the file with the values of 4.2, V4 owns it afterwards), `docs/BALANCE-V2.md`, `docs/balance-v2.json`, the `sim2` script line in `package.json`.

Steps: (1) `fast.ts` with the cross-check test; (2) `evaluate2`, greedy, strong; (3) runner and metrics; (4) first `npm run sim2`, tune by 5.5; (5) final run, commit the report; (6) `localSession2.ts`.

Tests:

- `fast.test.ts`: on 300 random positions the fast analysis equals the engine's (network exit sets, lit cells, loose ends, cycles, all 10 quest progress values, the exact set of legal actions per die and of legal specials) and the bounded longest line equals `longestLine` whenever the engine's search used fewer than 4000 expansions.
- Bots: every intent list from `botRound2` is accepted by `applyIntent2` over 100 games per level; the strong bot never leaves a die unused that has a legal action; never breaks a special limit; sends `ready` in `sealed`; performance bound of 5.2; strong beats greedy at least 60% over 200 games; greedy beats random at least 90% over 200; with `noise 0` two strong bots draw identical boards (documents why noise exists), with `noise 0.6` their boards differ in at least 90% of 100 games.
- `sim2.test.ts` (smoke, 100 games): the report object has every field of 5.6; stage totals add up to the final total; totals are within -20..150.
- Local session: a full solo game with `fast` reaches `over` (through `sealed`); the bot's intents arrive one by one; the snapshot never contains the bot's current-round pieces; save and resume mid-round restores the same state.

Acceptance: tests green; `docs/BALANCE-V2.md` exists in the format of 5.6 with every target passing or explained in `docs/DEVIATIONS-V2.md`.

### 8.6 V5 - Game 2 screen and the link moment

Owns `src/ui2/screens/Game2Screen.tsx`, `HowTo2Screen.tsx`, `src/ui2/components/QuestStrip.tsx`, `Notebook.tsx`, `src/game2/host2.ts` (after V2), `linkDirector.ts`, `linkRuntime.ts`, `debugApi2.ts` (all of 7.4 except `reveal` and `revealSkip`, which V6 adds through an exported registration hook `registerRevealDebug`), `devSession.ts` (a local session with `randomRound2` as the opponent, used until V4's session lands; V7 deletes it), `src/styles/game2.css`.

Implements 6.3, 7.2, the notebook of 2.9 and the how-to cards of 9.4 (each with a small SVG demo built from `Board2`).

Logic tested without a DOM:

- `linkDirector`: one run per link at the moment the action appears; at most 3 waiting; cancel on undo; ambient plan: at most one train and one bus, none below 3 cells, recomputed on change; reduced motion gives `highlight` plays; opponent links appear only at round end and never as runs; round end emits draw-ins, quest flips and no score data.
- A guard test over the round-end and link event types: no field named `points`, `score` or `total` exists in any event the director emits during `place` (the "no leaks" rule).
- Notebook model (`notebookRows(g, seat, hints)`): values equal `scoreBoard` plus `questPoints` for my seat; no row and no field holds a sum; ribbons are `null`; with `hints` off every value is `null`.

Acceptance (checked by V7's e2e and a manual pass with screenshots at 360x640, 412x915, 1280x800 in `docs/screens/`):

- G1. No horizontal scroll and no clipped control at 360x640; the board side is at least 320 px there.
- G2. Dice, free-die picker, owl, wand, specials, rotate, flip, confirm, undo, reset, done all work by tap and by drag.
- G3. **No number that is a score total appears anywhere before the reveal** (only the notebook's per-category values for my own board).
- G4. The opponent's mini board never shows a piece of the current round; at round end their pieces draw in.
- G5. Link moment: joining two exits makes a vehicle ride between them at once, following the drawn rails and roads, changing from train to bus at the transfer, with chuff or hum following the speed, a whistle or horn on arrival and a pop without points.
- G6. Ambient: at most one train and one bus; `parked` setting; reduced motion gives highlights.
- G7. All text Ukrainian from `uk2.ts`; rail and road always differ by form.
- G8. The how-to of «Нічний рейс» appears the first time the ruleset is started, and from the Title when the switch is on «Нічний рейс».

### 8.7 V6 - Sealed phase, reveal, results

Owns `src/game2/revealScript.ts`, `revealPlayer.ts` + tests, `src/ui2/reveal/**`, `src/ui2/screens/Results2Screen.tsx`, `src/styles/reveal.css`. Implements 6.4 and 6.5. `SealedOverlay` is exported for V5's Game 2 screen to mount (V5 leaves a slot: `<SealedSlot />` imported from `ui2/reveal`; until V6 lands V5 uses a stub from its own folder).

Tests (no DOM):

- `buildRevealScript` on 200 finished bot or random games and on hand-made edge cases (no networks, five networks, no loose ends, empty rail, ribbon tie, no quest fulfilled, a negative total): the invariants of 6.5; the step order is exactly the table's; the viewer's board comes first inside each category; `ledger` values are `null` until their step; `ride` is null exactly when the line is shorter than 2 cells or the network has no route; every `VehiclePath` is continuous.
- `revealPlayer` with a fake clock and fake audio: steps advance after `ms`; `tap` jumps to the end state of the current step with the same ledger as waiting would give; `skip` reaches `done` with the full ledger; `replay` restarts; under `fast` everything completes in one tick; under `reduced` no run is created; `drum` precedes every ribbon stamp, `minus` fires once per loose end, `win` or `lose` exactly once at the end; the nominal total for a typical game is 40-65 s.

Acceptance:

- R1. After round 7 both phones show the sealed overlay; the reveal starts on both within 300 ms of the second tap.
- R2. Every category is shown with the counted things visibly lit on the board and the counter matching the ledger value.
- R3. The bus rides the longest road and the train the longest rail cell by cell; network rides change vehicle at transfers.
- R4. The ledger shows «?» for unrevealed rows; the running total changes only as rows are revealed.
- R5. Tap speeds up, «Пропустити» ends, «Переглянути ще раз» replays. A reload on a finished game shows the results directly.
- R6. Reduced motion: no travel, 1.2 s per step.
- R7. Layout fits 360x640 with the ledger fully visible under the stage board.

### 8.8 V7 - Integration, e2e, final balance, delivery

Owns `e2e/helpers2.ts`, `e2e/v2-*.spec.ts`, `README.md`, `docs/DEVIATIONS-V2.md`, and may edit any v2 file (and the shell files of 3.4) to reconcile `docs/requests/v2-*`.

1. Reconcile requests; delete `src/game2/devSession.ts` and V2's placeholders; move tuned constants from `engine2/tuning.ts` into `constants2.ts` and make section 9 texts render from them; typecheck, unit tests and build green together.
2. e2e specs (two browser contexts for hub specs, as `e2e/hub-game.spec.ts`; `?debug&rules=night`):
   - `v2-solo.spec.ts`: Title with the switch on «Нічний рейс» (also once by tapping `rules-night` on a fresh profile, then reload: the choice persisted); start solo with `?seed=11`; play round 1 by real taps on `die2-*`, `kind2-*`, `c2-*`, `btn2-flip`, `btn2-confirm`, one `special-*`, `btn2-done` (cells chosen from `__chuh.v2.legal`); assert no element of the game screen outside `notebook` contains the text of my `score()` values as a total (G3: assert there is no test id `score-own`, `score-opp` or `ledger-total-own` in `game2-screen`); `playToEnd()` under `fast`; `sealed-overlay` was shown (assert through `state()` history or by stopping `playToEnd` at `sealed` once); results show `winner2` and `ledger-total-own` equal to `state().game.final`.
   - `v2-hidden.spec.ts` (hub): A places two pieces; B's `board2-opp-mini` contains no piece element of this round and `done2-opp` shows 2/4; after both press Done, B's mini board shows A's pieces.
   - `v2-link.spec.ts`: with a fixed seed, bot-play (not `fast`) until `links()` has an entry; a `run` was played; `vehicles()` shows a vehicle whose position changes between two samples; for a `mixed` link both `rail` and `road` appear over time; `audioLog()` has a chuff or hum start, an arrival `whistle` or `horn` after it, and the voice stop; `parked` and reduced-motion variants as v1's completion spec.
   - `v2-hub-game.spec.ts`: A creates a «Нічний рейс» room, B (whose own switch is on «Пасажири») joins from the list and lands in Game 2; `room-rules-<CODE>` showed the badge; both `playRound()` for 7 rounds; both see `sealed-overlay`; A taps `btn-ready`, B sees `ready-opp` set and is still sealed; B taps; both reveals run (`reveal().done` becomes true without skipping, test timeout 120 s, not `fast`); both ledgers show the same numbers mirrored; rematch by both starts a new game with a different layout.
   - `v2-reveal.spec.ts` (solo, fixed seed, `fast` off after `sealed`): the ledger rows start as «?»; `reveal-title` passes through the eight categories in order; `ledger-total-own` changes at least 5 times; a tap on `reveal-stage` advances `reveal().step`; `btn-reveal-skip` ends it; `btn-replay` restarts; reload shows results without a reveal.
   - `v2-reconnect.spec.ts`: mid-game `net.cut(4000)` on A, banner on and off, state intact; reload B: it rejoins the night room and lands on Game 2; reload during `sealed` returns to the overlay.
   - `v2-mixed-lobby.spec.ts`: one hub, a pax room and a night room open at once; a third context sees both with the right badges; joining each lands on the right screen; the pax game plays one round with the v1 helpers.
   - `v2-layout.spec.ts` `@portrait` and `@small`: Game 2, notebook, sealed overlay, reveal, results, how-to 2: `scrollWidth <= clientWidth`, the board and all tray controls inside the viewport.
   - All existing specs still pass unchanged.
3. Final balance: `npm run sim2`; tune by 5.5 if a target fails; commit the report.
4. Play-length check: one scripted hub game with realistic bot delays; report minutes per round and the reveal length; must fit 15-20 minutes with a reveal of 40-65 s.
5. README: add «Два режими» (how to pick), «Нічний рейс: правила коротко» (from 9.4), the `sim2` command, the `?rules=` flag, `window.__chuh.v2`, and the docs list. Keep the existing sections.
6. Verify with `npm run lan -- --port 4651 --no-qr` and a Playwright load of `http://127.0.0.1:4651/`.

Acceptance: typecheck, `npm test`, `npm run build`, `E2E_PORT=4650 npx playwright test --trace off` all green; README updated; `docs/BALANCE-V2.md` final; `docs/DEVIATIONS-V2.md` lists every departure.

---

## 9. Ukrainian text (`src/content2/uk2.ts`)

Numbers in braces and every number that equals a constant are rendered from the constants. v1 strings reused by reference (not copied): `confirm`, `done`, `doneHint`, `rotate`, `mirror`, `undo`, `resetAsk`, `drawing`, `isDone`, `waitingOpp`, `skipNote`, `netLost`, `oppLost`, `rematchWait`, `home`, `botName`, `defaultName`, `roundLabel`, `err.must_place`, `err.die_used`, `err.generic`, and the lobby strings.

### 9.1 Interface strings

| Key | Text |
|---|---|
| rulesLabel | У що граємо? |
| rulesPax | Пасажири |
| rulesPaxHint | У кожного своя мапа. Пасажири дають бали щораунду. |
| rulesNight | Нічний рейс |
| rulesNightHint | Колії й дороги на спільній мапі. Бали відкриваються лише наприкінці. |
| nightTagline | Потяг до Гоґсміда, автобус до Барлогу, а хто кого обігнав - покаже останній конверт. |
| dieRail | Колійний кубик |
| dieRoad | Дорожній кубик |
| dieFree | Мандрівний кубик |
| dieMagic | Чарівний кубик |
| netRail | колія |
| netRoad | дорога |
| trainName | Гоґвортс-експрес |
| busName | Лицарський автобус |
| pickNet | Колія чи дорога? |
| pickOwl | Що повторити? |
| pickWand | Що намалювати? |
| flip | Віддзеркалити |
| specialsTitle | Особливі шматки |
| specialsCount | {n} з {max} |
| specialsHint | Один на раунд, {max} на гру. Кожен малюнок - лише раз. |
| specialUsedMark | уже намальовано |
| dieDead | нікуди поставити |
| oppHidden | Хід суперника побачиш після раунду |
| oppFullTitle | Мапа: {name} (після раунду {n}) |
| roundEndToast | Раунд {n} позаду. Бали - у запечатаному конверті. |
| lastRoundToast | Останній раунд! |
| popLink | Новий рейс: {a} - {b} |
| popCastleFull | Усі вікна Гоґвортсу світяться! |
| questSheetReward | Перший отримує {a}, другий - {b}. Упоралися в одному раунді - обоє по {a}. Бали додадуться наприкінці. |
| questMine | ти: раунд {n} |
| questOpp | {name}: раунд {n} |
| questNobody | ще ніхто |
| notebookBtn | Записник |
| notebookTitle | Мій записник |
| notebookSub | Тут лише твоя мапа. Що в суперника - покаже фінал. |
| nbNetworks | Мережі |
| nbNetworkRow | {n} зупинок: {p} |
| nbNoNetworks | поки жодної мережі з двох зупинок |
| nbRail | Найдовша колія |
| nbRoad | Найдовша дорога |
| nbCells | {n} клітинок |
| nbCastle | Вікна Гоґвортсу |
| nbCastleRow | світиться {n} з 9 |
| nbQuests | Завдання |
| nbLoose | Обірвані кінці |
| nbRibbon | Стрічки: ? |
| nbNoTotal | Разом? А це вже інтрига. |
| nbHintsOff | Підказки вимкнено. Рахуй сам, як у справжньому записнику. |
| nbScaleTitle | Скільки дає мережа |
| nbScaleHead | Зупинок / Балів |
| nbTapHint | Торкнись рядка, щоб побачити це на мапі |
| sealedTitle | Сім раундів позаду |
| sealedText | Мапи домальовано, конверти запечатано. Відкриваємо разом? |
| btnReady | Відкрити конверти |
| readyMine | Твій конверт готовий |
| readyWait | Чекаємо, поки {name} теж буде готовий… |
| readyOpp | {name} уже чекає на тебе |
| revCastle | Вікна Гоґвортсу |
| revNetworks | Мережі |
| revRoad | Найдовша дорога |
| revRail | Найдовша колія |
| revRibbons | Стрічки |
| revQuests | Завдання |
| revLoose | Обірвані кінці |
| revTotal | Разом |
| revBoardOf | Мапа: {name} |
| revWindows | {n} з 9 вікон |
| revCastleFull | Усі дев'ять вікон: +{p} |
| revStops | {n} зупинок - {p} |
| revNetworksRest | Ще мереж: {n} - разом {p} |
| revNoNetworks | Жодної мережі з двох зупинок |
| revCells | {n} клітинок |
| revNoLine | Тут порожньо |
| revRibbonRail | Стрічка за найдовшу колію |
| revRibbonRoad | Стрічка за найдовшу дорогу |
| revRibbonWin | {name}: +{p} |
| revRibbonTie | Однаково! Обом по {p} |
| revRibbonNone | Закоротко. Стрічка лишається в скриньці |
| revQuestFirst | перший, раунд {n}: +{p} |
| revQuestSecond | другий, раунд {n}: +{p} |
| revQuestNone | не виконано |
| revLooseNone | Жодного обірваного кінця. Чиста робота! |
| revLooseCount | {n} обірваних: -{p} |
| revHidden | ? |
| revSkip | Пропустити |
| revTapHint | Торкнись, щоб пришвидшити |
| revReplay | Переглянути ще раз |
| results2Win | Перемога! Гріша Поттер знімає кашкета |
| results2Lose | Цього разу попереду {name}. Реванш? |
| results2Tie | Нічия - обидва молодці |
| results2Margin | Різниця: {n} |
| results2TieBreak | За балами рівно. Вирішили обірвані кінці та найбільша мережа |
| rematch2 | Реванш (нова мапа) |
| roomBadgePax | Пасажири |
| roomBadgeNight | Нічний рейс |
| castleName | Гоґвортс |
| err2.occupied | Тут уже щось намальовано |
| err2.mismatch | Колію з дорогою з'єднує тільки пересадка |
| err2.no_link | Шматок має продовжувати твою колію чи дорогу або починатися від зупинки на краю мапи |
| err2.special_round | У цьому раунді особливий шматок уже був |
| err2.special_limit | Усі особливі шматки на цю гру використано |
| err2.special_used | Цей малюнок уже використано |
| err2.bad_kind | Цей кубик такого не малює |
| set.hints | Підказки в записнику (Так · Ні) |
| set.ruleset | Режим (Пасажири · Нічний рейс) |

### 9.2 Pieces, faces, places

Piece names: as in the table of 2.2. Places: as in the table of 2.1.

Face and piece hints (picker, long-press on a die or a special):

| Key | Text |
|---|---|
| hint.free | Форма задана. А колія це буде чи дорога - вирішуєш ти. |
| hint.stS | Пересадка: з одного боку під'їжджає потяг, з іншого - автобус. |
| hint.stC | Пересадка на розі: колія й дорога сходяться під кутом. Можна віддзеркалити. |
| hint.via | Віадук: колія йде мостом над дорогою. Вони не з'єднані. |
| hint.owl | Сова повторює будь-який з трьох інших кубиків цього раунду. |
| hint.wand | Паличка малює будь-який звичайний шматок: колію, дорогу, пересадку чи віадук. |
| hint.kingsX | Колія йде наскрізь, збоку під'їжджає дорога. Усе з'єднано пересадкою. |
| hint.kazan | Дорога йде наскрізь, збоку під'їжджає колія. Усе з'єднано пересадкою. |
| hint.weave | Поворот колії й поворот дороги в одній клітинці. Вони не з'єднані. |
| hint.twinRail | Два окремі повороти колії в одній клітинці. |
| hint.twinRoad | Два окремі повороти дороги в одній клітинці. |
| hint.duo | Дві окремі пересадки на двох кутах клітинки. |

### 9.3 Quest descriptions

| Quest | Description |
|---|---|
| express | З'єднай Платформу 9¾ з Гоґсмідом самими коліями, без жодної пересадки. |
| nightBus | З'єднай Дірявий Казан із Тисовою вулицею самими дорогами. |
| crossTown | Візлі їдуть на квідич: з'єднай Барліг із Квідичним полем в одну мережу. Без пересадки не обійтися. |
| fiveStops | Одна мережа, що з'єднує п'ять зупинок. |
| fourSides | Одна мережа з зупинками на всіх чотирьох краях мапи. |
| heart | Пересадка в самому центрі Гоґвортсу, до якої доїжджає транспорт. |
| threeTransfers | Три пересадки, у яких жоден кінець не обірваний. |
| ring | Замкнене кільце: маршрут, що повертається сам у себе. |
| tidy | Дванадцять шматків на мапі й жодного обірваного кінця наприкінці раунду. |
| longBoth | І колія, і дорога завдовжки щонайменше шість клітинок. |

### 9.4 How to play «Нічний рейс» (six cards)

1. **Одна мапа, дві мережі.** «Ви обоє малюєте на однаковій мапі 7×7. На краях десять зупинок: до п'яти ходить Гоґвортс-експрес коліями, до п'яти - Лицарський автобус дорогами. Кубики теж однакові для обох. Різницю зробить лише те, як ви намалюєте.»
2. **Чотири кубики.** «Щораунду падають колійний, дорожній, мандрівний і чарівний кубики. Мандрівний показує форму, а колія це чи дорога - обираєш ти. Чарівний дає пересадку, віадук, сову або паличку. Намалюй усі чотири: обери кубик, торкнись клітинки, оберни чи віддзеркаль і натисни "Намалювати".»
3. **Куди можна.** «Новий шматок має продовжувати твою колію чи дорогу або починатися від зупинки на краю. Колію з дорогою напряму не з'єднати - тільки через пересадку. Кубик, який нікуди не стає, пропадає без штрафу.»
4. **Особливі шматки.** «Унизу - ряд із шести особливих шматків. Це твій запас: один на раунд, три на всю гру, кожен малюнок лише раз. Вони не замінюють кубик, а додаються до нього. Бережи їх на вирішальний момент.»
5. **За що бали.** «Мережа, що з'єднує зупинки: що більше зупинок, то щедріше (2 зупинки - 2 бали, 5 - 12, усі 10 - 40). Найдовша колія й найдовша дорога: бал за клітинку, а в кого довша - ще й стрічка на 3 бали. Кожне вікно Гоґвортсу в центрі, до якого доїхав транспорт, - бал. Три завдання: першому 6, другому 3. Кожен обірваний кінець - мінус бал. Край мапи пробачає.»
6. **Конверти.** «Під час гри балів ніхто не бачить, а хід суперника відкривається лише після раунду. Свою мапу можна порахувати в записнику. Після сьомого раунду ви разом відкриваєте конверти: вікна, мережі, дорога, колія, стрічки, завдання - і насамкінець мінуси. До останнього рядка нічого не вирішено.»

README short rules: the six cards without the first sentence of card 1 and with the card titles as list labels.

---

## 10. Risks and defaults

| # | Risk or question | Default we go with |
|---|---|---|
| 1 | Ten exits and a convex scale make "one big network" the only plan. | N8 and N16 (`netOnly`, `longOnly` both lose to the standard bot) watch it. First lever: flatten the top of `NET_SCALE` (increments down to 5-6). Second: `RIBBON` up to 4. |
| 2 | Too few transfers or T pieces: networks stay small and the game feels stingy. | N24 targets a largest network of 5.5-8 exits. Levers: `MAGIC2_WEIGHTS` toward `stS`/`stC`, T weights 2 to 3. The free die and the specials already give flexibility. |
| 3 | A special is never or always used. | N12-N15. Levers: bot `specialHold`; if a kind stays under 20% for the strong bot and is clearly dominated (`twinRoad` and `twinRail` are the candidates), log it and keep it: humans value space-saving pieces more than bots. Changing a design needs a `docs/requests/` note. |
| 4 | Owl or wand turns out strong. | They only widen the choice; both players get the same face. N20 measures it. Lever: weights 1 are already the minimum; wand could lose the transfer kinds (logged). |
| 5 | Hidden current round feels lonely for a couple on one sofa. | Round ends show the opponent's pieces drawing in, quests flip publicly, and the reveal is shared. If the owner wants a live view, it is one redaction rule (`redactFor2`) plus the copy risk; decide after two real games. |
| 6 | The notebook leaks too much to myself and kills the intrigue. | It never shows a sum, ribbons or the opponent. Setting `hints` switches the numbers off. Default on, because unclear scoring was the top complaint about v1. |
| 7 | The reveal is too long on the fifth game. | Tap speeds up each step; «Пропустити» ends it; nominal length 45-60 s; `btn-replay` exists for those who skipped. |
| 8 | Longest-line search is slow in the bot's inner loop. | The bot uses a bounded search (4000 expansions) and the exact engine search only for final scoring; the cross-check test bounds the difference. |
| 9 | Two identical bots tie every game, so balance numbers would be meaningless. | Seeded evaluation noise 0.6 in every sim match and for the solo bot (5.2); a test documents both facts. |
| 10 | Shell edits break v1. | "Absent means pax" keeps v1 frames, files and snapshots byte-identical; no existing test file may be edited; every stage runs the full v1 unit and e2e suites; default ruleset is `pax`. |
| 11 | The v1 fix pass changes the shell files after this plan was written. | Workstreams re-read before editing and keep to additive edits; conflicts are reconciled by V2 (the only workstream that edits hub and session shell files). |
| 12 | Drift toward copying a published game during tuning. | Section 0.1 is the review checklist; 5.5 forbids `NET_SCALE = 4 * (n - 1)`; the special set has no four-way joined piece; the dice have a free-type face and magic faces. |
| 13 | Phone size: 49 cells plus an exit margin at 360 px. | Margin of 50 units (cell about 41 px at 360 wide); place names only on tap and on enlarged views; G1 and the layout spec guard it. |
| 14 | Two phones start the reveal at different moments. | The `sealed` phase: the hub flips to `over` once, both clients start on that frame (LAN latency is a few ms). |
| 15 | A player reloads or reconnects during the reveal. | The state is `over` and complete; the results show at once with «Переглянути ще раз». Nothing about the reveal lives on the hub. |
| 16 | Fan content. | As v1: private use, code-drawn original art (the bus, the castle silhouette and the signs are our own drawings), place names only, our own Ukrainian text, no quotes. |
