# «Яйце-райце» — build plan

A token-collecting engine builder for two phones and one laptop hub. Two folk masters paint pysanky at a fair: they collect jars of dye, paint eggs that make later eggs cheaper, and win over the fair's notable visitors. About 20 minutes.

The genre is the token-collecting engine builder (take tokens, buy cards that give permanent discounts, patrons come by themselves). The mechanics are the genre's; **everything else is our own**: name, theme, look, the 65 pysanky, their costs and points, the 8 patrons, the three-card rows, the target of 20 and the tie rule. Builders must not "fix" the content towards any published game.

Already in the repo (written and tested with this plan, treat as given):

| File | What |
|---|---|
| `src/shared/types.ts` | the contract: content types, `GameState`, `Intent`, `GameView`, `Price`, `Result` |
| `src/shared/wire.ts`, `session.ts`, `constants.ts`, `rng.ts` | wire frames, the `Session` interface, ports and storage keys, the seeded generator |
| `src/content/cards.ts` | `RULES`, `MOTIFS` (13 families), `CARDS` (65), `PATRONS` (8). Balanced; see `docs/BALANCE.md` |
| `src/content/uk.ts` | every UI string, card and patron names, `fmt`, `plural`, `cardName`, `errorText`, hub banner lines |
| `src/engine/cost.ts` | `priceOf`, `discountsOf`, `tokenCount`: the price of a card for a player |
| `src/engine/engine.ts` | `newGame`, `applyIntent`, `legalIntents`, `priceFor`, `visitingPatron`, `pointsOf`, `scoreOf`, `resultOf` |
| `src/engine/view.ts` | `viewFor`: hides the decks and the other seat's blind reserves |
| `src/ai/bot.ts` | `chooseIntent(content, view, level)`: the greedy and the strong bot; `randomIntent` |
| `src/engine/engine.test.ts` | 21 reference tests (extend, do not delete) |
| `scripts/balance.ts`, `scripts/trace.ts` | the balance sim and a one-game trace |
| `package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.ts`, `.gitignore` | project setup with the right ports |
| `index.html`, `src/main.tsx` | placeholders so the build passes; step 0 replaces them |

**Builders do not change rules, numbers or copy.** `cards.ts` and `uk.ts` are final. If something looks wrong, write it into `docs/DEVIATIONS.md` and tell the owner instead of rewording or retuning. A bug in the given engine or bot may be fixed, with a test and a line in `DEVIATIONS.md`.

`quilt/` is the reference for everything technical (hub, rooms, persistence, reconnect, lobby, code 1111, debug API, local session with a bot seat and hot seat, e2e helpers, staged reveal). `swamp/` is the reference for a view that hides something (`deckLeft`) and for toasts derived from two views (`src/game/diff.ts`). Copy and adapt files; never import across packages and never modify the other games.

---

## 1. Pillars

1. **One small decision per turn, one long plan per game.** Take dye, put a pysanka aside, or paint one. Every pysanka makes the next ones cheaper; the visitors tell you which colours to chase.
2. **The pysanky are the game's face.** Every card is a procedurally drawn egg whose colours are its own cost: you can read a card by looking at the egg. Nothing on the table is a grey rectangle with numbers.
3. **Before you pay, you see the bill.** A tap on a card shows what it costs you after discounts, what wax would cover, what is missing and what stays in your hand. Nothing is sent until the confirm button.
4. **Almost everything is open.** Tokens, pysanky, visitors and the three rows are public. The only secret is a pysanka taken blind from a stack.
5. **Colour is never the only signal.** Each dye has a sign (sun, diamond, leaf, drop, cross; wax is a honeycomb) that goes wherever the colour goes.
6. **Server-authoritative.** The hub runs the pure engine and sends each seat its view. The same engine runs in the browser for the bot and one-phone modes.

## 2. Rules (exact)

All numbers come from `RULES`, `MOTIFS` and `PATRONS` in `src/content/cards.ts`. The engine is the source of truth; this section describes it.

### 2.1 Things
- **Dyes (барвники):** five colours, in this order everywhere: yellow, red, green, blue, black (the order a pysanka is dyed in, light to dark). **5 jars of each.**
- **Wax (віск):** the wild token, **4** in the game. It replaces any dye when paying. It is only obtained by putting a pysanka aside.
- **Pysanky (cards):** 65, in three tiers: 30 «буденні» (tier 1), 20 «святкові» (tier 2), 15 «виставкові» (tier 3). Each has a colour (the permanent discount it gives), 0-5 renown and a cost in dyes. List in 2.9.
- **Rows:** each tier has a face-down stack and **3** face-up pysanky. Row slots are fixed: a taken pysanka is replaced in the same slot from the top of its stack; when the stack is empty the slot stays empty.
- **Visitors (гості, the patrons):** 8 exist, **3** are drawn for a game. List in 2.10.
- **Renown (слава):** the points. **20** starts the last round.
- **Basket (кошик):** a player's reserve, at most **3** pysanky.
- **Hand:** a player may hold at most **10** tokens (dyes and wax together) at the end of a turn.

### 2.2 A turn: exactly one of four actions
**A. Take dye (`take`).** Either 1-3 jars of **different** colours, or **2 jars of one colour** if the bank holds at least **4** of that colour before taking. Taking fewer than three different is allowed (it matters when the hand is nearly full or the bank is nearly empty). Wax cannot be taken this way.

**B. Put a pysanka aside (`reserve` / `draw`).** Take one face-up pysanka (`reserve`) or the top pysanka of a stack without looking (`draw`) into your basket, and take 1 wax if the bank has any. The basket holds 3; with a full basket this action is not available. A basket pysanka is yours alone: only you can paint it. A face-up pysanka stays visible to the opponent; a blind one is hidden from the opponent until it is painted.

**C. Paint a pysanka (`buy`).** A face-up pysanka or one from your basket. You pay its cost minus one jar per pysanka of that colour you already have. The engine chooses the payment: **dyes first, wax only for what is missing** (`priceOf`). Paid tokens return to the bank. The pysanka goes to your table and counts as a permanent discount of its colour and as its renown.

**D. Pass (`pass`).** Only when nothing else is legal (no dye in the bank, the basket is full or nothing can be put aside, nothing can be paid). If both players pass one after the other, the game ends at once.

### 2.3 Too many jars
If the action leaves more than 10 tokens in the hand, the turn does not end: `pending` = the excess, and the same player must give back exactly that many tokens of their choice (`discard`), wax included, tokens just taken included. Then the turn ends.

### 2.4 Visitors
At the end of each of your turns (after the discard, if any): if a visitor still at the fair sees at least as many of your pysanky of each colour as they wish for, they come to you and stay for the rest of the game. **One visitor a turn**: the one worth more renown; among equals the leftmost of `state.patrons`. A second one whose wishes are met comes at the end of your next turn (unless the opponent wins them first). It is automatic and cannot be refused.

### 2.5 Price (`src/engine/cost.ts`)
For each colour: `discount = min(cost, my pysanky of that colour)`, `rest = cost - discount`, `pay = min(rest, my jars)`, the remainder is covered by wax; what wax cannot cover is `missing`. `affordable` when nothing is missing. The UI uses the same function for its preview, so the preview always equals what the engine charges.

### 2.6 End and winner
- When a player ends a turn with **20 or more renown**, the last round starts (`lastRound`). The round is played to its end so that both have had the same number of turns: if the first mover reached 20, the second mover gets one more turn; if the second mover reached 20, the game ends at once.
- More renown wins. **Equal renown: the player who moved second in this game wins** (`RULES.tie = 'second'`). There are no draws.

### 2.7 Start and rematch
- The hub picks a random 32-bit seed. The seed shuffles the three stacks, draws the three visitors and flips the coin for who moves first. Both start with nothing.
- Rematch («Ще один ярмарок», both players agree): new seed, new deal, **the loser moves first**.

### 2.8 Why these numbers (short; details in `docs/BALANCE.md`)
- **5 jars a colour, 4 wax:** with two players a pile of 5 lets one player take a pair once before the other must give some back; hoarding a colour is possible but costs the hand limit. 4 wax is enough to break any dye blockade and too little to live on.
- **Rows of 3** (9 face-up pysanky plus three stacks to draw from) instead of the genre's usual four: the cards stay 93 px wide on a 360 px phone with the stack beside them, and a smaller market makes the basket matter. The sim sees no balance difference between 3 and 4.
- **3 visitors of 8, worth 3-4:** with a target of 20 about two of the three find a master, and a bot that ignores them loses 54:46 to the one that plans for them. With a lower target (15-18) they did not matter.
- **Target 20:** 25 turns each for the bots, about 18 minutes at 22 s a turn.
- **First mover:** the equal number of turns leaves the first mover about 53.5%. Giving ties to the second mover brings it to 51.3% (strong bots) and 52.2% (greedy bots). A token of handicap was far too much (one jar less on the first turn: 43%).

### 2.9 The pysanky
Thirteen motif families. Each family exists **once in every colour**, so the five colours are equal by construction. The cost is written relative to the pysanka's own colour on the dye ring **yellow → red → green → blue → black → yellow**: `+1` is the next colour on the ring, `own` is its own colour.

