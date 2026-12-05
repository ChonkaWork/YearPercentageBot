# «Кубик масла» — build plan

A dice-rolling kitchen builder for two phones and one laptop hub. Two family eateries face each other across one street. You throw a die, the cards with that number pay, you buy one card or one upgrade, and the first restaurant with all five upgrades, the critic's star last, wins. About 15-20 minutes (43 turns in the median).

The genre is the dice-and-tableau city builder. The mechanics are the genre's; **everything else is our own**: the name, the cooking world, the 14 cards, their numbers, prices and payouts, the five upgrades, tips, the follower prices, the last-chance rule. Builders must not "fix" the content towards any published game.

Already in the repo (written and tested with this plan, treat as given):

| File | What |
|---|---|
| `src/shared/types.ts` | the contract: content types, `GameState`, `Intent`, `GameView`, `Action`, `PayEvent`, `Result` |
| `src/shared/wire.ts`, `session.ts`, `constants.ts`, `rng.ts` | wire frames, the `Session` interface, ports, storage keys, bot delays, the seeded generator |
| `src/content/cards.ts` | `RULES`, `CARDS` (14), `LANDMARKS` (5), `CONTENT`. Balanced; see `docs/BALANCE.md` |
| `src/content/uk.ts` | every UI string, card and upgrade names, `effectText`, `markText`, `numsText`, `howVars`, `fmt`, `signed`, `errorText`, hub banner lines |
| `src/engine/engine.ts` | `newGame`, `applyIntent`, `payout`, `throwDice`, `buyProblem`, `buildProblem`, `markPrice`, `worthOf`, `resultOf` |
| `src/engine/view.ts`, `src/engine/odds.ts` | `viewFor`; `THROWS`, `chanceOf`, `deltasBySum`, `expectedDelta` |
| `src/ai/bots.ts` | `chooseIntent(content, table, seat, level)`: the greedy and the smart bot, `incomeRates` |
| `src/engine/engine.test.ts` | reference tests (extend, do not delete) |
| `scripts/balance.ts`, `lab.ts` | the balance sim (`npm run sim`) and its harness |
| `scripts/duel.ts`, `trace.ts`, `paths.ts`, `first.ts`, `tune.mjs`, `cards-md.ts` | design tools: one pairing, one game move by move, the two dice plans, the first-turn share, the bot parameter search, the tables of this file |
| `package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.ts`, `.gitignore` | project setup with the right ports and fonts |
| `index.html`, `src/main.tsx` | placeholders so the build passes; WS2 replaces `main.tsx` and may edit `index.html` |

**Builders do not change rules, numbers or copy.** `cards.ts` and `uk.ts` are final. If something looks wrong, write it into `docs/DEVIATIONS.md` and tell the owner instead of rewording or retuning. A bug in the given engine or bots may be fixed, with a test and a line in `DEVIATIONS.md`.

`quilt/` is the template for everything technical (hub with `--seed`, rooms, store, sockets, sessions, local session with a bot seat and hot seat, debug API, e2e helpers, Playwright config). `swamp/` is the second reference (toasts from view diffs, a pure and tested animation timeline, fixtures behind `?fixture=`). Copy and adapt files; never import across packages and never modify the other games.

---

## 1. Pillars

1. **One throw, one purchase.** A turn is two taps and one decision. The dice decide what you can afford, never what you are allowed to do.
2. **Everybody watches every throw.** Your suppliers pay on the opponent's throw and your lures eat from the opponent's purse, so the other phone is never idle.
3. **You always see why.** After each throw both phones show which cards worked, for whom, and how many coins moved, as coin flights and a short log. No number changes without a visible cause.
4. **No empty turns.** A throw that brings your cards nothing still brings a tip.
5. **Tuned for two.** An even, small supply (what you take, the other cannot), mild lures, cheaper upgrades for the one who builds second, a last turn for the second player, the loser starts the rematch.
6. **Warm and edible.** Cream tiles, wood, copper, butter-yellow dice. Humour in the copy. Nothing dark.
7. **Server-authoritative.** The hub owns the state and throws the dice from a hidden seed. A phone sends intents and renders views.

## 2. Rules (exact)

All numbers live in `src/content/cards.ts` (`RULES`, `CARDS`, `LANDMARKS`). The tables below are a copy for reading; the file wins. Why these numbers: `docs/BALANCE.md`.

### 2.1 Things
- **Coins** («грн»). Each player has an open purse. The bank is endless.
- **Cards.** 14 kinds in four families. A card has the numbers it works on (one number or two neighbours), a price and an effect. A player may hold several copies of a card; an effect counts once per copy.
- **Upgrades** («покращення»): five per player, each built at most once.
- **Supply** («ринок»): a fixed number of copies of every card, open to both. There is no deck and no market row.

<!-- CARDS:BEGIN -->
Start: 2 coins for the seat that moves first, 2 for the other; cards «Грядка зелені» + «Пекарня». Tip 1, terrace bonus 1, last chance on.

| id | Name | Family | Numbers | Price | Effect (as shown to the player) | Copies | 1 die | 2 dice |
|---|---|---|---|---|---|---|---|---|
| `herbs` | Грядка зелені | Постачальник | 1 | 2 | +1 грн | 4 | 17% | — |
| `hens` | Курник | Постачальник | 4 | 3 | +1 грн | 4 | 17% | 8% |
| `cheese` | Сироварня | Постачальник | 8 | 3 | +3 грн | 4 | — | 14% |
| `apiary` | Пасіка | Постачальник | 10–11 | 4 | +4 грн | 4 | — | 14% |
| `bakery` | Пекарня | Цех | 3 | 2 | +2 грн | 4 | 17% | 6% |
| `coffee` | Кавомашина | Цех | 5–6 | 4 | +2 грн | 4 | 33% | 25% |
| `varenyky` | Вареничня | Цех | 7 | 5 | +2 грн за кожного твого постачальника | 4 | — | 17% |
| `borshch` | Казан борщу | Цех | 9–10 | 5 | +6 грн | 4 | — | 19% |
| `kiosk` | Ятка з пиріжками | Принада | 2–3 | 2 | Суперник платить тобі 1 грн | 4 | 33% | 8% |
| `truck` | Фудтрак | Принада | 6 | 3 | Суперник платить тобі 2 грн | 4 | 17% | 14% |
| `sweets` | Вітрина з тортами | Принада | 9–10 | 3 | Суперник платить тобі 4 грн | 4 | — | 19% |
| `blogger` | Фудблогерка | Родзинка | 7 | 4 | +3 грн за кожне твоє покращення | 2 | — | 17% |
| `inspector` | Знайомий санінспектор | Родзинка | 8 | 3 | Суперник платить тобі 4 грн штрафу і ще по 1 за кожну свою принаду | 2 | — | 14% |
| `banquet` | Весільний банкет | Родзинка | 11–12 | 5 | +3 грн за кожен твій цех | 2 | — | 8% |

| id | Upgrade | Price | Price when the opponent already has it |
|---|---|---|---|
| `stove` | Друга плита | 5 | 3 |
| `terrace` | Літня тераса | 9 | 6 |
| `recipe` | Бабусин рецепт | 13 | 9 |
| `table` | Столик шефа | 18 | 13 |
| `star` | Зірка від критика | 28 | 22 |

All five upgrades cost 73 coins together at full price, 53 when every one is built second.
<!-- CARDS:END -->