| Family (id, letter) | Name | Tier | Renown | Cost on the ring | Jars | Example: the red one costs |
|---|---|---|---|---|---|---|
| krapanka `k` | Крапанка | 1 | 0 | +1: 1, +2: 1, +3: 1 | 3 | 1 green, 1 blue, 1 black |
| drabynka `d` | Драбинка | 1 | 0 | +2: 1, +4: 2 | 3 | 1 blue, 2 yellow |
| sosonka `s` | Сосонка | 1 | 0 | +3: 3 | 3 | 3 black |
| hrabelky `h` | Грабельки | 1 | 0 | +1: 2, +4: 2 | 4 | 2 green, 2 yellow |
| kolosky `o` | Колоски | 1 | 0 | +1: 1, +2: 1, +3: 1, +4: 1 | 4 | 1 green, 1 blue, 1 black, 1 yellow |
| khvyli `v` | Хвилі | 1 | 1 | +3: 4 | 4 | 4 black |
| klyntsi `c` | Сорок клинців | 2 | 1 | +1: 2, +2: 2, +3: 2 | 6 | 2 green, 2 blue, 2 black |
| rizhky `r` | Баранячі ріжки | 2 | 2 | own: 2, +1: 2, +4: 3 | 7 | 2 red, 2 green, 3 yellow |
| bezkonechnyk `b` | Безконечник | 2 | 2 | +1: 1, +2: 4 | 5 | 1 green, 4 blue |
| ruzha `u` | Ружа | 2 | 3 | +3: 5, +4: 2 | 7 | 5 black, 2 yellow |
| sontse `n` | Сонце | 3 | 3 | +1: 4, +2: 3, +3: 3 | 10 | 4 green, 3 blue, 3 black |
| derevo `t` | Дерево життя | 3 | 4 | own: 2, +3: 2, +4: 5 | 9 | 2 red, 2 black, 5 yellow |
| berehynia `g` | Берегиня | 3 | 5 | own: 3, +2: 6 | 9 | 3 red, 6 blue |

Card id = `<letter>-<colour>`, e.g. `s-green`. The card's name on screen is `cardName(motif, color)`: «Сосонка · зелена». The full list of 65 is in the appendix (section 17).

Total renown on cards: 5 x (1 + 1 + 2 + 2 + 3 + 3 + 4 + 5) = 105. Every colour is asked for 65 jars in total.

### 2.10 The visitors

| id | Name | Renown | Wishes (pysanky of a colour) |
|---|---|---|---|
| panas | Дід Панас, пасічник | 3 | 3 yellow, 3 red |
| odarka | Тітка Одарка, перекупка | 3 | 3 green, 3 blue |
| chubarka | Курка Чубарка, постачальниця | 3 | 3 black, 3 yellow |
| paraska | Баба Параска, та, що все знає | 4 | 3 red, 3 green, 2 black |
| zenon | Пан Зенон, колекціонер зі Львова | 4 | 3 blue, 3 black, 2 red |
| solomiya | Соломійка, блогерка | 4 | 3 yellow, 3 green, 2 blue |
| tymish | Пан Тиміш, голова ярмарку | 4 | 4 red, 2 blue, 2 yellow |
| jacqueline | Мадам Жаклін, туристка | 4 | 2 of every colour |

Names, roles and one joke each: `PATRON_UK` in `uk.ts`. All eight are invented characters.

## 3. Screens and flows

Portrait only, 360x640 minimum, designed so that the game screen fits in 360x560 (Chrome with the address bar). No page scroll on the game screen; `100dvh`. No horizontal scroll anywhere. Every tappable thing is at least 44x44 px. Routing is by state: no session → Title; seated alone → Lobby; `view.phase === 'play'` → Game; `'done'` → Result.

### 3.1 Title (`data-testid="title-screen"`)
```
+----------------------------------+
|        (three pysanky)           |
|          ЯЙЦЕ-РАЙЦЕ              |
|   Писанковий ярмарок на двох     |
|  Двоє майстрів, п'ять барв…      |
|  Твоє ім'я                       |
|  [ Оля_________________ ]        |
|  [    Нова гра на двох      ]    |
|  Ігри в цій мережі               |
|  [ Гра 1111 · Андрій чекає   > ] |
|  Код гри [ 1111 ] [Приєднатися]  |
|  Гра з ботом                     |
|  [ Малий Івась · малює, що…  ]   |
|  [ Бабця Ганна · знає всіх…  ]   |
|  [ Удвох на одному телефоні  ]   |
|  [Як грати]                      |
+----------------------------------+
```
Exactly as quilt's Title: the socket opens when the screen mounts; open rooms come from `rooms` frames; without a hub the online part shows `UK.offline` and the local buttons still work. A saved online session (`pysanky.session`) is rejoined automatically; a saved local game (`pysanky.local`) shows `btnResume`. Name: max 16 characters, `pysanky.name`, default `UK.defaultName`. `?room=1111` prefills the code. The how-to opens by itself once per device (`pysanky.howto`). Hot seat is a normal button here (it is a real mode in this game). The three pysanky of the logo are `<Pysanka>` of `g-red`, `n-yellow`, `t-blue` at 64 px.

### 3.2 Lobby (`lobby-screen`)
Seated, the second seat empty: the code in big digits, `UK.lobbyWaiting`, `btnLeave`. When the second player sits down the hub creates the game and both phones go straight to the Game screen (no ready step).

### 3.3 Game (`game-screen`)
```
+------------------------------------+ y
| ТВІЙ ХІД      Оля 12 : 9 Андрій /20|   0  top bar 32: turn chip, renown of both, target
|------------------------------------|
| Андрій ★9  ●2¹ ◆1 ▲3² ♦0 ✚1¹ ⬡1 🧺2>|  36  opponent strip 44: discounts (big) with jars
|------------------------------------|      (small) per colour, wax, basket; tap = sheet
| [Панас ★3 ] [Жаклін ★4] [Зенон ★4 ]|  84  visitors 48: three chips 112x48,
| [ 3● 3◆   ] [2●◆▲♦✚  ] [3♦3✚2◆   ]|      portrait, renown, wishes
|------------------------------------|
| [III] [ egg ★5] [ egg ★3] [ egg ★4]| 136  tier 3: stack 52 wide + three cards 93 wide,
| [ 12] [ 3◆ 6♦ ] [4▲3♦3✚ ] [2●2♦5✚ ]|      row height cardH = 80 at 360x560
| [II ] [ egg ★2] [ egg ★1] [ egg ★3]| 220  tier 2
| [ 17] [ 1▲ 4♦ ] [2▲2♦2✚ ] [5✚ 2●  ]|
| [ I ] [ egg   ] [ egg ★1] [ egg   ]| 304  tier 1
| [ 27] [1▲1♦1✚ ] [ 4✚    ] [2▲ 2●  ]|
|------------------------------------|
|   (●5) (◆4) (▲5) (♦3) (✚5)   (⬡4)  | 388  bank 50: five jars 44x44 with the count, wax
|------------------------------------|
| ●2¹ ◆1 ▲0² ♦1 ✚0¹ ⬡0 | 7/10 |🧺[e][e][ ]| 442  my table 62: my discounts and jars,
|------------------------------------|      hand count, basket (one button)
| Торкнися трьох різних барв…  [≡][?]| 508  action bar 50
+------------------------------------+ 558
```
(The glyphs stand for the dye signs: ● sun, ◆ diamond, ▲ leaf, ♦ drop, ✚ cross, ⬡ honeycomb. The UI uses the SVG icons of 10.3, never emoji or font glyphs.)

Vertical budget: top bar 32, opponent strip 44, visitors 48, three card rows `3 x cardH`, bank 50, my table 62, action bar 50, eight gaps of 4. `cardH = clamp(74, floor((H - 318) / 3), 112)` where `H` is the visual viewport height: 80 at 360x560, 107 at 360x640, 112 on a Pixel 7. Horizontal: side padding 8, stack cell 52, gaps 4, three cards of `floor((W - 16 - 52 - 12) / 3)` = 93 at 360. Tier 3 is the top row.

- **Top bar** (`top-bar`): the chip `turnYours` / `turnTheirs` / `turnBot` / `turnDiscard`; when `lastRound`, a second chip `lastRoundChip`. Right: both renown numbers with the names and `/20`. The leader's number is bold.
- **Opponent strip** (`opp-strip`, one button): name, a star with renown, five cells in dye order, each the dye sign with the number of pysanky (16 px bold) and the number of jars as a small raised number (omitted when 0), then wax, then the basket icon with its count. A blind basket pysanka shows as a face-down mini card. Opens the opponent sheet (3.5).
- **Visitors** (`patrons`; chips `patron-<id>`): three chips. Each: the portrait icon (10.4), a star with the renown, and the wishes as dye signs with numbers; a wish I already meet gets a small tick. A visitor who has gone to a master stays in place, dimmed, with the owner's name initial as a badge (`patronYours` / `patronTheirs` in the sheet). Tap opens the visitor sheet.
- **Rows** (`row-1`..`row-3`): the stack cell (`deck-<tier>`): a face-down card back with the tier's Roman numeral and the number left; empty stack: dashed outline, `deckEmpty`, not tappable. Then the three slots (`slot-<tier>-<i>`; a card inside is `card-<id>`).
- **Card** (93 x cardH): the egg on the left (`<Pysanka size={cardH - 28}>`, about 40x52), top right the renown as a star badge with the number (nothing for 0), under it the bonus jar (20 px, the dye sign), and a bottom strip 20 px high with the cost: one pip per colour needed, each the dye sign on its colour with the number. Pips whose cost is fully covered by my discounts are drawn hollow. Border: gold and 2 px when I can pay for it now (`priceOf(...).affordable`), otherwise 1 px; when I cannot, a tag in the bottom-left corner of the egg says `tagMissing` with `price.short`. The affordability marks show on both players' turns (they are about me).
- **Bank** (`bank`; `bank-<colour>`, `bank-wax`): five jars 44x44 with the number left, then a gap, then the wax with its number. An empty jar is drawn empty and dimmed. Tapping jars builds a take (section 4.1). Tapping the wax shows the toast `toastWaxOnly`.
- **My table** (`my-table`): five cells in dye order with my pysanky count (big, on a mini egg of that colour) and my jars (a jar icon with the number), my wax, then `n/10` (`tokensAria`), then the basket (`basket`, one button 100x54) showing up to three mini cards (30x40) or `basketEmpty`. The basket opens the basket sheet.
- **Action bar** (`action-bar`): on my turn with nothing picked: the hint `takeHint`; with a pick: section 4.1. On the opponent's turn: `waitTheirTurn`. Always on the right: `btn-log` (≡) and `btn-help` (?), 44x44 each. When only a pass is legal (`canOnlyPass`, see 5.3): a panel above the action bar shows `passText`, and the bar holds the button `btn-pass` (`btnPass`), which sends `{ t: 'pass' }`.