Within one family no two cards share a number. The tableau "rail" (3.3) relies on it; `cards.test.ts` checks it.

### 2.2 Start and rematch
- Each player starts with `RULES.startCards` (one «Грядка зелені», one «Пекарня»; they do not come out of the supply) and `RULES.startCoins` (`[first seat, other seat]`; both the same).
- First turn: `opts.first`, else `rng(mix(seed, 0))() < 0.5 ? 0 : 1`. There is no ready step: the game starts when the second player sits down.
- Rematch (`again` from both in `done`): a new game with seed `mix(seed, 0x51ed + game)`, `game + 1`; the loser moves first; after a draw the seat that moved second moves first.

### 2.3 A turn
The seat `turn` goes through `step`:

1. **`roll`** — throw one die, or two with «Друга плита» (`roll { dice }`). The engine throws: the n-th throw of a game is `throwDice(seed, n, dice)`.
2. **`decide`** — only with «Бабусин рецепт», and only after the first throw of the turn: the throw lies on the table unpaid. `keep` pays it; `roll { dice }` replaces it once (either dice count). The second throw is final and is paid at once. Without the recipe a throw is paid at once and this step is skipped.
3. **`buy`** — exactly one of: `buy { card }`, `build { mark }`, `pass`.
4. The turn ends. If the paid throw was a double (two dice, equal), the seat has «Столик шефа» and this turn was not itself an extra turn, the same seat takes one extra turn (`extra = true`). Otherwise the other seat is on turn.

### 2.4 What a throw pays (`payout`)
With `sum` = the sum of the dice, `T` = the thrower, `O` = the other seat, in this order:

1. **Lures of `O`** with `sum`, in market order: `T` pays `O` `n x copies`, but never more than `T` holds now. What is missing is forgotten (`PayEvent.short`).
2. **Bank income**: first `T`, then `O`; each in market order. Suppliers with `sum` pay their owner (both seats). Stations with `sum` pay their owner only if the owner is `T`. `bank` = `n` per copy; `bankPer` = `n x (owner's cards of that family, starting cards included)` per copy.
3. **Specials of `T`** with `sum`, in market order: `bank`/`bankPerMark` from the bank (`bankPerMark` = `n x upgrades built by T`); `fine`: `O` pays `T` `n + perLure x (lures O owns)`, capped by `O`'s purse.
4. **Tip**: if steps 2 and 3 gave `T` nothing (what `T` paid in step 1 does not matter), `T` gets `RULES.tip` from the bank.
5. **«Літня тераса»**: if `T` has it, `T` gets `RULES.terraceBonus` from the bank.

An event that moves 0 coins because the effect is 0 (a «Вареничня» with no suppliers cannot happen, but a «Фудблогерка» with no upgrades can) is not recorded and does not block the tip. A `take` or `fine` that moves 0 because the purse is empty is recorded with `amount: 0, short: due`.

### 2.5 Buying
- `buy`: the card exists (`no_card`), the supply has a copy (`sold_out`), a special is not owned yet (`one_only`), the purse covers the price (`no_coins`). The copy moves from the supply to the player.
- `build`: the upgrade is not built (`built`), «Зірка від критика» needs the other four (`star_last`), the purse covers the price (`no_coins`). **The price is `markPrice`**: `LandmarkDef.cost`, or `LandmarkDef.follow` when the opponent has already built the same upgrade («протоптана стежка»). The star has a follower price too; it matters in the last-chance turn (2.7).
- Nothing is ever sold, swapped or destroyed.

### 2.6 Upgrades

| id | Name | What it does |
|---|---|---|
| `stove` | Друга плита | you may throw two dice |
| `terrace` | Літня тераса | +`terraceBonus` on each of your own throws (2.4 step 5) |
| `recipe` | Бабусин рецепт | once per turn you may replace your throw (2.3 step 2) |
| `table` | Столик шефа | a double gives one extra turn (2.3 step 4) |
| `star` | Зірка від критика | needs the other four; ends the game (2.7) |

The first four may be built in any order. Building first costs the full price and gives the ability sooner; building second is about 30% cheaper. This is the catch-up rule of the game: without it the loser ends a median of about 40 coins short, with it about 23 (BALANCE.md 3 and 5).

### 2.7 The end
- The seat that did **not** move first builds the star: the game is over at once, it wins.
- The seat that **moved first** builds the star: the other seat gets one last turn (`lastChance = true`; a full turn with throw, possible re-throw and one purchase; no extra turn after it). Then the game is over. If the other seat built its star in that turn, the fuller purse wins; equal purses are a draw (`winner: null`). Otherwise the first seat wins.
- `Result.decidedBy`: `star` (one star), `coins` (two stars, purses differ), `draw`.
- `RULES.lastChance` switches the rule; it is on, and the flag exists only so that the sim can measure the game without it.
- Why: the seat that moves first is ahead by half a round all game. The last turn gives both the same number of turns and makes a small finale of it; the follower prices pay the second seat for the first seat's earlier pick. Together they bring the first seat to about 50% between equal bots with equal purses (BALANCE.md 3).

### 2.8 Why this is 15-20 minutes
A game is 37-50 turns for both players together, 43 in the median (BALANCE.md 7). A turn on a phone is 15-25 s: tap, 1 s of dice, 1-2 s of payouts, one purchase.

## 3. Screens and flows

One portrait layout, 360x640 minimum, up to Pixel 7 (412x915). No horizontal scroll. The game screen never scrolls vertically at 360x560 (640 minus browser bars). Touch targets at least 44x44 px. Reading text 16 px minimum; rail numbers and chip counts are 12-13 px labels, not reading text. Routing is by state: no session → Title; seated without a game → Lobby; `view.phase` → Game / Result.

Seat colours: seat 0 `--seat-0` (terracotta), seat 1 `--seat-1` (sage). A seat is never shown by colour alone: its chip carries the first letter of the name. The four card families are shown by colour **and** by a shape in the corner of every card and chip: supplier = basket, station = pot, lure = awning, special = raisin (a drop).

### 3.1 Title (`data-testid="title-screen"`)
```
+----------------------------------+
|   (two little facades, a big     |
|    butter-yellow die between)    |
|          КУБИК МАСЛА             |
|     Дві кухні на одній вулиці    |
|  Ви тримаєте заклади через…      |
|                                  |
|  Твоє ім'я  [ Оля___________ ]   |
|                                  |
|  Удвох, кожен зі свого телефона  |
|  [      Нова гра на двох      ]  |
|  Ігри в цій мережі               |
|  [ Гра 1111 · Андрій чекає  > ]  |
|  Код гри [ 1111 ] [Приєднатися]  |
|                                  |
|  Проти бота                      |
|  [ Стажер Стьопа · купує все… ]  |
|  [ Шеф Соломія · рахує кожну… ]  |
|                                  |
|  [ Удвох на одному телефоні   ]  |
|  [ Як грати ]                    |
+----------------------------------+
```
- This screen may scroll. The socket opens when it mounts; the open-rooms list comes from `rooms` frames. Without a hub (plain `npm run dev`) the LAN block shows `UK.offline` and the local modes still work.
- A saved online session (`kitchen.session`) rejoins automatically. A saved local game (`kitchen.local`) shows `UK.btnResume` above the mode buttons.
- Name: max 16 characters, saved to `kitchen.name`, default `UK.defaultName`. `?room=1111` prefills the code.
- Test ids: `btn-create`, `room-<code>`, `code-input`, `btn-join`, `btn-bot-greedy`, `btn-bot-smart`, `btn-hotseat`, `btn-howto`, `btn-resume`, `name-input`.