### 3.4 Result (`result-screen`), phase `done`
The staged reveal of section 12, then:
```
+----------------------------------+
|        Перемагає Оля!            |
|   Оля                 Андрій     |
|   Яйце-райце!         Добрий…    |   master's title by renown band
|  [eggs by colour]  [eggs by col] |   every painted pysanka, 22 px eggs in 5 columns
|  [Жаклін][Панас]   [Зенон]       |   visitors
|  Слава з писанок   14     13     |
|  Слава від гостей   7      4     |
|  Разом             21     17     |
|  12 писанок · гостей: 2 · 25 ходів
|  Ярмаркували 19 хв               |
|  [     Ще один ярмарок      ]    |
|  [        На головну        ]    |
+----------------------------------+
```
`btn-again`, `btn-title`. After my «Ще один ярмарок» the button shows `btnAgainWait`; the other phone shows `againPartner`. In bot and hot-seat modes one tap restarts. In `done` the view shows everything, including what was in the baskets.

### 3.5 Sheets
Sheets slide up over the game (200 ms) and close on the button, on the backdrop and on the Android back gesture. Test ids in brackets.
- **Card sheet** (`card-sheet`): section 4.2.
- **Stack sheet** (`deck-sheet`): `drawTitle`, `drawText`, the button `btn-draw` (`btnDraw`, or `btnDrawNoWax` when the bank has no wax). Disabled with the reason when it is not my turn (`notYourTurnCard`) or the basket is full (`reserveFull`).
- **Basket sheet** (`basket-sheet`): my basket pysanky as full cards side by side; tapping one opens its card sheet.
- **Visitor sheet** (`patron-sheet`): portrait at 96 px, name, role, joke, renown, `patronNeedLine`, the wishes as a row of pips with, under each, my count and the opponent's count; then `patronProgress` (how many pysanky I still lack) or `patronReady`.
- **Opponent sheet** (`opp-sheet`): `oppTitle`; renown; jars and wax; pysanky as eggs in five columns by colour; the basket: face-up cards, and for a blind one a card back with the tier numeral and `oppHidden`; visitors.
- **Log sheet** (`log-sheet`): section 4.5.
- **How to play** (`howto-sheet`): `UK.how` as eight short cards and `UK.howTip`.
- **Discard sheet** (`discard-sheet`): section 4.3. Cannot be closed.
- **Leave** confirm: `leaveConfirm` (online) or `leaveConfirmLocal`. Reached from the how-to sheet's footer and from the Android back gesture on the game screen.

### 3.6 Connection states
As quilt: `connecting` on the Title; a thin banner `reconnecting` over the game while the socket is down (the screen stays, input is disabled); `offline` after 15 s with no hub; `partnerAway` / `partnerBack` toasts. A pick in progress survives a reconnect; it is dropped only if it is no longer legal.

## 4. Interactions (exact)

All of this is local UI state in the store. Nothing reaches the session before a confirm button.

### 4.1 Taking dye: tap jars, then confirm
State: `pick: Color[]` (empty = nothing picked). Only on my turn with `pending === 0`. The pure function `tapJar(pick, colour, bank, rules)` in `src/game/take.ts` returns the new pick or a refusal:
1. `pick` is `[c]` (only this colour) and the bank has at least 4 of `c` → `[c, c]` (a pair).
2. `pick` is `[c]` and the bank has fewer than 4 → `[]`, toast `toastPairLow`.
3. `pick` is `[c, c]` → `[]`.
4. `c` is in `pick` (with others) → remove it.
5. the bank has none of `c` → refuse, toast `toastBankEmpty`.
6. `pick` is a pair of another colour, or already has 3 colours → refuse, toast `toastTakeFull`.
7. otherwise → append `c`.

While `pick` is not empty: the picked jars lift (translateY -6 px) and show a small `+1` / `+2` badge; the action bar shows the picked jars as chips, `btn-take` (`btnTakeN`, gold, 44 px high) and `btn-clear` (`btnClear`). If `my tokens + pick.length > 10` the bar also shows `takeOverLimit`. `btn-take` sends `{ t: 'take', colors: pick }` and clears the pick. Opening any sheet keeps the pick; buying or reserving clears it.

### 4.2 The card sheet: the bill before you pay
Tapping a face-up card, a basket card or (from the basket sheet) a reserved card opens it. Contents, top to bottom:
```
+------------------------------------+
|  (egg, 150 px)   Сосонка · зелена  |
|                  Вічнозелена гіл…  |   MOTIF_UK[motif].about
|                  Дає назавжди (▲)  |
|                  ★ 0               |
|  Коштує      ♦3                    |   the full cost
|  Заплатиш    ♦2          (1 писанкою) |   pay per colour; cardDiscount
|  Воском: 1                         |   only when price.pay.wax > 0
|  У руках лишиться: 4               |
|  Ця писанка приведе гостя: Тітка…  |   only when true
| [ У кошик + віск ] [ Розписати · 3 ]|
+------------------------------------+
```
- All numbers come from `priceOf(card, me.discounts, me.tokens)`: `Коштує` = `card.cost`; `Заплатиш` = `price.pay` (dyes and wax as pips), or `cardFree` when it is all zero; `cardDiscount` with the sum of `price.discount` when it is above 0; `cardAfter` = `me.tokenCount - sum(price.pay)`.
- Not affordable: instead of `cardAfter` the line `cardMissing` with `price.missing` as pips, and `btn-buy` is disabled.
- `cardBringsPatron`: shown when, with this pysanka added to my discounts, a visitor at the fair has all wishes met and does not have them met now. `cardWins`: shown when `me.points + card.points (+ that visitor's renown) >= target`.
- `btn-buy` reads `btnBuyFor` with the number of tokens that leave the hand (`btnBuy` when free). It sends `{ t: 'buy', card }`.
- `btn-reserve` (face-up cards only): `btnReserveWax`, or `btnReserve` when the bank has no wax (then the line `noWaxLeft` is shown). Disabled with `reserveFull` when my basket holds 3. It sends `{ t: 'reserve', card }`.
- Not my turn: both buttons are disabled and `notYourTurnCard` is shown; the bill is still shown (pricing while waiting is the point).
- After a confirmed buy or reserve the sheet closes at once. The card flies to my table / basket (300 ms); the next `state` frame is the truth. On `rejected` the error toast is shown.
- There is no undo after a confirm.

### 4.3 Giving back down to ten
When `view.yourTurn && view.pending > 0` the discard sheet opens by itself and cannot be dismissed. It shows `discardText` and my six token kinds as jars 52x52 with their counts. A tap on a jar moves one token to the «повертаю» tray under it; a tap on a token in the tray moves it back. `discardLeft` counts down. `btn-discard` is enabled when exactly `pending` tokens are in the tray and sends `{ t: 'discard', tokens }`. After a blind draw the drawn pysanka is shown above the jars (I can see what I drew before I choose). On the other phone the top bar chip reads `turnTheirs` and the action bar `discardWaitTheirs`.

### 4.4 «What changed» after the opponent's turn
Pure function in `src/game/changes.ts` (tested):
```ts
export interface Changes {
  entries: LogEntry[];                                   // the other seat's entries since I last acted, oldest first
  slots: { tier: Tier; slot: number; card: CardId }[];   // slots that received a new card (a refill)
  bank: Partial<Record<Token, number>>;                  // net change of the bank, non-zero only
  theirCard: CardId | null;                              // the pysanka they painted
  theirPatron: PatronId | null;
}
export function changesSince(view: GameView, sinceSeq: number): Changes;
```
`sinceSeq` is the store's `seenSeq`: set to `view.seq` every time a view arrives in which it is **not** my turn (so it ends at the last entry of my own turn). When a view arrives in which it **is** my turn and `view.seq > seenSeq`, the UI shows the changes:
- every slot in `slots` gets a gold ring that pulses twice and a small ribbon `changedNew`;
- every bank jar in `bank` shows a badge `+n` / `-n` for the same time;
- the opponent strip flashes and the cell of `theirCard`'s colour bumps (scale 1.2 → 1);
- the action bar shows, instead of the hint, the last of `entries` as a sentence (the log formatter of 4.5) for 6 s;
- one toast `toastYourTurn` and `navigator.vibrate(30)`; visitor and last-round toasts as listed in 9.3.
The marks stay for 6 s or until my first tap on a jar or a card, whichever is first. Under `prefers-reduced-motion` the ring does not pulse. In hot seat the same runs for the player who receives the phone.

### 4.5 The log
`log-sheet`: `view.log` newest first (the view keeps the last 40 entries), grouped by turn: a small header `logTurn` with the actor's name, then one line per entry made by `formatEntry(entry, names, you)` in `src/game/logText.tsx` (returns React nodes: text from `uk.ts` plus inline jar and wax icons):
- `take` → `logTake` + the jars as icons;
- `reserve` from a row → `logReserve` / `logReserveWax` with `cardName`; from a stack → `logDraw` / `logDrawWax` with `UK.tierNames`; for my own blind draw `logDrawYou` is appended;
- `buy` → `logBuy` / `logBuyBasket`, then `logBuyPoints` when the card has renown, then `logPaid` + the paid tokens as icons (`logPaidNothing` when free); when `refill` is not null a second, dimmer line `logRefill`;
- `discard` → `logDiscard` + icons; `patron` → `logPatron`; `last` → `logLast`; `pass` → `logPass`.
Card names in the log are tappable only if the card is still on the table (opens its card sheet).

### 4.6 Hot seat and the blind pysanka
The only hidden thing in the game is a pysanka drawn blind from a stack: its owner knows it, the opponent does not. In hot seat both players look at the same screen, so:
- the session always shows the view of the player to move (as quilt), and a strip above the action bar says `hotseatBanner`;
- **every blind pysanka in a basket is drawn face down for whoever is looking**, the owner's included: on the table, in the basket sheet and in the discard sheet;
- the owner looks at it by **pressing and holding** it in the basket sheet (`hotseatPeek`): the face shows while the finger is down and for no longer. The first time, the toast `hotseatPeekHint` explains it (`pysanky.peek`);
- after a blind draw the toast is `hotseatDrawn` instead of `toastDrawn`, and the card sheet of a face-down pysanka shows the back, the tier, a hold-to-peek area and `btn-buy`; the bill is shown only while peeking; `btn-buy` is enabled whenever the engine would accept it (the UI knows the price, it just does not print it);
- no hand-over curtain between turns: everything else is public, and a curtain 50 times a game is worse than a trust rule the players already know from the table.
A blind pysanka becomes public the moment it is painted.