### 3.2 Lobby (`lobby-screen`)
Seated, partner not yet: the code in big digits (`room-code`), `UK.lobbyWaiting`, `UK.btnLeave`. The game starts by itself when the second player joins.

### 3.3 Game (`game-screen`): the street
The opponent's kitchen is at the top, mine at the bottom, the street with the dice between them. Vertical budget at 360x560: header 40, their bar 36, their rail 78, street flexible (at least 150), my rail 86, my bar 48, action bar 60, gaps 12.
```
+------------------------------------+
| [≡]  Хід 14          Твій хід: кидай|  header: menu, turn number, turn line
|------------------------------------|
| (А) Андрій   ●7     ▣ ▣ ▢ ▢ ☆      |  their bar: chip, purse, five upgrade pips
|  1  2  3  4  5  6  7  8  9 10 11 12 |  their rail (one button, opens their sheet)
| [1]       [1]          [2]          |   suppliers (blue)
|       [2]    [ 1  ]                 |   stations (green)
|    [  1 ]       [1]                 |   lures (red)
|                 [★]                 |   specials (purple)
|------------------------------------|
|                                     |
|        +-----+  +-----+             |  the street: a wooden board with the dice
|        | ● ● |  |  ●  |   Випало 6  |  (56 px each), the sum, «Дубль!»
|        | ● ● |  |     |             |
|        +-----+  +-----+             |
|  Кавомашина ×2: Оля +4              |  log: the last three lines
|  Фудтрак: Оля платить 2             |  (tap: the full log sheet)
|------------------------------------|
|  1  2  3  4  5  6  7  8  9 10 11 12 |  my rail (opens my sheet)
| [2]       [1]                       |
|       [1]    [ 2  ]  [1]            |
|                                     |
|              [★]                    |
| (О) Оля · ти  ●12  [▣][▣][▢][▢][☆] |  my bar: purse, five upgrade buttons 44x44
|------------------------------------|
| [    Кинути кубик    ][ Два кубики ]|  action bar
+------------------------------------+
```
**Header.** `btn-menu` (how to play, leave), `UK.turnNo`, the turn line (`turn-text`), from `step` and whose turn it is:

| | my turn | their turn |
|---|---|---|
| `roll` | `turnRoll`; on an extra turn `turnRollExtra` | `turnTheirRoll`; `turnTheirRollExtra` |
| `decide` | `turnDecide` | `turnTheirDecide` |
| `buy` | `turnBuy`; `turnBuyNothing` when no card and no upgrade is affordable | `turnTheirBuy` |

While `lastChance` is on, a strip under the header shows `lastChanceYou` (to the seat on its last turn) or `lastChanceThem`.

**Bars.** Seat chip, name, purse (coin icon + number, `purse-<seat>`). Their bar: five 20 px upgrade pips in `LANDMARKS` order, built ones filled. My bar: five 44x44 upgrade buttons (`mark-<id>`): built = copper fill with the icon; not built = outline with my current price (`markPrice`) under the icon, in `--ok` green with a small down arrow when it is the follower price; affordable now (my `buy` step) = a butter-yellow ring. A tap opens the upgrade sheet (3.5).

**Rail** (`rail-0`, `rail-1`; the component is `Rail.tsx`). A 12-column grid, columns = dice sums 1..12, width `(100% - 16px) / 12` (28.6 px at 360). A number row (12 px) and four chip rows in the order supplier, station, lure, special; row height 16 px in their rail, 18 px in mine. A card the seat owns is one chip in its family's row, spanning its numbers' columns: family colour, white bold count (the special row shows the family glyph instead of a count). Cards not owned leave the cell empty with a faint dot at the numbers where the supply still has a copy (so the rail also shows what could be there). Columns 7-12 have a slightly darker background on a rail whose owner has no «Друга плита» ("these numbers do not come up for one die").
The whole rail is one button: it opens that seat's tableau sheet (3.5). The rail is the heart of the "who got paid by what" feedback: when a throw is shown, the column of the sum lights up on both rails (4.2).

**Street.** A wooden board with one or two dice and `UK.diceSum`; `UK.diceDouble` on a double. Under it the last three log lines (`log-line`), newest at the bottom, 15 px, older ones fading; a tap opens the log sheet with `view.log` in full. Before the first throw of a game the board shows `UK.waitTheirTurn` or nothing.

**Action bar** (`data-testid` in brackets), by state:

| State | Buttons |
|---|---|
| my `roll`, no stove | [`btn-roll`] `UK.btnRoll`, full width |
| my `roll`, stove | [`btn-roll-1`] `UK.btnRollOne`, [`btn-roll-2`] `UK.btnRollTwo`, equal halves |
| my `decide` | [`btn-keep`] `UK.btnKeep` (primary) and [`btn-rethrow`] `UK.btnRethrow`; with a stove the second is two buttons [`btn-rethrow-1`] `UK.btnRethrowOne`, [`btn-rethrow-2`] `UK.btnRethrowTwo` in a second row (the street shrinks by 52 px). Above them: `UK.decideHint` and `UK.decidePreview` (`payout` of the dice on the table, as `signed` coin changes of both seats; in hot-seat `decidePreviewHotseat` with both names) |
| my `buy` | [`btn-market`] `UK.btnMarket` (primary, two thirds), [`btn-pass`] `UK.btnPass`. A first tap on pass turns it into `UK.btnPassConfirm` for 3 s **only when** something is affordable; with nothing affordable one tap passes |
| their turn | [`btn-market`] `UK.btnMarketLook`, full width, secondary look |

Buttons are disabled from the tap until the next snapshot (state or rejection). On `rejected` a toast shows `errorText`.

### 3.4 Market sheet (`market-sheet`)
Slides up over the lower 86% of the screen; the header and the opponent's bar stay visible above it. Android back closes it (one history entry per sheet, as quilt).
```
+------------------------------------+
| Ринок              У тебе 12 грн [x]|
| Одна покупка за хід: картка або…    |
|------------------------------------|
| ПОСТАЧАЛЬНИКИ  платить на будь-чий… |  family header with its rule line
| +----------------+ +---------------+|
| | 1   (herbs)    | | 4   (hen)     ||  card tile 160x76:
| | Грядка зелені  | | Курник        ||  number badge, art 40 px, name,
| | +1 грн    ●2 ×3| | +1 грн  ●3 ×4 ||  effect, price, copies left
| +----------------+ +---------------+|  corner tag: «у тебе 2»
| ...                                 |
| ЦЕХИ  платить тільки на твій кидок  |
| ...                                 |
|------------------------------------|
| (selected card, sticky panel)       |
| Кавомашина · 5–6            ●4      |
| +2 грн. Цех: платить тільки на твій…|
| одним кубиком 33% · двома 25%       |
| «Шипить, плюється і годує весь…»    |
| [        Купити за 4 грн         ]  |
+------------------------------------+
```
- Four sections in `KINDS` order, cards in `CARDS` order, two columns. Tile (`card-<id>`): number badge (`numsText`, Yeseva One 22 px, family colour), art, `CARD_TEXT.name`, `effectText` (two lines at most, 13 px; the full text is in the panel), price with the coin icon, `UK.marketLeft` as `×n`. States: affordable in my `buy` step = full colour with a butter ring; not affordable = full colour, price in `--bad` with `UK.marketNeed`; sold out = greyed with `UK.marketSoldOut`; a special I own = greyed with `UK.marketOneOnly`. Corner tag `UK.ownedCount` when I own copies.
- A tap selects a tile and opens the sticky panel (`card-panel`): name, numbers, price, full `effectText`, the family's `rule`, the chances (`UK.chanceOne`, and `UK.chanceTwo` for both; for numbers above 6 only `chanceTwo`), flavour, `UK.ownedCountTheirs` when the opponent owns copies, and in my `buy` step the button [`btn-buy`] `UK.btnBuy`, disabled with the reason (`errorText(buyProblem(...))`) when it cannot be bought. Buying closes the sheet.
- Outside my `buy` step the sheet shows `UK.marketHintLook` and no buy button.
- The upgrades are not in this sheet; `UK.marksTitle` at the bottom is a row of the same five buttons as in my bar, for discoverability.