## 5. State model and engine

Types: `src/shared/types.ts` (given). The engine is pure; `applyIntent` never mutates its input.

```ts
// src/engine/engine.ts (given)
export const CONTENT: Content;                       // { rules: RULES, cards: CARDS, patrons: PATRONS }
export function newGame(c: Content, seed: number, opts?: { first?: Seat; game?: number; now?: number }): GameState;
export function applyIntent(c: Content, s: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome;
export function legalIntents(c: Content, s: GameState): Intent[];   // everything but discards; empty = only `pass`
export function priceFor(c: Content, s: GameState, seat: Seat, card: CardId): Price;
export function visitingPatron(c: Content, s: GameState, seat: Seat): PatronId | null;
export function pointsOf(c: Content, p: PlayerState): number;
export function scoreOf(c: Content, s: GameState, seat: Seat): SeatScore;
export function resultOf(c: Content, s: GameState): Result;
// src/engine/cost.ts (given)
export function priceOf(card: CardDef, discounts: ColorCount, tokens: TokenCount): Price;
// src/engine/view.ts (given)
export function viewFor(c: Content, s: GameState, seat: Seat): GameView;
```

### 5.1 State
`GameState` (see `types.ts`): `decks[tier-1]` face-down ids with index 0 on top; `rows[tier-1][slot]` an id or `null`; `bank`; `patrons` still at the fair; two `PlayerState` (`tokens`, `cards` in buying order, `reserved` with the `blind` flag, `patrons`, `turns`); `first`, `turn`, `pending` (tokens to give back), `lastRound`, `log` (the newest 40 `LogEntry`), `seq` (entries ever written), `again`, `startedAt`, `finishedAt`. Tokens are conserved: bank + both hands = 5 per dye and 4 wax, always. Cards are conserved: every id is in exactly one of the stacks, the rows, a table or a basket.

### 5.2 Intents

| Intent | Phase | Checks, in order | Effect |
|---|---|---|---|
| `take` | play | `turn === seat` else `not_your_turn`; `pending === 0` else `discard_first`; 1-3 known colours, all different or exactly two equal, else `bad_take`; every colour is in the bank else `bank_empty`; a pair needs at least 4 in the bank else `pair_low` | 2.2 A, then 2.3 / end of turn |
| `reserve` | play | `not_your_turn`; `discard_first`; the card is face up else `no_card`; fewer than 3 in the basket else `reserve_full` | 2.2 B, refill the slot, then 2.3 / end of turn |
| `draw` | play | `not_your_turn`; `discard_first`; tier 1-3 with a non-empty stack else `no_card`; `reserve_full` | 2.2 B with `blind: true` |
| `buy` | play | `not_your_turn`; `discard_first`; the card is face up or in **my** basket else `no_card`; `priceOf(...).affordable` else `cannot_pay` | 2.2 C, refill the slot, end of turn |
| `discard` | play | `not_your_turn`; `pending > 0`, exactly `pending` tokens, all of them in my hand, else `no_discard` | tokens to the bank, end of turn |
| `pass` | play | `not_your_turn`; `discard_first`; `legalIntents` is empty else `can_move` | end of turn; a second pass in a row by the other seat ends the game |
| `again` | done | | sets my vote; both on → `newGame` with a derived seed, `game + 1`, the loser first |

Any intent in the wrong phase: `bad_phase`. **End of turn** (`endTurn`): the visitor of 2.4; if renown is 20 or more, `lastRound = true`; `turns += 1`; if `lastRound` and the seat is the second mover, the game is `done`; otherwise the turn passes. Every action writes one `LogEntry` (`take`, `reserve`, `buy`, `discard`, `pass`), and the end of turn may add `patron` and `last`.

### 5.3 Views
`viewFor(c, s, seat)` returns `GameView`: everything in the state **except** the stacks (only `deckLeft`) and, for the other seat, the identity of blind basket pysanky: `players[other].reserved[i]` is `{ card: null, tier, blind: true }` and the matching `reserve` log entry has `card: null`. My own blind pysanky are fully visible to me. In `done` nothing is hidden. Added for the UI: `players[i].discounts`, `tokenCount`, `points`; `target`; `yourTurn`. The engine test asserts that the hidden id does not occur anywhere in the other seat's serialised view; keep that test.

The client computes the rest with the given pure functions on the view: prices with `priceOf(cardOf(id), me.discounts, me.tokens)`; whether a take is legal with `tapJar`; "only pass is legal" as: no dye in the bank, and (basket full or no face-up card and no stack), and no affordable card among the face-up ones and my basket (`canOnlyPass(view)` in `src/game/take.ts`, tested against `legalIntents` along bot games).

## 6. Wire protocol

`src/shared/wire.ts` (given). JSON text frames over WebSocket at `/ws`. Identical to quilt except `app: 'pysanky-hub'`.

```ts
export type C2S = { t: 'hello'; v: 1 } | { t: 'create'; name: string } | { t: 'join'; code: string; name: string }
  | { t: 'rejoin'; code: string; token: string } | { t: 'intent'; intent: Intent } | { t: 'leave' } | { t: 'pong' };
export type S2C = { t: 'welcome'; app: 'pysanky-hub'; v: 1 } | { t: 'rooms'; open: { code: string; name: string }[] }
  | { t: 'seated'; code: string; seat: Seat; token: string } | { t: 'state'; room: RoomView }
  | { t: 'rejected'; error: IntentError | RoomError } | { t: 'ping' };
```

Room rules: exactly quilt's (`server/rooms.ts`): `create` (first free room gets the home code `1111`), `join` (takes the empty seat, or takes over a disconnected one), the game is created when both seats are filled (`newGame(CONTENT, seed, { now })`), `intent` → strict `parseIntent` → `applyIntent` → a `state` frame to each seat with **its own** `viewFor`, `leave`, ping/pong, rate limit, idle expiry, max 20 rooms.

`parseIntent` (strict, exact keys per type, anything else → `bad_frame`): `take`: `colors` an array of 1-3 strings from `COLORS`; `reserve`, `buy`: `card` a string of at most 12 chars matching `/^[a-z]-[a-z]+$/`; `draw`: `tier` 1, 2 or 3; `discard`: `tokens` an array of 1-3 strings from `TOKENS`; `pass`: no other keys; `again`: `on` boolean.

## 7. Hub, persistence, reconnect

Copy from quilt and adapt: `server/hub.ts`, `rooms.ts`, `parse.ts`, `store.ts`, `static.ts`, `lanInfo.ts`, `qrcode-terminal.d.ts`, `testkit.ts` and their tests.
- Default port **5261** (`HUB_PORT`); the same CLI flags as quilt: `--port --host --dist --data --no-static --no-qr --no-save --code --seed`.
- Banner: `BANNER_TITLE`, urls, QR, `BANNER_HELP`, `BANNER_CODE`. `/healthz` → `ok`. Static files from `dist/`.
- Persistence: `.rooms/<CODE>.json`, atomic write, debounced 200 ms, flushed on close: `{ v: 1, code, seats: [{ name, token } | null, ...], game: GameState | null, savedAt }`. Saved after every accepted change. On start every valid, fresh file is restored.
- `plausibleGame(c, g)`: `v === 1`; phase `play` or `done`; three stacks and three rows of `rules.rowSize`; every id is a known card and **all 65 ids occur exactly once** across stacks, rows, tables and baskets; every patron id is known and occurs at most once across the fair and the two players (3 in total); token counts are non-negative integers and conserve (5 per dye, 4 wax); `turn` and `first` are seats; `pending` is 0..3; `viewFor` does not throw for either seat. Anything else is skipped, never fatal.
- Reconnect: `{ code, token }` in `localStorage` `pysanky.session`; backoff and `rejoin` as quilt. A hub restart is the same path. Because the full state (stacks included) is saved, a restored game continues with the same hidden cards.

## 8. Bots (`src/ai/bot.ts`, given)

`chooseIntent(c, view, level, params?)` returns one legal intent for the seat `view.you`, which must be the seat to move (a `discard` when `view.pending > 0`). It decides from the **view**, so a bot knows exactly what a player at that seat knows: no stack order, no blind pysanky of the other seat. Deterministic.

- **greedy («Малий Івась»):** paints whatever it can pay for (most renown, then the higher tier, then the cheapest). Otherwise it picks the nearest pysanka (fewest missing jars) and takes the dyes it lacks, a pair when only one colour is missing. With a full hand and nothing to paint it puts the nearest pysanka aside for the wax. It never looks at the visitors or the opponent. When it must give jars back, it returns the least needed and prefers colours the bank has run out of (otherwise two such bots can take and return the same jars for ever).
- **strong («Бабця Ганна»):** values every pysanka it can see or holds: `renown x 8 + worth of its colour`, where the worth of a colour is what the cards on the table still ask of it plus the pull of every visitor that still wants it (`renown / pysanky still missing`), and falls as the game nears its end. A plan's score is `value / (turns of dye-taking needed + 1)` minus a little for every jar spent and more for wax. Then, in order: paint the pysanka that reaches 20; put aside a pysanka with which the opponent would reach 20 next turn; paint the best plan if it is affordable; put the best plan aside if it is precious and the opponent is one jar away from it, or if only wax can finish it; otherwise take the jars that bring the three best plans closest (all legal takes are scored); fall back to a small purchase, a reserve, a blind draw, a pass.
- Strength (BALANCE.md): strong beats greedy **84.1% ±0.7** of 12000 games; greedy beats random 100%.
- Cost: well under 1 ms per move. Run it on the main thread inside the bot's "thinking" timeout; no worker.