### 3.5 Other sheets
- **Upgrade sheet** (`mark-sheet`): the big icon, `MARK_TEXT.name`, `markText`, flavour, my price (`markPrice`); under it `UK.markPriceFollow` when I pay the follower price, or `UK.markPriceLater` when neither of us has built it; state line `UK.markBuilt` / `UK.markStarLocked` / `UK.marketNeed`; in my `buy` step [`btn-build`] `UK.btnBuild` with my price.
- **Tableau sheet** (`tableau-sheet`): `UK.tableauTitleMine` / `tableauTitleTheirs`; the owned cards as market tiles with a count, grouped by family; the five upgrades as a list with `markText`; `UK.incomeLine` with `incomeRates(...)[seat]` rounded to one decimal. Tapping a tile shows the same panel as in the market, without a buy button.
- **Log sheet** (`log-sheet`): `view.log`, newest first, each action as its lines (4.3).
- **How to play** (`howto-sheet`): `UK.how` with `howVars(CONTENT)`, then `UK.howKindsTitle` with four sample chips and `UK.kinds[k].rule`, then `UK.howTip`. Opens by itself once per device before the first game (`kitchen.howto`).
- **Menu**: how to play, leave (`UK.leaveConfirm` / `leaveConfirmLocal`).

### 3.6 Result (`result-screen`), phase `done`
When the client sees `play` → `done`, a short finale plays (skippable with `btn-skip`; skipped under `prefers-reduced-motion` and when arriving in `done` after a reload):
1. 0.0 s: the street dims, `UK.revealCritic`, a cloche slides onto the board.
2. 1.2 s: the cloche lifts, a star rosette stamps the winner's bar (both bars when both have a star), `UK.revealStar`. One 60 ms vibration.
3. 2.2 s: the result table.
```
|          Зірка твоя!               |   resultWinYou / resultWin / resultDraw
|  Вулиця тепер знає, де вечеряти.   |   resultByStar / resultByCoins
|                     Оля   Андрій   |
|  Покращень            5      3     |
|  Зароблено           74     61     |
|    з них чайових      9     12     |
|  Переманено           6      4     |
|  Найщедріший кидок   12      8     |
|  Витрачено           81     58     |
|  Додаткових ходів     2      0     |
|  Перекидань           5      1     |
|  Готували 17 хв, ходів: 46         |
|  [ Ще одну вечерю ]                |   btn-again
|  У новій партії першим ходить той… |
|  [ На головну ]                    |   btn-title
```
The viewing player is the left column (hot-seat: seat 0). Both tableaus stay visible above the table as two rails. `btn-again` shows `UK.btnAgainWait` after my vote and `UK.againPartner` when the other voted first.

### 3.7 Connection states
A thin banner under the header (`net-banner`): `UK.reconnecting` while the socket is down; `UK.partnerAway` (`data-kind="partner-away"`) while the partner's seat is disconnected. The game waits; sheets stay usable. Screen wake lock while in a game.

## 4. Showing a throw

### 4.1 The queue
The UI keeps `shownSeq` (the last action it has shown). On every new view it takes the actions of `view.log` with `seq > shownSeq`, oldest first, and plays them one after another. If more than three are waiting, or the view came from a reconnect or a reload, it jumps to the newest state without animation. The purses on screen are **display values**: before an action is played they are the purses before it (`action.coins` minus the sum of its events; for `buy`/`build` plus the price), and they change as its events are played.

### 4.2 The timeline (`src/game/rollScript.ts`, pure, unit-tested)
`rollScript(action, speed)` returns timed steps for one `roll` or `keep` action:

| At | What |
|---|---|
| 0 ms | (`roll` only) the dice tumble: each die shows a new face every 80 ms (faces from `rng(action.seq)`, so both phones show the same tumble), with a small rotation and a hop |
| 700 ms | the dice land on `action.dice` with a 1.15 → 1 bounce; `UK.diceSum`; on a double `UK.diceDouble`; the column of the sum lights up on both rails; the log gets the throw line; a 20 ms vibration on the thrower's phone |
| `waits` | the timeline ends here; the action bar shows the `decide` buttons |
| 1000 ms + i x gap | event i (`gap = clamp(2400 / events.length, 250, 550)`): the chip of `event.card` on the receiver's rail pulses (tip and terrace: the receiver's purse pulses); `min(amount, 5)` coins fly in an arc, 350 ms, from the bank (the middle of the board) or from the payer's purse to the receiver's purse; both display purses change when the coins land; a floating `UK.toastGain` / `toastLoss` label over each changed purse; the log gets the event line |
| after the last event + 300 ms | the column light fades; the action bar changes to the `buy` buttons |

- A `keep` action starts at the 700 ms row (the dice are already on the table).
- A throw with no events (`waits` aside) cannot happen (there is always a tip).
- A tap on the street, or any action-bar tap, finishes the running timeline at once (`anim.skip`).
- `buy` / `build` / `pass` actions take 500 ms: the bought card's chip drops into the buyer's rail (or the upgrade pip fills, with a short copper shine), the purse counts down, the log gets its line; when `extraTurn` is set the log gets `UK.logExtra` and the thrower sees `UK.toastExtraTurn`.
- Under `prefers-reduced-motion` and with `?fast`: no tumble, no flights; every step is applied at once, the log lines still appear.

### 4.3 Log lines
From an `Action`, with `names` and `CARD_TEXT`, by `src/game/logLines.ts` (pure, tested):
- `roll`: `UK.logRethrow` first when `again`; then `logRoll` (one die) or `logRollPair`.
- events: `bank` → `logBank` / `logBankMany` (`count > 1`); `take` → `logTake` / `logTakeMany`, plus `logShort` when `short > 0`; `fine` → `logFine` (+ `logShort`); `tip` → `logTip`; `terrace` → `logTerrace`. `{who}` and `{from}` are names; in my own lines my name is `UK.you`.
- `buy` → `logBuy` with `CARD_TEXT.acc`; `build` → `logBuild` with `MARK_TEXT.acc`; `pass` → `logPass`; `extraTurn` → `logExtra` after it.

### 4.4 Toasts
One at a time, over the header, 2.5 s, tap to dismiss: `toastYourTurn` (it became my turn; with `navigator.vibrate(30)`), `toastExtraTurn`, `toastTheyBuilt` (the opponent built an upgrade), `toastLastChance` (to the seat that gets the last turn), `partnerBack`, and `errorText` for rejections.

## 5. State model and engine

Types: `src/shared/types.ts` (given). The engine is pure; `applyIntent` never mutates its input.

```ts
// src/engine/engine.ts (given)
export { CONTENT };                                              // from content/cards.ts
export interface Table { coins; cards; marks }                   // GameState and GameView both fit
export function newGame(c: Content, seed: number, opts?: { first?: Seat; game?: number; now?: number }): GameState;
export function applyIntent(c: Content, s: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome;
export function throwDice(seed: number, n: number, dice: 1 | 2): number[];
export function payout(c: Content, t: Table, roller: Seat, sum: number): { events: PayEvent[]; coins: [number, number] };
export function buyProblem(c, s, seat, card): IntentError | null;     // null = can buy now (does not check the turn)
export function buildProblem(c, s, seat, mark): IntentError | null;
export function markPrice(c, t: Pick<Table, 'marks'>, seat, mark): number;   // what the seat pays for the upgrade now
export function countKind(c, cards, kind): number;
export function hasMark(t: Table, seat: Seat, mark: LandmarkId): boolean;
export function worthOf(c, t: Table, seat): number;
export function resultOf(c: Content, s: GameState): Result;
// src/engine/view.ts (given)
export function viewFor(c: Content, s: GameState, seat: Seat): GameView;
// src/engine/odds.ts (given)
export const THROWS: Record<1 | 2, Throw[]>;
export function chanceOf(nums: readonly number[], dice: 1 | 2): number;
export function deltasBySum(c, t: Table, roller: Seat): [number, number][];
export function expectedDelta(c, t: Table, roller: Seat, dice: 1 | 2): [number, number];
```

| Intent | Phase | Checks, in order | Effect |
|---|---|---|---|
| `roll` | play | `turn === seat` else `not_your_turn`; step is `roll`, or `decide` with `rethrown === false`, else `bad_step`; `dice` is 1 or 2 else `unknown`; two dice need the stove else `no_second_die` | 2.3 steps 1-2, 2.4 |
| `keep` | play | `not_your_turn`; step `decide` else `bad_step` | 2.4, step `buy` |
| `buy` | play | `not_your_turn`; step `buy` else `bad_step`; `buyProblem` | 2.5, then the turn ends (2.3 step 4, 2.7) |
| `build` | play | `not_your_turn`; `bad_step`; `buildProblem` | 2.5, then the turn ends, or 2.7 for the star |
| `pass` | play | `not_your_turn`; `bad_step` | the turn ends |
| `again` | done | | sets my vote; both on → 2.2 |

Any play intent in `done`, and `again` in `play`: `bad_phase`. Every accepted intent increments `seq`, sets `last` and appends it to `log` (the latest `RULES.logMax`).

`GameView` is `GameState` without `seed`, plus `you`, `yourTurn`, `result` (in `done`). **The seed must never reach a phone**: every future throw follows from it. Nothing else is hidden.

## 6. Wire protocol

`src/shared/wire.ts` (given): quilt's frames with `app: 'kitchen-hub'`. JSON text frames over WebSocket at `/ws`.

Room rules: exactly quilt's (`quilt/server/rooms.ts`):
- `create`: new room, the creator takes seat 0. The first free room gets the home code `1111` (`--code` to change, `--code off` to disable); others get a random 4-letter code.
- `join`: takes the empty seat; if both are taken, takes over a seat whose socket is disconnected; both connected → `room_full`.
- The game is created the first time both seats are filled: `newGame(CONTENT, seed, { now })`, seed from `randomBytes(4)` or, with `--seed N`, `N` (a rematch derives its own seed inside `applyIntent`).
- `intent`: strict `parseIntent`, exact keys per type: `roll { dice: 1 | 2 }`, `keep {}`, `buy { card: string of at most 16 chars }`, `build { mark: one of the five ids }`, `pass {}`, `again { on: boolean }`; anything else → `bad_frame`. Then `applyIntent(CONTENT, game, seat, intent, Date.now())`. On success both seats get a `state` frame with their own `viewFor`.
- `leave`, ping/pong, rate limit, idle expiry (24 h), max 20 rooms: as quilt.

## 7. Bots (`src/ai/bots.ts`, given)

`chooseIntent(c, table, seat, level, params?)` returns one legal intent for the seat to move. `table` may be a `GameState` or a `GameView` (the bots need nothing hidden). Deterministic.

- **greedy, «Стажер Стьопа»**: counts only his own coins. Throws the dice count with the better average for himself; replaces a throw that is below his average. Builds the dearest upgrade he can afford the moment he can. Otherwise buys the card with the best income per coin if it pays for itself within `GREEDY.payback` rounds; otherwise passes.
- **smart, «Шеф Соломія»**: values a throw as "my coins minus `oppW` x yours", plus the value of an extra turn on a double; picks the dice count and the keep-or-replace decision from that. Buys by a race estimate: for every option (each card, each upgrade, pass) she estimates both incomes per round after it (`incomeRates`: exact expectation over all throws, lures capped by the purses, re-throw policy and extra turns included) and from them the rounds each side still needs to pay for all its upgrades; she takes the option with the best "my rounds minus `raceW` x your rounds". The star is built as soon as it can be.
- Strength and cost: BALANCE.md. A smart decision is about 1 ms on a laptop; no worker is needed on a phone.

The bots live only in the browser (`LocalSession`, mode `bot`). The hub has no bot.

## 8. Client

React 18 + zustand, structure as quilt:
```
src/main.tsx, src/App.tsx
src/shared/      types.ts, wire.ts, session.ts, constants.ts, rng.ts            (given)
src/content/     cards.ts, uk.ts                                                 (given; WS1 adds cards.test.ts, WS2 uk.test.ts)
src/engine/      engine.ts, view.ts, odds.ts, engine.test.ts                     (given; WS1 adds tests)
src/ai/          bots.ts                                                         (given; WS2 adds bots.test.ts)
src/session/     socket.ts, onlineSession.ts, fakeSocket.ts (+ tests)            WS1
                 localSession.ts (+ test)                                        WS2
src/state/       store.ts (snapshot + ui state: open sheet, selected card, shownSeq, display purses), profile.ts
src/game/        sessionHost.ts, debugApi.ts, rollScript.ts, logLines.ts, player.ts (plays the action queue), fixtures.ts
src/platform/    wakeLock.ts, viewport.ts, haptics.ts
src/ui/screens/  TitleScreen, LobbyScreen, GameScreen, ResultScreen
src/ui/components/ Header, SeatBar, Rail, Street, Dice, CoinFlights, LogLines, ActionBar, MarketSheet, CardTile,
                 CardPanel, MarkSheet, TableauSheet, LogSheet, HowToSheet, Sheet, Confirm, Toasts, ConnectionBanner, Icons
src/ui/art/      CardArt.tsx (14 pictures), MarkArt.tsx (5), Coin.tsx, TitleArt.tsx
src/styles/      tokens.css, base.css, game.css, sheets.css
server/          hub.ts, rooms.ts, parse.ts, store.ts, static.ts, lanInfo.ts, testkit.ts (+ tests)
e2e/             helpers.ts, *.spec.ts
```