The bot lives only in the browser (`LocalSession`, mode `bot`). The hub has no bot.

## 9. Client

React 18 + zustand, structure as quilt:

```
src/main.tsx, src/App.tsx
src/shared/      types.ts, wire.ts, session.ts, constants.ts, rng.ts   (given)
src/content/     cards.ts, uk.ts                                        (given)
src/engine/      cost.ts, engine.ts, view.ts (+ test)                   (given; step 0 adds tests)
src/ai/          bot.ts                                                 (given; step 0 adds the test)
src/session/     socket.ts, onlineSession.ts, fakeSocket.ts, localSession.ts (+ tests)   step 0
src/state/       store.ts (snapshot + ui state: pick, sheet, seenSeq, peek), profile.ts  step 0, WS-A extends the ui state
src/game/        sessionHost.ts, debugApi.ts                            step 0
                 take.ts, changes.ts, logText.tsx (+ tests)             WS-A
                 toasts.ts, reveal.ts, revealControl.ts (+ tests)       WS-B
src/platform/    wakeLock.ts, viewport.ts, useViewport.ts, haptics.ts   step 0 (copied)
src/art/         Pysanka.tsx, motifs.ts, palette.ts, Jar.tsx, PatronFace.tsx, CardBack.tsx, Icons.tsx (+ motifs.test.ts)   WS-A (step 0 leaves stubs)
src/ui/common/   Sheet.tsx, Toasts.tsx, ConnectionBanner.tsx, Confirm.tsx   step 0
src/ui/game/     GameScreen, TopBar, OppStrip, Patrons, Rows, Card, Bank, MyTable, ActionBar,
                 CardSheet, DeckSheet, BasketSheet, PatronSheet, OppSheet, LogSheet, DiscardSheet   WS-A
src/ui/screens/  TitleScreen, LobbyScreen, ResultScreen, HowToSheet, Reveal   WS-B (step 0 leaves bare Title and Lobby)
src/styles/      tokens.css, base.css (step 0), game.css (WS-A), shell.css, reveal.css (WS-B)
server/          hub.ts, rooms.ts, parse.ts, store.ts, static.ts, lanInfo.ts, testkit.ts (+ tests)   step 0
e2e/             helpers.ts (step 0), *.spec.ts (WS-B)
```

### 9.1 Session (`src/shared/session.ts`, given)
`Snapshot` carries `mode: 'online' | 'bot' | 'hotseat'`, `botLevel`, `seat`, `names`, `connected`, `rooms`, `view`, `lastError`. The UI talks only to `Session`.
- **`onlineSession.ts`:** quilt's, adapted: saved `{ code, token }` in `pysanky.session`; `debugCut`.
- **`localSession.ts`:** `createLocalSession({ mode: 'bot' | 'hotseat', level?, seed?, storage?, now?, botDelay? })`, quilt's adapted.
  - Runs the engine in the browser. Saved after every accepted intent in `localStorage` key `pysanky.local`: `{ v: 1, mode, level, name, state }`; a save with another `v` or one that fails `plausibleGame` (move that function to `src/engine/plausible.ts` so that the hub store and the local session share it) is dropped.
  - `mode: 'bot'`: the human is seat 0, the bot seat 1; `names = [name, UK.botNameGreedy | UK.botNameStrong]`. After every change, while `phase === 'play'` and `turn === 1`, a timer (700-1300 ms; 350 ms before a discard; a fixed 0 in tests through `botDelay`) calls `chooseIntent(CONTENT, viewFor(CONTENT, state, 1), level)` and applies it. In `done` the bot votes `again` as soon as the human does.
  - `mode: 'hotseat'`: `names = UK.hotseatNames`; after every accepted intent `seat = state.turn`; `setSeat` lets a tester look from the other side. In `done` one `again` restarts.
  - `leave()` keeps the save; starting a new local game from the Title overwrites it.

### 9.2 Debug API (`?debug`, `window.__pysanky`)
```ts
interface PysankyDebug {
  state(): Snapshot;
  view(): GameView | null;
  send(intent: Intent): Promise<void>;            // resolves on the next snapshot of this client (state or rejection), 3 s timeout
  auto(level?: BotLevel): Promise<Intent | null>; // if it is my turn: one bot move for my seat (default 'greedy'), discards included; returns it
  autoPlay(level?: BotLevel): Promise<number>;    // repeats auto() while it is my turn or the game is local, until 'done'; returns the number of intents
  ui: { pick(colors: Color[]): void; open(what: { card: CardId } | { deck: Tier } | { patron: PatronId } | 'basket' | 'opp' | 'log' | 'howto' | null): void; state(): unknown };
  local: { start(mode: 'bot' | 'hotseat', level?: BotLevel, seed?: number): Promise<void>; seat(seat: 0 | 1): void };
  reveal: { skip(): void };
  net: { cut(ms: number): void };
}
```
`auto` calls `chooseIntent(CONTENT, view, level)` directly: the bot works from the view, so no state has to be rebuilt.

### 9.3 Toasts (`src/game/toasts.ts`, pure, tested)
Given the previous and the next view and the names, returns the toasts for the entries with `seq > prev.seq`:
- a `patron` entry: `toastPatronYours` / `toastPatronTheirs`;
- a `last` entry: `toastLastRoundYou` (mine) / `toastLastRound` (theirs), and when it then becomes my turn the top bar shows `lastRoundYou` for the whole turn;
- my own blind draw: `toastDrawn` (hot seat: `hotseatDrawn`);
- it became my turn: `toastYourTurn` and `navigator.vibrate(30)`;
- a rejected intent: `errorText(lastError)`.
One toast at a time, over the top bar, 3 s each, queued (as quilt after its fix).

## 10. Look

Warm folk art on dark wood: a walnut table, linen cards, embroidery borders, dyes that glow. SVG and CSS only, no image files, no CDN. Fonts through `@fontsource`: **Yeseva One 400** for display (title, card names in sheets, big numbers; it has the Ukrainian letters) and **Nunito 600 / 800** for text and all small numbers. Import only the `cyrillic`, `cyrillic-ext` and `latin` subsets.

### 10.1 Tokens (`src/styles/tokens.css`, step 0 writes it verbatim)
```css
:root {
  --wood-0: #1d120c; --wood-1: #2a1a12; --wood-2: #3a2619;      /* table: deep, base, raised */
  --linen: #efe4cf; --linen-2: #e2d3b6; --linen-line: #cbb892;  /* card face, its shade, its weave line */
  --ink: #2a1a12; --ink-soft: #6b5544;                           /* text on linen: 13.6:1 and 5.6:1 */
  --text: #f6ead0; --text-soft: #c9b596;                         /* text on wood: 13.9:1 and 8.2:1 on --wood-1 */
  --gold: #e8b23a;                                               /* confirm, affordable ring, renown star */
  --thread-red: #c8382a; --thread-black: #1a1512;                /* embroidery border */
  --dye-yellow: #f2c230; --dye-red: #d9412c; --dye-green: #2f9460;
  --dye-blue: #2f7fd0; --dye-black: #1c1714; --wax: #f4dfa0;
  --dye-yellow-ink: #3a2a00; --dye-black-ink: #f6ead0;           /* sign colour on yellow and on black; cream on the rest */
  --ok: #7fd1a3; --bad: #ff7a61;
  --font-display: 'Yeseva One', serif; --font-body: 'Nunito', sans-serif;
  --safe-t: env(safe-area-inset-top, 0px); --safe-b: env(safe-area-inset-bottom, 0px);
  --ease: cubic-bezier(.2, .8, .2, 1);
}
```
- **Background:** `--wood-1` with a wood grain made of two repeating linear gradients at 1.5% and 3% contrast, and a soft vignette. Panels (bank, my table): `--wood-2`, 10 px radius. The top edge of the screen and the top of every sheet carry an **embroidery border**: an 8 px band, an SVG `<pattern>` of red and black cross-stitch rhombi on linen.
- **Cards:** linen face (`--linen`, a 4 px weave of `--linen-line` at 25% opacity), 8 px radius, 1 px `--linen-line` border, a soft shadow; text on them in `--ink`. The black dye (`--dye-black`) is always drawn with a 1.5 px cream rim so that it reads on wood.
- **Contrast:** text at least 4.5:1. Numbers on jars and pips are 13 px Nunito 800 with the ink colour of that dye.

### 10.2 The pysanka generator (`src/art/Pysanka.tsx`, `motifs.ts`, `palette.ts`)
`<Pysanka card={CardDef} size={number} faceDown?={boolean} />` draws one egg as inline SVG, `viewBox="0 0 100 130"`, rendered `size` px high. It is a pure function of the card: the same card always gives the same egg. No randomness at render time; a per-card integer `h = fnv1a(card.id)` decides the small variations.

**Egg.** Outline, pointed end up: `M50 4 C77 4 96 46 96 80 C96 108 76 126 50 126 C24 126 4 108 4 80 C4 46 23 4 50 4 Z`. Everything below is clipped to it (`<clipPath>` with a per-instance id from `useId`).

**Palette (`paletteOf(card)`).** A pysanka shows **its own colours of the game**:
- `base` = the dye of `card.color`: the last and darkest bath, the background of the egg;
- `line` = `--linen` (the first wax lines, drawn on the white shell);
- `accents` = the dyes of the colours in `card.cost` with a non-zero amount, sorted by amount descending, then by dye order; the card's own colour is skipped if it is among them (it is the base). There are 1-4 accents. `a1` is the first, `a2` the second or `line` if there is none, `a3` likewise.
So the red «Баранячі ріжки» (2 red, 2 green, 3 yellow) is a red egg with cream lines, yellow and green fills; a player can read the cost colours off the egg, and no two cards share family and palette.
On a black base the lines get +0.3 stroke width; on a yellow base `line` is `--ink` at 85% instead of linen (cream on yellow is unreadable).