### 8.1 Sessions (`src/shared/session.ts`, given)
- **`onlineSession.ts` (WS1):** quilt's, adapted: `mode: 'online'`; saved `{ code, token }` in `kitchen.session`; `debugCut`.
- **`localSession.ts` (WS2):** `createLocalSession({ mode: 'bot' | 'hotseat', level?, seed?, storage?, now?, botDelay? })`, quilt's adapted.
  - Runs the engine in the browser. `create(name)` starts `newGame(CONTENT, seed ?? random)` or resumes the saved one. Saved after every accepted intent in `localStorage` key `kitchen.local`: `{ v: 1, mode, level, name, state }`; a save with another `v`, another `setId` or an unknown card id is dropped.
  - `mode: 'bot'`: the human is seat 0, the bot seat 1; `names = [name, UK.botNameGreedy | UK.botNameSmart]`. After every change, while `phase === 'play'` and `turn === 1`, a timer calls `chooseIntent(CONTENT, state, 1, level)` and applies it. The delay depends on the bot's step: `BOT_DELAY.roll`, `.decide`, `.buy` (so the human can watch the payout before the bot buys); `botDelay` (a number) overrides all three, tests pass 0. In `done` the bot votes `again` as soon as the human does.
  - `mode: 'hotseat'`: `names = UK.hotseatNames`; after every accepted intent `seat = state.turn` (in `done`: 0); one `again` restarts. A strip above the action bar shows `UK.hotseatBanner`. `setSeat` lets the tester look from the other side.
  - `leave()` keeps the save; starting a new local game from the Title overwrites it.

### 8.2 Debug API (`?debug`, `window.__kitchen`)
```ts
interface KitchenDebug {
  state(): Snapshot;
  view(): GameView | null;
  send(intent: Intent): Promise<void>;             // resolves on the next snapshot of this client (state or rejection), 3 s timeout
  auto(level?: BotLevel): Promise<Intent | null>;  // if it is my turn: one bot intent for my seat (default 'greedy'), returned; else null
  autoPlay(level?: BotLevel): Promise<number>;     // repeats auto() while it is my turn (local games: until 'done'); returns the count
  local: { start(mode: 'bot' | 'hotseat', level?: BotLevel, seed?: number): Promise<void>; seat(seat: 0 | 1): void };
  anim: { skip(): void; idle(): Promise<void>; shownSeq(): number };   // finish the running timeline; resolves when the queue is empty
  net: { cut(ms: number): void };
}
```
`auto` calls `chooseIntent(CONTENT, view, view.you, level)` directly on the view. URL shortcuts: `?bot=greedy|smart` and `?hotseat` start that mode at once (the Title then opens no hub socket); `?seed=N` fixes the local seed; `?botdelay=N`; `?fast` turns the animations off; `?fixture=roll|decide|buy|market|rich|lastchance|done` (with `?debug`) shows a static session over a real engine state from `src/game/fixtures.ts`, for layout work and the layout spec.

### 8.3 Look
Light, warm, edible. SVG and CSS only, no image files, no CDN. Fonts through `@fontsource` (in `package.json`): **Yeseva One 400** for display (title, card numbers, purses, big buttons) and **Nunito 400/700/800** for text. Import only the `cyrillic-*` and `latin-*` css files.

```css
:root {
  --tile-0: #fbf3e4; --tile-1: #f3e4cc; --tile-line: #e2cfae;   /* cream wall tiles: page, panels, grout */
  --wood: #7a4a26; --wood-dark: #4e2d14; --wood-light: #b98552; /* board, bars, buttons */
  --copper: #b8622f; --copper-light: #e0935a;                   /* built upgrades, primary button */
  --ink: #2b1a0e; --ink-soft: #6a4a33;                          /* text 15:1 and 7:1 on --tile-0 */
  --butter: #f6cf5a; --butter-dark: #d9a520;                    /* dice, coins, "you can afford this" ring */
  --k-supplier: #2c6e8f; --k-station: #3f7a25; --k-lure: #c2402a; --k-special: #7a3f8c;   /* white text on each is 5:1 or better */
  --k-supplier-bg: #dcebf2; --k-station-bg: #e1efd6; --k-lure-bg: #f8dfd8; --k-special-bg: #ecdff1;
  --seat-0: #c2562a; --seat-1: #2f7d6d;
  --ok: #3f8f3a; --bad: #b3261e;
  --font-display: 'Yeseva One', serif; --font-body: 'Nunito', sans-serif;
  --safe-t: env(safe-area-inset-top, 0px); --safe-b: env(safe-area-inset-bottom, 0px);
  --ease: cubic-bezier(.2, .8, .2, 1);
}
```
- **Background:** `--tile-0` with a CSS tile pattern (two `linear-gradient`s, 44 px squares, 1 px `--tile-line` grout). The opponent's kitchen and mine are panels in `--tile-1` with a 2 px `--wood-light` top edge (a shelf). The street is a `--wood` cutting board with a lighter grain (three thin `--wood-light` lines) and a rounded handle hole at the right.
- **Buttons:** primary = `--copper` with cream text and a 2 px `--wood-dark` bottom edge (pressed: the edge goes); secondary = `--tile-1` with an `--wood` border and `--ink` text. 12 px radius, 48 px high in the action bar.
- **Dice:** butter cubes: `--butter` rounded squares (radius 22%), a lighter top-left gloss, `--wood-dark` pips, a soft shadow on the board. A pat of butter melting at one corner of the die on the Title.
- **Coin:** a `--butter` disc with a `--butter-dark` rim and the hryvnia sign drawn as a path (do not rely on a font glyph).
- **Cards are procedural.** `CardArt.tsx` draws each `art` key in a 48x48 viewBox with at most 8 shapes, flat fills, a 1.5 px `--wood-dark` outline; every picture must stay recognisable at 28 px:

| art | Picture |
|---|---|
| `herbs` | a wooden crate with three dill umbels |
| `hens` | a white hen on a straw nest, two eggs |
| `cheese` | a yellow wedge with three holes on a board |
| `apiary` | a straw skep hive, one bee, a honey drop |
| `bakery` | a round loaf with three slashes and a curl of steam |
| `coffee` | a copper espresso machine, a cup, steam |
| `varenyky` | a plate with three crescents and a dollop of sour cream |
| `borshch` | a copper pot of red soup, a ladle, steam |
| `kiosk` | a stall with a striped red-and-cream awning and one pie |
| `truck` | a small van with an open serving hatch |
| `sweets` | a glass dome over a layered cake with a cherry |
| `blogger` | a phone on a ring light with a heart bubble |
| `inspector` | a clipboard with two ticks and a round stamp |
| `banquet` | a braided wedding loaf with two ribbons |
| `stove` | two burners with two blue-orange flames |
| `terrace` | a striped parasol over a small round table |
| `recipe` | a handwritten card with a stain and the corner of a flowered kerchief |
| `table` | a round table with a cloche and a small "reserved" tent |
| `star` | a five-point star on a rosette with two ribbon tails |

- **Steam:** two thin white curls rising from the board on the Title and from `bakery`, `coffee`, `borshch` in the card panel (CSS, 4 s loop); off under `prefers-reduced-motion`.
- **Icons** (inline SVG, `Icons.tsx`): menu, close, back, question, die, the four family glyphs (basket, pot, awning, raisin drop). No emoji in the UI.
- `index.html` (given): `lang="uk"`, `theme-color #f6ead7`, `viewport-fit=cover`, `user-scalable=no`. `public/`: `favicon.svg`, `icon.svg` (a butter die showing five), `manifest.webmanifest` as quilt (WS2).
- **Viewport:** copy `platform/viewport.ts`, `wakeLock.ts`, `haptics.ts` from quilt.

## 9. Hub, persistence, reconnect

Copy from quilt and adapt: `server/hub.ts`, `rooms.ts`, `parse.ts`, `store.ts`, `static.ts`, `lanInfo.ts`, `qrcode-terminal.d.ts`, `testkit.ts` and their tests.

- Default port **5251** (`HUB_PORT`); `PORT` env and `--port`; the CLI flags of quilt: `--port --host --dist --data --no-static --no-qr --no-save --code --seed`.
- Banner: `BANNER_TITLE`, urls, QR, `BANNER_HELP`, `BANNER_CODE`, `BANNER_RESTORED`. `/healthz` → `ok`. Static files from `dist/`.
- Persistence: `.rooms/<CODE>.json`, atomic write, debounced 200 ms, flushed on close: `{ v: 1, code, seats: [{ name, token } | null, ...], game: GameState | null, savedAt }`. The saved game **includes the seed**; it never leaves the laptop. On start every valid, fresh file is restored. `plausibleGame`: `v === 1`, `setId === CONTENT.id`, phase `play` or `done`, `seed` and `throws` non-negative integers, two integer purses, every key of `cards[*]` and `supply` is a known card id, every mark is a known id, and `viewFor` does not throw for either seat. Anything else is skipped, never fatal.
- Because the n-th throw depends only on `(seed, n)`, a game restored after a hub restart continues with exactly the dice it would have had.
- Reconnect: `{ code, token }` in `localStorage` `kitchen.session`; backoff and `rejoin` as quilt. A hub restart is the same path.
- **Launcher:** add `{ id: 'kitchen', dir: 'kitchen', name: 'Кубик масла', port: 5251, kind: 'hub' }` to `GAMES` in `hub/launch.mjs`, a row to the table in `hub/README.md` («Кубик масла | 5251 | на двох, кімната 1111, або проти бота»), and a card to `hub/index.html`: `kitchen: { desc: 'Дві кухні через дорогу: кидаєш кубик, картки платять, будуєш ресторан до зірки. Кімната 1111 або проти бота.', tag: 'на двох' }`.

## 10. Project setup

- `package.json` (given): scripts `dev`, `build`, `preview`, `typecheck`, `test`, `test:e2e`, `sim`, `hub`, `lan`. Every script is a plain command chain with `&&` only, so it works from PowerShell. No env-var prefixes, no shell globs, no `rm`.
- Ports: hub **5251**, vite dev **5253** (proxy `/ws` → `ws://localhost:5251`), preview **4253**, e2e **4255** (`E2E_PORT`).
- `playwright.config.ts` (WS3): quilt's file with `E2E_PORT` default 4255, data dir `.rooms-e2e`, the same three projects (`desktop` 1280x800 without `@small`/`@portrait`; `small` 360x640 touch, `@small` only; `portrait` Pixel 7, `@portrait` only) and `webServer.command`: `node -e "require('fs').rmSync('.rooms-e2e',{recursive:true,force:true})" && npx vite build && npx tsx server/hub.ts --port ${PORT} --host 127.0.0.1 --no-qr --data .rooms-e2e --seed 7`.
- `package-lock.json` is committed; the owner runs `npm ci`. Do not add dependencies without a line in `DEVIATIONS.md`. Do not run `playwright install`.
- Windows run: `cd $HOME\YearPercentageBot`, `git pull`, `npm run lan` (all games) or `cd kitchen`, `npm ci`, `npm run lan`; phones open `http://<laptop-ip>:5251/`.

## 11. Test plan

### 11.1 Unit (vitest, `src/**/*.test.ts`)
- `content/cards.test.ts` (WS1): 14 cards, ids unique and equal to the keys of `CARD_TEXT`; 5 upgrades equal to the keys of `MARK_TEXT`, the star last and the dearest, every `follow` below its `cost` and above 0; every card's `nums` are 1..12, consecutive, one or two long; within one family no number is used twice; every family has cards on both sides of 6/7; copies are even; specials have exactly 2 copies; suppliers, stations and lures each have cards on both sides of 6/7; `startCards` exist; every `bankPer` names a family that has cards.
- `engine/engine.test.ts` (given, WS1 extends): every error code of section 5 in the stated order; `markPrice` for all five upgrades in both orders, and the follower price of the star in the last-chance turn; the payout order of 2.4 with a hand-made table where all five steps fire; `short` for lures and fines; the fine counts the opponent's lures; `bankPerMark` with 0 upgrades pays nothing and the tip comes; a re-throw can only happen once and only with the recipe; the dice count may change on a re-throw; no extra turn after an extra turn, after the last-chance turn, or on a one-die throw; the last-chance turn with a re-throw; `log` never exceeds `logMax` and `last` is its tail; `stats` add up (`fromBank + fromThem - spent - what the other took + start = purse`); 300 random-intent games never throw and never produce a negative purse or supply; the input is never mutated.
- `engine/view.test.ts` (WS1): no `seed` key in the view JSON at any step of a full bot game, for both seats; `result` only in `done`; `yourTurn` matches.
- `engine/odds.test.ts` (WS1): `THROWS` sum to 1; `chanceOf` for 7, for [5, 6], for [11, 12]; `expectedDelta` equals the average of `payout` over all throws for three hand-made tables.
- `ai/bots.test.ts` (WS2): both levels return only legal intents along 100 seeded games; deterministic; smart beats greedy in at least 105 of 200 seeded games, seats and the first turn alternating (the measured share is about 60%, BALANCE.md 4).
- `session/localSession.test.ts` (WS2): bot mode plays to `done` with `botDelay: 0`; the bot handles its own re-throw step and extra turns; hot seat follows the turn; save and resume; a damaged save is dropped; `again` starts game 2 with the loser first.
- `game/rollScript.test.ts`, `game/logLines.test.ts` (WS2): the timeline of 4.2 (tumble only for `roll`, `waits` ends after the landing, the gap clamp for 1, 5 and 12 events, total length); the lines of 4.3 for every event kind, `short`, a pair of dice, a re-throw, an extra turn, my own name as `UK.you`.
- `content/uk.test.ts` (WS2): no empty string; every `IntentError` and `RoomError` has a text; `effectText` and `markText` return text for every card and upgrade; every placeholder of `UK.how` is in `howVars`.

### 11.2 Hub (vitest, `server/*.test.ts`, fake sockets)
Adapted from quilt: create/join/rejoin/leave, home code 1111, `room_full`, takeover of a disconnected seat, each seat gets its own `you`, strict `parseFrame`/`parseIntent` (`dice: 3`, a float, extra keys, an unknown mark → `bad_frame`), rate limit; the `state` frames never contain the string `"seed"`; `--seed` makes the dice reproducible; `store`/`restore`: save, atomic write, a game restored mid-turn (in step `decide`) has identical views and the same next throw, corrupt and implausible files are skipped; `static`, `lanInfo`. One test plays a whole game over a real hub (`startHub({ port: 0 })`) with two sockets driven by `chooseIntent`, kills the hub half-way, restarts it on the same data dir and finishes the game.