**Layers, bottom to top.**
1. Base: the outline filled with `base`.
2. Belts: horizontal bands that look wrapped around the egg. A band at height `y` (0..130) with thickness `t` is the area between two curves `M0 y Q50 (y + k(y)) 100 y` where `k(y) = (y - 68) * 0.16` (bands above the middle bow up, below it bow down). Motifs inside a band are placed along the band's centre curve at `x = 50 + i * step` and shifted by `k(y) * (1 - ((x - 50) / 50) ^ 2)`.
3. Motifs (below), in `line`, `a1`, `a2`, `a3`.
4. Volume: a radial gradient highlight (white at 22% → 0%) centred at (36, 38), radius 46, and a shade (black 0% → 28%) along the right and bottom edge; then a 1.2 px outline in `--ink` at 60%.

**Composition by tier.**
- **Tier 1 (one motif, one belt):** a central belt from y 46 to y 90 holding the family motif three times (`x = 22, 50, 78`, tile 26 px), framed by two thin `line` rules (1.4 px) at y 44 and y 92. A cap at the top (y < 24) and a base cup (y > 108) filled with `a1`, each edged by a `line` rule. Variation: `h % 3` chooses the cap edge: plain, a row of dots, or a zigzag.
- **Tier 2 (a motif, two side belts):** the central belt y 42..94 with the family motif three times (tile 30); above and below it two narrow belts (y 26..40 and y 96..110) with a **filler** in `a2`: `h % 4` chooses dots, small triangles («вовчі зуби»), a wave, or a ladder. Caps as tier 1 but in `a2`, each with a small eight-ray star in `line`.
- **Tier 3 (a medallion):** a central medallion: a pointed oval (`M50 30 C74 44 74 92 50 106 C26 92 26 44 50 30 Z`) filled with `a1` at 35% over the base and double-outlined in `line`; inside it the family motif once, at 44 px. Left and right of the medallion a half motif of the tier-1 family chosen by `h % 6`, mirrored. A crown belt (y 12..28) and a base belt (y 108..122) with a filler in `a2`, and a fine `line` net (diagonal 6 px lattice at 30% opacity) in the remaining base area. Variation: the filler and the side motif.
The left half is always the mirror image of the right half (draw the right half, reuse it with `transform="translate(100 0) scale(-1 1)"`); only the central motif may be asymmetric by design.

**The thirteen motifs** (`motifs.ts`: `MOTIF_DRAW: Record<MotifId, (p: Palette) => ReactNode>`, each drawn in a 20x20 tile centred on (0, 0), stroke 1.6, round caps and joins, no fill unless said; the tile is scaled to the sizes above):

| Family | Drawing |
|---|---|
| krapanka | a dot r 2.4 in `a1` at the centre; four dots r 1.3 in `line` at (±5, ±5); four dots r 0.8 in `a2` at (±8, 0), (0, ±8) |
| drabynka | two rails y = -5 and y = 5 from x -9 to 9 in `line`; five rungs at x = -8, -4, 0, 4, 8 in `a1` |
| sosonka | a stem (0, -9) to (0, 9) in `line`; four pairs of needles from (0, y) to (±5, y - 4) for y = -3, 1, 5, 9, in `a1` |
| hrabelky | a bar (-7, -3) to (7, -3) in `line`; five tines down to y 6 at x = -7, -3.5, 0, 3.5, 7 in `a1`; a handle (0, -3) to (0, -9) in `line` |
| kolosky | a stem (0, 9) to (0, -3) in `line`; grains: ellipses rx 1.6 ry 3.2 filled `a1`, at (±3, 2) and (±3, -3) turned ±30°, and one upright at (0, -7) |
| khvyli | `M-10 -2 Q-7.5 -8 -5 -2 T0 -2 T5 -2 T10 -2` in `line`; the same 5 lower in `a1`; three dots r 0.9 in `a2` under the troughs |
| klyntsi | four triangles: up (-10, 9) (0, 9) (-5, 0) and (0, 9) (10, 9) (5, 0) filled `a1`; down (-5, 0) (5, 0) (0, 9) filled `a2`; an up triangle (-5, 0) (5, 0) (0, -9) filled `a3`; all outlined in `line`, each with two hatch lines parallel to its left side |
| rizhky | two mirrored horns in `line`, width 2: `M0 8 L0 -1 C0 -9 -9 -9 -9 -3 C-9 1 -4 1 -4 -3 C-4 -5 -6 -5 -6 -3`; a rhombus (0, 2) ±2.5 filled `a1` on the stem |
| bezkonechnyk | a running scroll in `line`, width 2: `M-10 0 C-10 -8 0 -8 0 0 C0 8 10 8 10 0`, with a hook in each bay: `M-5 -1 C-3 -3 -3 2 -6 2` and its point mirror; the bays filled with `a1` at 60% |
| ruzha | an eight-point star: eight rhombi (0, 0) (2.3, -5.4) (0, -9.5) (-2.3, -5.4) turned k x 45°, filled `a1` and `a2` in turn, outlined in `line`; a dot r 1.2 in `line` at the centre |
| sontse | a disc r 4 filled `a1`, outlined `line`; twelve rays from r 5.5 to r 8 (odd ones to r 10) in `line`; a ring r 2 in `a2` |
| derevo | a trunk (0, 10) to (0, -9) in `line`; three pairs of branches `M0 y C4 y 7 (y - 2) 7 (y - 5)` and mirror, for y = 6, 1, -4, in `line`; a berry r 1.3 at each branch end, `a1` and `a2` in turn; a pot: triangle (-4, 10) (4, 10) (0, 6) filled `a1`; a bud: rhombus at (0, -9) ±2 filled `a2` |
| berehynia | a head: rhombus at (0, -7) ±2.4 filled `a1`; a body (0, -4.5) to (0, 2) in `line`, width 2; raised arms `M0 -2 C4 -2 6 -5 6 -9` and mirror, each ending in a curl `c0 -2 -3 -2 -3 0`; a skirt: triangle (0, 1) (-6, 9) (6, 9) filled `a2`, outlined `line`, with three vertical hatch lines; two curls at the hem `M-6 9 c-3 0 -3 -4 -1 -4` and mirror |

**Sizes.** `size >= 120` (sheets, result headline): everything. `40 <= size < 120` (cards on the table): no lattice, no hatch lines, strokes x 1.4. `size < 40` (mini eggs on my table, the opponent strip and sheet, the result grid): only the base, the central belt as a band of `a1` with a `line` rule above and below, and the volume layer. `faceDown`: a linen egg with one red cross-stitch rhombus, no dye.

**Check (`src/art/motifs.test.ts`):** render all 65 cards to a string with `react-dom/server` at sizes 30, 52 and 150: no `NaN`, no `undefined`, every string differs from every other at 150, and each contains the hex of its base dye. WS-A also adds a `?gallery` route (only with `?debug`) that shows all 65 eggs at 52 and 150 px, 5 per row by family, for a human look; a screenshot of it goes to `docs/screens/gallery.png`.

### 10.3 Dye signs, jars, wax (`Jar.tsx`, `Icons.tsx`)
One sign per dye, always drawn inside or beside its colour:

| Token | Sign | Shape |
|---|---|---|
| yellow | сонечко | a circle with eight short rays |
| red | ромб | a rhombus |
| green | листок | a leaf: two arcs meeting in points, with a midrib |
| blue | крапля | a drop |
| black | хрестик | an upright cross with equal arms |
| wax | стільник | a hexagon |

- **Jar** (bank, hands): a round jar seen from above: a dark rim, the dye inside with a small highlight, the sign in the middle in the ink colour of that dye. Sizes 44 (bank), 52 (discard sheet), 20 (inline).
- **Pip** (costs, wishes): a 20x18 rounded rectangle in the dye colour with the sign (10 px) and a number. A wish pip has a mini egg outline instead of a rectangle (it counts pysanky, not jars). Hollow pip: outline only, number struck through.
- **Wax:** a cream-gold hexagon with a honeycomb line pattern; never round.
- **Renown:** an eight-point gold star with the number inside.
- **Card back** (`CardBack.tsx`, stacks and blind pysanky): linen with a red-black embroidered rhombus and the tier as a Roman numeral.
- Other icons (inline SVG): basket, log, question mark, cross, tick, hand, hourglass. No emoji in the UI.

### 10.4 Visitors' portraits (`PatronFace.tsx`)
A round medallion 40 px (96 px in the sheet) on linen with a thread-red ring; inside, a simple flat figure built from circles and paths, one recognisable attribute each: panas a straw hat and a bee; odarka a kerchief and a scale; chubarka a hen with a comb; paraska a kerchief tied under the chin and raised eyebrows; zenon a bowler hat and a monocle; solomiya a phone held up; tymish a moustache and scissors with a ribbon; jacqueline a beret and sunglasses. Four skin-free colours only (linen, ink, thread-red, gold), so that they do not compete with the dyes.

### 10.5 Motion
Jar lift 120 ms; a taken jar flies from the bank to my table (250 ms); a painted card flies to my table and its colour cell bumps; a refill deals in from the stack (200 ms, after the old card left); sheets 200 ms; the «what changed» ring pulses twice (2 x 600 ms). Everything is off under `prefers-reduced-motion` except state changes. Viewport guards, wake lock and haptics: copy `src/platform/` from quilt.

## 11. Project setup

- `package.json` (given): scripts `dev`, `build`, `preview`, `typecheck`, `test`, `test:e2e`, `sim`, `hub`, `lan`. Every script is a plain command chain with `&&` only, so it works from PowerShell. No env-var prefixes, no shell globs, no `rm`.
- Ports: hub **5261**, vite dev **5263** (proxy `/ws` → `ws://localhost:5261`), preview **4263**, e2e **4265** (`E2E_PORT`).
- `playwright.config.ts` (step 0): copy quilt's; `E2E_PORT` default 4265; data dir `.rooms-e2e`; projects `desktop`, `small` (360x640, touch, `@small` only), `portrait` (Pixel 7, `@portrait` only); `webServer.command` as quilt with the port and `--seed 7`.
- `package-lock.json` is committed; the owner runs `npm ci`. Do not add dependencies without a line in `DEVIATIONS.md`.
- `index.html`: as quilt (viewport meta, theme colour `#2a1a12`, favicon, manifest); `public/favicon.svg`, `icon.svg` (a red pysanka with a cream star), `manifest.webmanifest`.
- Launcher: add `{ id: 'pysanky', dir: 'pysanky', name: 'Яйце-райце', port: 5261, kind: 'hub' }` to `GAMES` in `hub/launch.mjs` (step 0).
- Windows run: `cd $HOME\YearPercentageBot`, `git pull`, `cd pysanky`, `npm ci`, `npm run lan`; phones open `http://<laptop-ip>:5261/`.

## 12. End of the game: the staged reveal

`src/game/reveal.ts` exports a pure `revealScript(view)` that returns timed steps; `Reveal.tsx` plays them; a tap anywhere or `btn-skip` (`revealSkip`) jumps to the final table (3.4). It plays once per game and device (`sessionStorage` key `pysanky.revealed.<code or 'local'>.<game>`); after a reload the final table shows directly.

| # | At | What |
|---|---|---|
| 1 | 0.0 s | The screen dims, the embroidery border closes in from top and bottom. `revealClose`, `revealCloseSub`. One vibration (60 ms). |
| 2 | 1.4 s | Both names. `revealCards`: each master's pysanky drop into five columns by colour, one after another (interval `min(140 ms, 2800 ms / total pysanky)`), tier 1 first; the renown counter under each column set rolls up as pysanky with renown land. |
| 3 | after 2 | `revealPatrons`: each visitor's medallion walks to its master (0.6 s each) and adds its renown with a pop; a master without visitors gets `revealNoPatrons`. |
| 4 | +1.0 s | `revealTotal`: both totals pop (scale 1.3 → 1). The winner's side gets a gold embroidered frame; `revealWinnerYou` / `revealWinner` (in hot seat always `revealWinner`), or `revealTie` when `decidedBy === 'second'`; the loser's phone shows `revealLoserYou` under it. Each master's title from `UK.masterTitles[result.titles[seat]]`. A double vibration on the winner's phone. |
| 5 | +0.8 s | The table of 3.4 with `resultStats`, `resultMinutes`, `btn-again`, `btn-title`. |

The whole reveal is at most about 9 s. Under `prefers-reduced-motion` only step 5 is shown.

## 13. Test plan

### 13.1 Unit (vitest, `src/**/*.test.ts`)
- `engine.test.ts` (given, step 0 extends): every error code of 5.2 in the stated order; taking one or two different colours; a pair leaves the right bank; reserve when the stack is empty leaves the slot `null`; buying the last card of a row with an empty stack; wax covers exactly the missing dyes and never replaces a dye I have; two visitors met in one turn: the more valuable first, the second at the end of my next turn, and the opponent can take it in between; the last round for both orders of reaching 20; a discard can end the game; two passes end the game; tokens and cards are conserved along 50 bot games; rematch (new deal, loser first, `game + 1`).
- `view.test.ts` (step 0): along 20 bot games with blind draws forced in (apply `draw` whenever legal for one seat): the other seat's view never contains a hidden id anywhere; the owner's view does; a painted blind pysanka is public; `done` shows everything.
- `bot.test.ts` (step 0): both levels return only legal intents along 50 seeded games; deterministic; `chooseIntent` gives the same answer for a view and for its JSON round trip; strong beats greedy in at least 70 of 100 seeded games.
- `localSession.test.ts` (step 0): bot mode plays to `done` with `botDelay: 0`; the bot handles its own discard; hot seat follows the turn; save and resume; a damaged save is dropped.
- `take.test.ts`, `changes.test.ts` (WS-A): every branch of `tapJar` (4.1); `canOnlyPass` equals `legalIntents(...).length === 0` along 30 bot games; `changesSince`: refilled slots, bank deltas over take + discard, a blind draw (no card id), a visitor.
- `motifs.test.ts` (WS-A): 10.2.
- `toasts.test.ts`, `reveal.test.ts` (WS-B): the rules of 9.3; the reveal script: step order, the interval cap, the no-visitor branch, the tie line.
- `uk.test.ts` (step 0): `plural` for 0, 1, 2, 5, 11, 12, 21, 22, 25, 101; every `IntentError` and `RoomError` has a text; every `MotifId` and every patron id has a name; `UK.how` mentions the numbers of `RULES` (20, 10, three, four).

### 13.2 Hub (vitest, `server/*.test.ts`, fake sockets)
Adapted from quilt: create/join/rejoin/leave, home code 1111, `room_full`, takeover of a disconnected seat, strict `parseFrame`/`parseIntent` (a fourth colour, `wax` in a take, an unknown tier, extra keys → `bad_frame`), rate limit; **each seat's `state` frame hides the other seat's blind pysanka**; `store`/`restore`: save, atomic write, a game restored mid-way has identical views for both seats (hidden cards still hidden and still the same), corrupt and implausible files (a duplicated card id, 6 jars of a colour) are skipped; `static`, `lanInfo`. One test plays a whole game over a real hub (`startHub({ port: 0 })`) with two sockets driven by `chooseIntent` on the received views, kills the hub half-way, restarts it on the same data dir and finishes the game.

### 13.3 End-to-end (Playwright, WS-B)
`e2e/helpers.ts`: `openPhone(browser, name)`, `dbg(page, fn)`, `seatTwo()`, as quilt, with `__pysanky` and the `pysanky.*` keys.
- `happy.spec.ts`: two contexts; create + join through the room list; both see the same rows, bank and visitors; real taps: a take of three (three jars, `btn-take`), a pair, opening a card sheet and reading the bill, a reserve from the sheet, a blind draw from the stack sheet (the other page shows a card back in the opponent sheet), a buy; then `__pysanky.auto()` on whichever page has the turn; both pages reach the result with the same totals and winner; `again` on both starts game 1.
- `discard.spec.ts` `@small`: drive a local game with `__pysanky` to 10 tokens, take three, the discard sheet opens by itself, `btn-discard` is disabled until exactly the right number is chosen, then the hand is 10.
- `changed.spec.ts`: after the other page buys a card, this page shows the ring on the refilled slot and the sentence in the action bar; they go away on the first tap.
- `bot.spec.ts`: `/?debug`, start a bot game from the Title by tap, `autoPlay()` to the result, the reveal can be skipped; both levels.
- `hotseat.spec.ts`: a hot-seat game; a blind draw; the basket shows a card back for both seats; press and hold shows the face; `btn-buy` works on it.
- `reconnect.spec.ts`: mid-game `net.cut(3000)` → banner → same state; page reload → same seat and state, a blind pysanka still in my basket and still hidden on the other page.
- `layout.spec.ts` `@small` and `@portrait`: Title, Lobby, Game (idle, picking, every sheet), Result: `scrollWidth <= innerWidth`; at 360x560 the game screen has no vertical scroll and the action bar is fully visible; every visible `button`, `[role=button]`, `input` is at least 44x44; no card or pip text is clipped (`scrollWidth <= clientWidth` on `.card`).
Do not run `playwright install`. If the browsers are missing, say so and rely on unit and hub tests plus a manual two-window run.

## 14. Workstreams

**Step 0 lands first, alone. Then WS-A and WS-B run in parallel** from the step-0 commit and touch disjoint files. Nobody edits the given content and contract files (`cards.ts`, `uk.ts`, `types.ts`, `wire.ts`); see the note at the top.