### 11.3 End-to-end (Playwright, WS3)
`e2e/helpers.ts`: `openPhone(browser, name)`, `dbg(page, fn)`, `seatTwo()` as quilt, with `window.__kitchen`.
- `hub-game.spec.ts`: two contexts; create + join through the room list; both see the same purses and rails; the first four turns by real taps (throw, wait for `anim.idle()`, open the market, select a card, buy; one pass); the rest with `__kitchen.auto()` on whichever page has the turn; both pages reach the result with the same winner; `again` on both starts game 2 with the loser first.
- `throw.spec.ts`: after a throw both pages show the same dice (`data-dice` on the board) and the same log lines; the purses on screen equal `view.coins` once `anim.idle()` resolves; a tap during the timeline skips it; with a seeded hot-seat fixture: the re-throw prompt shows the preview, keep pays, re-throw replaces the dice; a double with the chef's table keeps the turn.
- `market.spec.ts` `@small`: at 360x640 with touch: the sheet opens and scrolls, a tile opens the panel, an unaffordable card shows its reason and a disabled button, buying closes the sheet and the chip appears in my rail; the upgrade sheet builds; Android back closes a sheet without leaving the game.
- `solo.spec.ts`: `/?bot=greedy&debug&seed=3&botdelay=0&fast` to the result with `autoPlay()`; `/?hotseat&debug&fast` to the result; the finale can be skipped; a reload in `done` shows the table at once.
- `reconnect.spec.ts`: mid-game `net.cut(3000)` → banner on both → same state after; page reload → same seat and state, no replayed animation.
- `layout.spec.ts` `@small` and `@portrait`: Title, Lobby, Game (every `?fixture=`), market sheet, tableau sheet, how-to, Result: `scrollWidth <= innerWidth`; at 360x560 the game screen has no vertical scroll and the action bar is fully visible; every visible `button`, `[role=button]`, `input` is at least 44x44.

If no browser is installed, the specs are written and type-checked and reported as not run, with a written manual two-window check.

## 12. Workstreams

The scaffold is already in the repo with this plan (`package.json`, `package-lock.json`, tsconfigs, `vite.config.ts`, `.gitignore`, `index.html`, the placeholder `src/main.tsx`): `npm ci`, `npm run typecheck`, `npm test`, `npm run build` and `npm run sim` pass on this branch. So **WS1 and WS2 start at the same time from this branch** and touch disjoint files; **WS3 starts when both are merged.** Nobody edits the given content files (`cards.ts`, `uk.ts`, `types.ts`); see the note at the top.

### WS1. Hub and online session
Owns: `server/**`, `src/session/socket.ts`, `src/session/onlineSession.ts`, `src/session/fakeSocket.ts` and their tests, `src/content/cards.test.ts`, the additions to `src/engine/engine.test.ts`, `src/engine/view.test.ts`, `src/engine/odds.test.ts`, and the lines outside the folder: `hub/launch.mjs`, `hub/README.md`, `hub/index.html` (section 9).
Done when:
- `npm ci`, `npm run typecheck`, `npm test` pass; the tests of 11.2 and the content/engine part of 11.1 exist and pass;
- `npm run hub` starts on 5251 and prints the banner with the code 1111;
- the two-socket whole-game test with a hub restart passes; no `state` frame contains the seed;
- `node hub/launch.mjs --only kitchen` (from the repo root) starts the hub and the picker lists «Кубик масла»;
- any engine bug found is fixed with a test and listed in `docs/DEVIATIONS.md`.

### WS2. UI, local session, bot seat
Owns: `index.html`, `public/**`, `src/main.tsx`, `src/App.tsx`, `src/state/**`, `src/game/**`, `src/platform/**`, `src/ui/**`, `src/styles/**`, `src/session/localSession.ts` and its test, `src/ai/bots.test.ts`, `src/content/uk.test.ts`.
Develops against `LocalSession` and the fixtures; loads `onlineSession` through a dynamic import in `sessionHost.ts` (as quilt) so the build does not wait for WS1; until WS1 is merged the online buttons may fail gracefully.
Done when:
- every screen and sheet of section 3 exists with the test ids named there (`title-screen`, `lobby-screen`, `game-screen`, `result-screen`, `rail-<seat>`, `purse-<seat>`, `mark-<id>`, `board` with `data-dice`, `log-line`, `turn-text`, `btn-roll`, `btn-roll-1`, `btn-roll-2`, `btn-keep`, `btn-rethrow`, `btn-rethrow-1`, `btn-rethrow-2`, `btn-market`, `btn-pass`, `market-sheet`, `card-<id>`, `card-panel`, `btn-buy`, `mark-sheet`, `btn-build`, `tableau-sheet`, `log-sheet`, `howto-sheet`, `btn-menu`, `btn-skip`, `btn-again`, `btn-title`, `net-banner`, `toast`, plus the Title ids of 3.1);
- a throw is shown exactly as section 4: the same tumble on both views, the lit column, chips pulsing in engine order, coin flights, display purses that end equal to `view.coins`, log lines; skipping works; reduced motion works;
- a bot game (both levels) and a hot-seat game are playable from the Title to the result and a rematch, by touch only, with no horizontal scroll and no vertical scroll on the game screen at 360x560;
- the re-throw prompt, the extra turn and the last-chance turn each read clearly (checked with the fixtures);
- `window.__kitchen` works as 8.2; every string comes from `uk.ts`; every card and upgrade has its picture;
- `npm run typecheck`, `npm test`, `npm run build` pass; the tests of 11.1 owned by WS2 exist and pass; the build loads nothing from the network except `/ws`.

### WS3. Integration, e2e, README
Owns: `e2e/**`, `playwright.config.ts`, `README.md`, `docs/DEVIATIONS.md`, `docs/screens/**`. May fix bugs in any file of `kitchen/`.
Done when:
- `npm run typecheck`, `npm test`, `npm run build` pass; `npm run test:e2e` passes, or is reported as not runnable for lack of browsers together with a written manual two-window check;
- `npm run lan` serves the game on 5251 and two browser windows finish a game, including one hub restart and one page reload in the middle;
- `README.md`: Ukrainian part first (how to start on Windows, how to join, the rules in ten lines, the two bots), a short English dev section (scripts, ports, `?debug`, `npm run sim`);
- screenshots of every screen at 360x640 are in `docs/screens/`.

## 13. Decisions that are closed

- Two players only. No spectators, no accounts, no sound, no chat, no timer. Nothing leaves the LAN.
- A fixed open supply, not a rotating market (BALANCE.md 2). No ready step, no options, one ruleset.
- One purchase per turn. Nothing is sold, swapped or closed down. The only coins that move between players are lures and the inspector's fine, and both stop at an empty purse.
- The dice are thrown by the hub (or by the local session). The client never rolls and never knows the seed.
- A throw is final once paid. The only second chance is «Бабусин рецепт», once per turn.
- At most one extra turn in a row.
- The first-turn advantage is answered by the last-chance turn and the follower prices; the purses start equal. The catch-up rules are the follower prices and tips; there is no other handicap.
- No undo after a purchase; a pass with money in hand asks once.
- The bots run in the browser only.
- The copy addresses the player as «ти», neutrally; the opponent is «суперник».