### Step 0. Scaffold: hub, sessions, shell (one agent, mostly copying from quilt)
Owns: `server/**`, `src/session/**`, `src/state/**`, `src/platform/**`, `src/game/sessionHost.ts`, `src/game/debugApi.ts`, `src/engine/plausible.ts`, the new and extended tests in `src/engine/`, `src/ai/bot.test.ts`, `src/content/uk.test.ts`, `src/ui/common/**`, `src/styles/tokens.css`, `src/styles/base.css`, `src/main.tsx`, `src/App.tsx`, `index.html`, `public/**`, `playwright.config.ts`, `e2e/helpers.ts`, the line in `hub/launch.mjs`, `docs/DEVIATIONS.md`.
It also leaves working stubs so that both streams can start: `src/art/Pysanka.tsx` (a plain egg in the card's colour, the final props), `src/art/Jar.tsx` (a coloured circle with a letter), bare `TitleScreen` and `LobbyScreen` (functional, unstyled), a `GameScreen` that prints the view as text with the test id `game-screen`, a `ResultScreen` with `btn-again` and `btn-title`.
Done when:
- `npm ci`, `npm run typecheck`, `npm test`, `npm run build` pass; the tests of 13.2 and the step-0 part of 13.1 exist and pass;
- `npm run hub` starts on 5261 and prints the banner with the code 1111; `node hub/launch.mjs --only pysanky` lists «Яйце-райце»;
- two browser windows on `npm run lan` with `?debug` finish a whole game through `__pysanky.autoPlay()`, including one hub restart and one page reload in the middle;
- `?bot=greedy`, `?bot=strong` and `?hotseat` start local games that `autoPlay()` finishes.

### WS-A. The table: game screen and the pysanky
Owns: `src/art/**`, `src/ui/game/**`, `src/styles/game.css`, `src/game/take.ts`, `src/game/changes.ts`, `src/game/logText.tsx` and their tests; adds its ui state (`pick`, `sheet`, `seenSeq`, `peek`) to `src/state/store.ts` in a clearly marked block; fills `debugApi.ui`.
Done when:
- the game screen is section 3.3 with every test id named there and in 3.5 (`game-screen`, `top-bar`, `opp-strip`, `patrons`, `patron-<id>`, `row-<n>`, `deck-<n>`, `slot-<t>-<i>`, `card-<id>`, `bank`, `bank-<colour>`, `bank-wax`, `my-table`, `basket`, `action-bar`, `btn-take`, `btn-clear`, `btn-pass`, `btn-log`, `btn-help`, `card-sheet`, `btn-buy`, `btn-reserve`, `deck-sheet`, `btn-draw`, `basket-sheet`, `patron-sheet`, `opp-sheet`, `log-sheet`, `discard-sheet`, `btn-discard`, `toast`);
- sections 4.1-4.6 work exactly as written, checked by hand at 360x640 with touch emulation in a bot game and a hot-seat game: take three, take a pair, every refusal toast, the bill for an affordable card, an unaffordable one, a free one and one paid partly with wax, reserve, blind draw, basket buy, discard, the «what changed» marks, hold-to-peek;
- all 65 pysanky are drawn by the generator of 10.2, the `?gallery` page shows them, and `motifs.test.ts` passes; signs, jars, pips, wax, card back and the eight portraits exist as 10.3-10.4;
- no horizontal scroll and no vertical scroll on the game screen at 360x560; every tappable thing is at least 44x44;
- every string comes from `uk.ts`; `npm run typecheck`, `npm test`, `npm run build` pass.

### WS-B. Around the table: title, lobby, result, reveal, e2e, README
Owns: `src/ui/screens/**`, `src/styles/shell.css`, `src/styles/reveal.css`, `src/game/toasts.ts`, `src/game/reveal.ts`, `src/game/revealControl.ts` and their tests, `e2e/*.spec.ts`, `README.md`, `docs/screens/**`. Uses `<Pysanka>`, `<Jar>`, `<PatronFace>` only through their props (the stubs until WS-A lands). After WS-A is merged, WS-B makes the e2e suite green and may fix bugs in any file of `pysanky/`.
Done when:
- Title, Lobby, how-to, Result and the reveal are sections 3.1, 3.2, 3.4, 3.5 and 12 with the test ids `title-screen`, `lobby-screen`, `result-screen`, `btn-create`, `btn-join`, `code-input`, `room-<code>`, `btn-bot-greedy`, `btn-bot-strong`, `btn-hotseat`, `btn-resume`, `btn-howto`, `howto-sheet`, `btn-skip`, `btn-again`, `btn-title`, `net-banner`;
- the toasts of 9.3 work; the reveal plays once and can be skipped;
- `npm run test:e2e` passes after the merge with WS-A, or is reported as not runnable for lack of browsers together with a written manual two-window check;
- `README.md`: Ukrainian part first (how to start on Windows, how to join, the rules in ten lines, the two bots, how hot seat hides a blind pysanka), a short English dev section (scripts, ports, `?debug`, `npm run sim`);
- screenshots of every screen at 360x640 are in `docs/screens/`;
- `npm run typecheck`, `npm test`, `npm run build` pass.

## 15. Decisions that are closed

- Two players only. No spectators, no accounts, no sound, no chat, no timer. Nothing leaves the LAN.
- No ready step: the game starts when the second player sits down. Who moves first: a coin from the seed; in a rematch the loser.
- Rows of three face-up pysanky, not four. Target 20. Ties go to the second mover; there are no draws.
- The payment is chosen by the engine (dyes first, wax last). There is no screen for choosing how to pay.
- A visitor comes automatically, one a turn, the most valuable first. There is no choice and no refusal.
- Taking fewer than three different jars is allowed. A pass exists only for the dead end and the UI offers it only then.
- A discard is a separate step after the action, so that a blind draw can be seen before choosing what to give back.
- Hot seat: blind pysanky lie face down for everybody; the owner peeks by holding. No hand-over curtain.
- The bots decide from the view and run in the browser only; there is no bot seat on the hub.
- No undo after a confirm button.
- The player is addressed neutrally in the copy («майстер», «суперник»); the past tense is avoided where it would need a gender.

## 16. For the owner to decide (none blocks the build)

1. **The name.** «Яйце-райце» (the magic egg of the folk tale). Alternatives that fit the same logo: «Писанкарі», «Барви й віск». Changing it touches `uk.ts`, `index.html`, the launcher line and the banner.
2. **Rows of three.** Chosen for card size on a 360 px phone. Rows of four are a one-number change (`RULES.rowSize`) that the sim supports (first mover 51-52%, same length), but the cards shrink to 69 px or the stack moves out of the row.
3. **The hen as a patron.** «Курка Чубарка, постачальниця» is the one non-human visitor. Easy to swap for a human if the joke does not land.

## 17. Appendix: all 65 pysanky

Y yellow, R red, G green, B blue, K black. Generated from `MOTIFS`; `cards.ts` is the source.

| id | Name | Tier | Gives | Renown | Cost |
|---|---|---|---|---|---|
| k-yellow | Крапанка · жовта | 1 | Y | 0 | 1R 1G 1B |
| k-red | Крапанка · червона | 1 | R | 0 | 1G 1B 1K |
| k-green | Крапанка · зелена | 1 | G | 0 | 1Y 1B 1K |
| k-blue | Крапанка · синя | 1 | B | 0 | 1Y 1R 1K |
| k-black | Крапанка · чорна | 1 | K | 0 | 1Y 1R 1G |
| d-yellow | Драбинка · жовта | 1 | Y | 0 | 1G 2K |
| d-red | Драбинка · червона | 1 | R | 0 | 2Y 1B |
| d-green | Драбинка · зелена | 1 | G | 0 | 2R 1K |
| d-blue | Драбинка · синя | 1 | B | 0 | 1Y 2G |
| d-black | Драбинка · чорна | 1 | K | 0 | 1R 2B |
| s-yellow | Сосонка · жовта | 1 | Y | 0 | 3B |
| s-red | Сосонка · червона | 1 | R | 0 | 3K |
| s-green | Сосонка · зелена | 1 | G | 0 | 3Y |
| s-blue | Сосонка · синя | 1 | B | 0 | 3R |
| s-black | Сосонка · чорна | 1 | K | 0 | 3G |
| h-yellow | Грабельки · жовта | 1 | Y | 0 | 2R 2K |
| h-red | Грабельки · червона | 1 | R | 0 | 2Y 2G |
| h-green | Грабельки · зелена | 1 | G | 0 | 2R 2B |
| h-blue | Грабельки · синя | 1 | B | 0 | 2G 2K |
| h-black | Грабельки · чорна | 1 | K | 0 | 2Y 2B |
| o-yellow | Колоски · жовта | 1 | Y | 0 | 1R 1G 1B 1K |
| o-red | Колоски · червона | 1 | R | 0 | 1Y 1G 1B 1K |
| o-green | Колоски · зелена | 1 | G | 0 | 1Y 1R 1B 1K |
| o-blue | Колоски · синя | 1 | B | 0 | 1Y 1R 1G 1K |
| o-black | Колоски · чорна | 1 | K | 0 | 1Y 1R 1G 1B |
| v-yellow | Хвилі · жовта | 1 | Y | 1 | 4B |
| v-red | Хвилі · червона | 1 | R | 1 | 4K |
| v-green | Хвилі · зелена | 1 | G | 1 | 4Y |
| v-blue | Хвилі · синя | 1 | B | 1 | 4R |
| v-black | Хвилі · чорна | 1 | K | 1 | 4G |
| c-yellow | Сорок клинців · жовта | 2 | Y | 1 | 2R 2G 2B |
| c-red | Сорок клинців · червона | 2 | R | 1 | 2G 2B 2K |
| c-green | Сорок клинців · зелена | 2 | G | 1 | 2Y 2B 2K |
| c-blue | Сорок клинців · синя | 2 | B | 1 | 2Y 2R 2K |
| c-black | Сорок клинців · чорна | 2 | K | 1 | 2Y 2R 2G |
| r-yellow | Баранячі ріжки · жовта | 2 | Y | 2 | 2Y 2R 3K |
| r-red | Баранячі ріжки · червона | 2 | R | 2 | 3Y 2R 2G |
| r-green | Баранячі ріжки · зелена | 2 | G | 2 | 3R 2G 2B |
| r-blue | Баранячі ріжки · синя | 2 | B | 2 | 3G 2B 2K |
| r-black | Баранячі ріжки · чорна | 2 | K | 2 | 2Y 3B 2K |
| b-yellow | Безконечник · жовта | 2 | Y | 2 | 1R 4G |
| b-red | Безконечник · червона | 2 | R | 2 | 1G 4B |
| b-green | Безконечник · зелена | 2 | G | 2 | 1B 4K |
| b-blue | Безконечник · синя | 2 | B | 2 | 4Y 1K |
| b-black | Безконечник · чорна | 2 | K | 2 | 1Y 4R |
| u-yellow | Ружа · жовта | 2 | Y | 3 | 5B 2K |
| u-red | Ружа · червона | 2 | R | 3 | 2Y 5K |
| u-green | Ружа · зелена | 2 | G | 3 | 5Y 2R |
| u-blue | Ружа · синя | 2 | B | 3 | 5R 2G |
| u-black | Ружа · чорна | 2 | K | 3 | 5G 2B |
| n-yellow | Сонце · жовта | 3 | Y | 3 | 4R 3G 3B |
| n-red | Сонце · червона | 3 | R | 3 | 4G 3B 3K |
| n-green | Сонце · зелена | 3 | G | 3 | 3Y 4B 3K |
| n-blue | Сонце · синя | 3 | B | 3 | 3Y 3R 4K |
| n-black | Сонце · чорна | 3 | K | 3 | 4Y 3R 3G |
| t-yellow | Дерево життя · жовта | 3 | Y | 4 | 2Y 2B 5K |
| t-red | Дерево життя · червона | 3 | R | 4 | 5Y 2R 2K |
| t-green | Дерево життя · зелена | 3 | G | 4 | 2Y 5R 2G |
| t-blue | Дерево життя · синя | 3 | B | 4 | 2R 5G 2B |
| t-black | Дерево життя · чорна | 3 | K | 4 | 2G 5B 2K |
| g-yellow | Берегиня · жовта | 3 | Y | 5 | 3Y 6G |
| g-red | Берегиня · червона | 3 | R | 5 | 3R 6B |
| g-green | Берегиня · зелена | 3 | G | 5 | 3G 6K |
| g-blue | Берегиня · синя | 3 | B | 5 | 6Y 3B |
| g-black | Берегиня · чорна | 3 | K | 5 | 6R 3K |
