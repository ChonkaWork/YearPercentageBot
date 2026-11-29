# «Велика планірка» — build plan

A two-player deckbuilder + autobattler set in the paper company of *The Office* (US). Two branches hire staff in secret at the same time, then the two offices fight by themselves in the conference room. Two Android phones, one laptop hub, about 20-30 minutes.

Home use only. The owner asked for the show's real characters: names, roles, departments and running gags. No actor likenesses (icons show objects, never faces), no long quotes.

Already in the repo (written with this plan, treat as given):

| File | What |
|---|---|
| `src/shared/types.ts` | the contract: content types, `GameState`, `Intent`, `GameView`, `BattleRecord`, `BattleEvent` |
| `src/shared/constants.ts`, `rng.ts`, `wire.ts`, `session.ts` | `RULES`, ports, storage keys, the seeded generator, wire frames, the `Session` interface |
| `src/content/cards.json`, `cards.ts` | the balanced card set (39 employees, 3 tokens, 18 deck cards) and its typed loader |
| `src/content/uk.ts` | every UI string, the how-to-play text, `fmt`, `plural`, `errorText`, hub banner lines |
| `src/engine/battle.ts` | the pure combat resolver (`runBattle`) |
| `src/engine/engine.ts` | the whole rules engine (`newGame`, `applyIntent`, `applyIntentMut`) |
| `src/engine/view.ts` | redaction (`viewFor`) |
| `src/ai/bots.ts` | the three bot levels (`botStep`) and their tuned weights |
| `scripts/balance.ts`, `scripts/cards-md.mjs` | the balance sim, the card table generator |
| `docs/BALANCE.md`, `docs/CARDS.md`, `docs/balance.json`, `docs/balance-run.txt` | the numbers behind the rules, the readable card list, the raw sim output |

**Builders do not change the rules, the card set, the bot weights or the UI copy.** If something in the given files looks wrong, report it in `docs/DEVIATIONS.md` instead of rewording or retuning. `engine.ts`, `battle.ts`, `view.ts` and `bots.ts` may get bug fixes with a test, nothing else. After any such fix run `npm run sim` and compare with BALANCE.md.

`detective/` is the template for everything technical (hub, rooms, store, sockets, sessions, lobby, debug API, tests). Copy and adapt its files; never import from it and never modify it. `express/` is the reference for the e2e setup (`playwright.config.ts`, `e2e/helpers.ts`), for a staged reveal player (`express/src/game2/revealPlayer.ts`, `revealFlow.ts`) and for bots in a local session. `ashen-veil/` is the reference for procedural SVG card art (`ashen-veil/src/ui/art/`, `ui/components/Card.tsx`).

---

## 1. Pillars

1. **Nobody waits.** Both players hire at the same time. The only shared moment is the battle, and it is a show.
2. **The deck is the economy, the table is the army.** Deck cards bring coins and tricks; employees sit on the board and stay between rounds. Every coin goes to one or the other.
3. **Hidden until the conference room.** A phone never receives what the other branch hired, bought or queued this round. The battle reveals both offices at once.
4. **One log, two phones.** The battle is computed once on the server from a seed. Both phones replay the same event list, each from its own side.
5. **Readable at 360 px.** A board is seven small tiles with two numbers and a few pips. Everything else is one tap away in a sheet.
6. **The show is in the details.** Abilities are the gags: chili on the floor, a stapler in jelly, Toby being blamed for everything.

---

## 2. Rules (exact)

All numbers live in `RULES` (`src/shared/constants.ts`) and `cards.json`. This section explains them; the code is the reference.

### 2.1 Components

- **Budget** (health): 40 per branch.
- **Employees**: 39, on floors 1-5 (8, 9, 10, 6, 6). Each has attack/health, a department, keywords and at most one ability. Three tokens exist only in battles.
- **The pool** (shared): 8 / 7 / 6 / 5 / 4 copies of every employee of floor 1 / 2 / 3 / 4 / 5.
- **Deck cards**: 16 market cards, 3 copies of each in a shared supply, plus two starter cards.
- **Starting deck** of each player: 7 «Кава з автомата» (+1 coin) and 3 «Спам у пошті» (does nothing), shuffled.
- **Departments** (7): Продажі, Бухгалтерія, Керівництво, Склад, HR, Рецепція, Інші.

### 2.2 Setup

Phase `setup`: each seat has a branch (seat 0 «Скрентон», seat 1 «Стемфорд»; either may switch to a free one of the four, purely cosmetic). Both press «Почати» → round 1.

### 2.3 A round

Phase `recruit`, both players at once, hidden from each other:

1. **Stipend.** Coins are set to the stipend of the round: 2, 2, 3, 3, 4, 4, then 5 every round. The rest of a round's coins comes from the hand, so the deck is what makes an economy grow. Coins never carry over.
2. **Floor price drops** by 1 (from round 2, not below 0).
3. **Market.** Unless the player froze it, the old market returns to the pool and a new one is rolled. A frozen market keeps its cards and only fills empty slots; the freeze then ends.
   - employee slots by floor: 3, 4, 4, 5, 5; each slot draws from the pool copies of all employees of the player's floor or lower, weighted by copies left;
   - 3 deck-card slots, drawn from the supply the same way.
4. **«На початку раунду»** abilities (Девід Воллес).
5. **Draw 5.** When the deck is empty the discard pile is shuffled into a new deck. A card **without a target resolves at once**: its coins are added, and an event card is queued for the battle (the «+1 монета» some events carry is paid now). A card **with a target** (a trick) waits in the hand.
6. The player acts in any order, any number of times (section 2.4), then presses «На планірку!». Ready can be taken back until the other player is ready too.
7. When both are ready: **«Наприкінці найму»** abilities (left to right), every card of the round goes to the discard pile (unplayed tricks too), then the battle (2.6), then the damage (2.7), then the next round.

### 2.4 Actions

| Action | Cost | Rule |
|---|---|---|
| Hire | 3 | The employee leaves the market and sits at the **right end** of the board. «Після найму» fires. Board limit 7; a hire into a full board is allowed only when it completes a triple. |
| Buy a deck card | its cost (1-4) | It goes **on top of the deck**: it is drawn next round, then cycles normally. |
| Sell | +1 | The employee returns to the pool (a golden one returns 3 copies). |
| Move | free | Any employee to any position. |
| Refresh | 1 | The whole market (employees and cards) returns and is rolled anew. Ends a freeze. |
| Freeze / unfreeze | free | Keeps the current market for the next round. |
| Floor up | 4 / 6 / 7 / 8 for floor 2 / 3 / 4 / 5 | The price of the next floor falls by 1 every round. The market changes on the next roll. |
| Play a trick | free | From the hand onto one own employee. |
| Shredder | 1, once a round | One card of this round (played or in hand) leaves the deck for good. Its effect this round stays. |
| «Премія місяця» | free | See 2.5. While a pick is pending no other action and no ready are accepted. |

**«Свої».** Many deck cards have a department and an extra line. It applies when the card resolves and the player has at least one employee of that department on the board at that moment. Cards that resolve on the draw look at the board as it stands at the start of the round; tricks look at it when they are played.

### 2.5 «Працівник місяця»

Three plain copies of one employee on the board merge at once into one golden employee at the place of the leftmost copy: double base stats plus every buff the three had, all their keywords, a doubled ability (`textGold`). The merge happens after the third copy's «Після найму».

The reward: three different employees of the **next floor** (the player's floor + 1, at most 5) are taken from the pool and offered; the player picks one for free (it sits at the right end, «Після найму» fires), the others return. No employees left on that floor → no reward.

### 2.6 The battle («планірка»)

Pure function `runBattle` in `src/engine/battle.ts`. Seed = `mix(game seed, round)`. Works on copies: **nothing that happens in a battle changes a board**, except that keywords given by tricks «на наступну планірку» expire after it.

1. **Initiative.** The side with more employees goes first; equal → seeded coin.
2. **Deck events**, the first side's then the other's, each side in play order. Deaths are resolved after every card.
3. **«Вихід на планірку»** abilities, the first side's then the other's, left to right, for the employees present at that moment. Deaths are resolved after every ability.
4. **Attacks**, the sides alternate, the first side starts:
   - the attacker is the leftmost employee of the side that has not attacked in this lap and has attack above 0; when all such have attacked, a new lap starts. A side with no attack above 0 passes; two passes in a row end the battle as a draw;
   - the target is random among the enemy's «відповідальний за все», or among all enemies when there are none;
   - both deal their attack to each other at the same time. «Розсилка всім» also hits the target's two neighbours (they do not hit back);
   - «Понаднормові»: a second attack right away, with a new target, if the attacker is still standing.
5. **Damage.** «На лікарняному» absorbs one whole hit and is gone. Otherwise health drops; a hit from a «токсичний» employee that got through fires the victim whatever its health. An employee with a «коли дістає шкоди й тримається» ability triggers when it survives.
6. **Deaths** are resolved after every attack, event and ability, in a loop until nobody is at 0:
   - all employees at 0 or less leave together; order: the acting side first, left to right;
   - for each: its «Звільнення» (twice with «Кевін за барною стійкою» on its side, three times with the golden one), then «Повернення» (a fresh copy with base attack, 1 health, without the keyword), then the «коли звільняють союзника» abilities of its side;
   - summons appear where the dead one stood, as far as the 7 seats allow.
7. **End.** One side empty → the other wins. Both empty, a double pass or 400 attacks → a draw.

«Найсильніший ворог» = highest attack, then highest health, then leftmost. Attack never drops below 0.

### 2.7 Damage to the branch

The loser's budget drops by **the winner's floor + the floors of the winner's survivors** (tokens count as floor 1, a golden employee counts once) **+ quarter pressure**: +1 in round 9, +2 in round 10, and so on. A draw costs nothing.

### 2.8 The end

- A budget at 0 or less → that branch loses. Only the loser of a battle takes damage, so both cannot fall together.
- After the battle of **round 14** the higher budget wins. Equal budgets → the winner of the last battle that was not a draw. No such battle → a draw («Злиття філій»).
- `done`: both press «Ще партію» → a new game with a new seed and the same branches, straight into round 1.

### 2.9 Keywords and trigger words

| Code | On the card | Meaning |
|---|---|---|
| `taunt` | Відповідальний за все | must be attacked first |
| `shield` | На лікарняному | the first hit of the battle does nothing |
| `toxic` | Токсичний | any hit that gets through fires the victim |
| `overtime` | Понаднормові | attacks twice in a row |
| `reborn` | Повернення | comes back once with 1 health |
| `cleave` | Розсилка всім | also hits the target's neighbours |

| Trigger | Wording | When |
|---|---|---|
| `hire` | Після найму | once, when the employee sits down (bought or picked as a reward) |
| `turnStart` | На початку раунду | step 4 of the round |
| `turnEnd` | Наприкінці найму | when both are ready, before the battle |
| `cardBought` | Коли купуєш картку в колоду | every deck card bought while on the board |
| `friendSold` | Коли продаєш іншого працівника | |
| `battleStart` | Вихід на планірку | step 3 of the battle |
| `fired` | Звільнення | on death in a battle (selling is not «звільнення» for abilities) |
| `friendFired` | Коли звільняють союзника | |
| `hurt` | Коли дістає шкоди й тримається | |

The full card list with numbers is `docs/CARDS.md` (generated from `cards.json` by `npm run cards`).

### 2.10 Why this is 20-30 minutes

The sim's games last 9 rounds on average, 90% of them 7-12 (BALANCE.md). A round is 1-2.5 minutes of hiring plus a 15-25 second battle at ×1.

---

## 3. Screens and flows

Portrait only, 360x640 up to Pixel 7 (412x915). Root `height: 100dvh`, no page scroll in the game screen; sheets scroll inside. Every screen root has the `data-testid` given in its heading. Touch targets at least 44 px, except board tiles (48x64) which are their own target.

Flow: `title` → (`lobby` →) `setup` → `game` (recruit ⇄ battle overlay) → `result` → again.

### 3.1 Title (`title-screen`)

```
┌──────────────────────────────────┐
│                                  │
│        ВЕЛИКА ПЛАНІРКА           │
│      Паперова війна філій        │
│  Дві філії. Один бюджет. Хтось   │
│     піде під оптимізацію.        │
│                                  │
│  [ Твоє ім'я______________ ]     │
│                                  │
│  ┌────────────────────────────┐  │
│  │   Кімната 1111             │  │
│  │ Обоє тиснете сюди…         │  │
│  └────────────────────────────┘  │
│  [ Нова кімната ] [ За кодом ]   │
│                                  │
│  Проти бота:                     │
│  [Стажер] [Помічник] [Менеджер]  │
│                                  │
│  [ Продовжити партію ]  (if any) │
│  [ Як грати ]                    │
└──────────────────────────────────┘
```
As detective's title: name is kept in `localStorage` (`office.name`), «Кімната 1111» joins or creates the home room, the open rooms list appears under the buttons when there are any. «Проти бота» has three levels (`UI.botIntern`, `UI.botAssistant`, `UI.botManager`, each with its hint line under the row on tap-and-hold or as a caption of the chosen one) and starts a local session (section 9). «Продовжити партію» shows when `office.session` or `office.local` holds a game.

### 3.2 Lobby and setup (`lobby-screen`, `setup-screen`)

Lobby (one seat taken): `UI.lobbyWait`, the room code, `UI.lobbyShare`, «Вийти». It turns into setup when the second seat is taken.

```
┌──────────────────────────────────┐
│ Хто яка філія?            [Вийти]│
│ Це лише вивіска: працівники в    │
│ усіх однакові.                   │
│ ┌──────────────┐┌──────────────┐ │
│ │ ● СКРЕНТОН   ││   СТЕМФОРД   │ │
│ │ Ти           ││ Оля          │ │
│ └──────────────┘└──────────────┘ │
│ ┌──────────────┐┌──────────────┐ │
│ │   ЮТІКА      ││   НАШУА      │ │
│ └──────────────┘└──────────────┘ │
│  «Електричне місто. Тут навіть   │
│   степлер у желе працює.»        │
│                                  │
│        [    Почати    ]          │
│     Чекаємо на Олю…              │
└──────────────────────────────────┘
```
Tap a free branch → `branch` intent (clears both start flags). «Почати» → `start`. In solo the bot starts at once.

### 3.3 Game, recruit (`game-screen`, `data-phase="recruit"`)

```
┌──────────────────────────────────┐ 0
│ Р4  ♥32  ●7  ⌂2   Оля ♥28 ✓  ≡  │ top bar 40
├──────────────────────────────────┤
│ РИНОК ПРАЦІ                      │ 14
│ ┌─────┐┌─────┐┌─────┐┌─────┐     │
│ │ ico ││ ico ││ ico ││ ico │     │ staff row
│ │Джим ││Кевін││Тобі ││Ерін │     │ tile 64x84
│ │3   3││2   4││1   5││1   3│     │
│ └─────┘└─────┘└─────┘└─────┘     │
│ КАНЦЕЛЯРІЯ                       │ 14
│ ┌────────┐┌────────┐┌────────┐   │ card row
│ │②Премія ││③Данді  ││①Довідка│   │ tile 108x44
│ └────────┘└────────┘└────────┘   │
│ [↻ Оновити 1][❄ Притримати][⌂ 5]│ buttons 40
├──────────────────────────────────┤
│ МІЙ ОФІС   тягни, щоб переставити│ 14
│ ┌───┐┌───┐┌───┐┌───┐┌───┐┌╌╌╌┐┌╌╌╌┐
│ │ico││ico││ico││ico││ico│╎   ╎╎   ╎ board row
│ │2 4││3 3││1 5││4 4││2 3│╎   ╎╎   ╎ tile 48x64
│ └───┘└───┘└───┘└───┘└───┘└╌╌╌┘└╌╌╌┘
├──────────────────────────────────┤
│ РУКА            Колода 6 · Скид 4│ 14
│ ┌────┐┌────┐┌────┐┌────┐┌────┐ ✂ │ hand row
│ │кава││кава││спам││Данді││кава│   │ tile 56x52
│ │ +1 ││ +1 ││  · ││ ГРАЙ ││ +1 │   │
│ └────┘└────┘└────┘└────┘└────┘   │
├──────────────────────────────────┤
│      [   НА ПЛАНІРКУ!   ]        │ 52
└──────────────────────────────────┘ ≤ 560
```

- **Top bar**: round, my budget, my coins (the number bumps when it changes), my floor; the opponent chip (name, budget, a tick when ready) opens the opponent sheet; `≡` opens the menu (how to play, history, leave).
- **Employee tile** (market 64x84, board 48x64): a department-coloured frame, the icon, attack bottom-left (sword-blue disc), health bottom-right (red disc), up to three keyword pips on the top edge (taunt = shield-shaped outline of the whole tile, shield = plaster-cross pip, toxic = green drop, overtime = double chevron, reborn = loop, cleave = fan), a floor number in the top-left corner on market tiles, a golden frame and a small star for «Працівник місяця». A market tile also shows the short name under the icon; a board tile shows no text.
  - A market tile gets a `×2` badge when I own one copy and a pulsing `×3` badge when hiring it completes a triple.
  - A tile I cannot afford is dimmed (still tappable for inspect).
- **Deck-card tile**: cost disc, name, a department stripe, a small kind glyph (coin, target, lightning for events). The «Свої» stripe glows when my board has that department.
- **Buttons**: refresh (shows the price, or `UI.refreshFree`), freeze (toggle, the market gets a frost border), floor up (shows the price; `UI.upMax` on floor 5).
- **Hand row**: every card drawn this round in draw order. Resolved cards are dimmed with what they gave (`+1`, `⚡` for a queued event). Tricks are bright with `ГРАЙ`. More than five cards → the row scrolls horizontally. The deck/discard counters open the deck sheet. `✂` is the shredder.
- **Ready button**: `UI.ready`. When ready: the screen dims, `UI.readyWait`, and the button becomes `UI.readyUndo`.

**Tap flows** (the must-have path; every action is reachable by taps only):

| Tap | Result |
|---|---|
| market employee | inspect sheet: big card (icon, name, department, floor, stats, keywords with their explanations, ability text, flavour), button `UI.buy`. One more tap hires. |
| market deck card | inspect sheet: text, «Свої» line with its state, `UI.buyCardHint`, button `UI.buyCard`. |
| board employee | inspect sheet with the current stats (buffed numbers green), buttons `UI.moveLeft`, `UI.moveRight`, `UI.sell` (confirm). |
| trick in the hand | target mode: the board tiles pulse, a banner `UI.handPlayHint`; tap an employee → `play`; tap elsewhere or `UI.handCancel` → back. |
| resolved card in the hand | inspect sheet (read only). |
| `✂` | shredder sheet: the cards of this round as a list; tap one → `shred`. Disabled with `UI.shredDone` after one use, or without a coin. |
| deck / discard counters | deck sheet: three groups (`UI.deckInDeck`, `UI.deckInDiscard`, `UI.deckPlayed`), cards grouped with counts. |
| opponent chip | opponent sheet: their budget, floor and the board they fielded in the last battle (`UI.oppBoardNone` before the first). |
| ready | if a trick is still in the hand or 3+ coins are left: a confirm (`UI.readyUnplayed` / `UI.readyCoins`). |

**Drag** (should-have, on top of the taps): press a board tile for 150 ms and drag it along the row → the others slide, release → `move`. Drag a market employee onto the board row → `buy`, then `move` to the drop position. Pointer events, `touch-action: none` on the tiles, no library.

**«Премія місяця»** (`bonus-sheet`, modal, cannot be dismissed): `UI.bonusTitle`, `UI.bonusHint`, three market-size tiles; tap one to inspect, `UI.bonusPick` to take. It appears whenever `view.me.bonus` is not null, also after a reconnect.

Errors come back as `rejected` frames and show as a toast with `errorText(code)`. The UI also disables what it knows is impossible (no coins, full board), so errors are rare.

### 3.4 Game, battle (`battle-screen`, an overlay of the game screen)

Shown whenever `view.battle !== null`. Section 4 defines the script.

```
┌──────────────────────────────────┐
│ ПЛАНІРКА №4          ×1 ×2 ×4 ⏭ │ controls 40
│ Оля · Стемфорд        ♥28 ▓▓▓▓░░ │ their bar 28
│ ┌───┐┌───┐┌───┐┌───┐┌───┐        │
│ │ico││ico││ico││ico││ico│        │ their row (centred)
│ │3 3││2 4││4 4││1 2││5 3│        │ tile 48x64
│ └───┘└───┘└───┘└───┘└───┘        │
│                                  │
│      ⚡ Оля: «Пожежна тривога»   │ centre band 120:
│            −1  −1  −1            │ event banners, floating numbers
│                                  │
│ ┌───┐┌───┐┌───┐┌───┐             │
│ │ico││ico││ico││ico│             │ my row (centred)
│ │2 4││3 3││1 5││4 4│             │
│ └───┘└───┘└───┘└───┘             │
│ Я · Скрентон          ♥32 ▓▓▓▓▓░ │ my bar 28
│                                  │
│  (result card appears here)      │
└──────────────────────────────────┘
```
My office is always at the bottom, left to right as on my recruit screen; the opponent's row is at the top in the same left-to-right order (not mirrored), so "leftmost attacks first" reads the same on both rows.

After the last beat the **result card** slides up over the lower third:

```
│ ┌──────────────────────────────┐ │
│ │ Планірку виграно!            │ │
│ │ Бюджет суперника: −7         │ │
│ │ Поверх 3 + ті, хто встояв    │ │
│ │ [ Ще раз ]        [ Далі ]   │ │
│ └──────────────────────────────┘ │
```
«Далі» sends `seen` and the overlay closes onto the next round's recruit screen (already dealt), or onto the result screen when the game is over. «Ще раз» replays from the start. Tapping an employee during or after the battle opens its inspect sheet (read only) and pauses the playback.

### 3.5 Result (`result-screen`), phase `done` and battle seen

```
┌──────────────────────────────────┐
│        ФІЛІЯ ВИСТОЯЛА!           │
│ Стемфорд іде під оптимізацію.    │
│ Скрентон святкує тортом…         │
│                                  │
│  Скрентон ♥12      Стемфорд ♥−3  │
│  Раундів: 9   Працівників міс.: 2│
│                                  │
│  Хроніка: ●●○●—●●○● (per round)  │
│                                  │
│  Останній офіс                   │
│  ┌───┐┌───┐┌───┐┌───┐┌───┐┌───┐  │
│  └───┘└───┘└───┘└───┘└───┘└───┘  │
│  (their last office under it)    │
│                                  │
│  [ Ще партію ]   [ На головну ]  │
│  Чекаємо на Олю…                 │
└──────────────────────────────────┘
```
Texts: `winTitle/winText`, `loseTitle/loseText`, `drawTitle/drawText` with branch names. The chronicle is one dot per round from `view.history`: filled = I won, hollow = I lost, dash = draw; tap → a tooltip with the damage. The opponent's last office is `view.opp.board`.

### 3.6 Connection states

As detective: a thin banner under the top bar for `reconnecting` (`UI.linkReconnecting`), a blocking card for `offline` (`UI.linkOffline`), a banner when the partner is away (`UI.partnerAway`). Recruit actions are disabled while the link is not `online`. The battle overlay keeps playing from the data it has.

### 3.7 How to play (sheet)

`HOW_TO` from `uk.ts`, rendered as headed paragraphs; `fmt` fills `{health}`, `{staffCost}`, `{refreshCost}`, `{sellValue}`, `{shredCost}`, `{pressureFrom}`, `{maxRounds}` from `RULES`. Under it: the six keywords with their pips, and a button that opens `docs/CARDS.md`'s content as a browsable gallery (all employees by floor, all deck cards) built from `cards.json`.

---

## 4. The battle log and its playback

### 4.1 The log

`BattleRecord` (types.ts): `start` (both boards before anything), `log: BattleEvent[]`, `final`, `first`, `floors`, `events`, `winner`, `damage`, `health`. Every unit has a `uid`; summoned tokens get new uids. Events:

| `t` | Fields | Meaning |
|---|---|---|
| `event` | `seat, card` | a deck event card fires |
| `trigger` | `uid, why` | an ability lights up (`start`, `fired`, `hurt`, `friendFired`, `reborn`); for `fired`/`reborn` the unit has already left the row |
| `attack` | `uid, target, also[]` | a lunge; `also` = neighbours hit by «розсилка всім» |
| `hit` | `uid, n, blocked, hp` | damage number; `blocked` = «лікарняний» took it |
| `stat` | `uid, atk, hp` | new values after a buff or a debuff |
| `kw` | `uid, kw[]` | the new full keyword list |
| `die` | `uids[]` | these leave together |
| `summon` | `seat, at, unit` | a unit appears at index `at` of that side |
| `end` | `winner, damage, health` | always last |

The log is replayable without the engine: applying the events in order to `start` gives `final`.

### 4.2 The script (`src/game/battleScript.ts`, pure, WS1)

```ts
export interface Beat {
  kind: 'intro' | 'event' | 'ability' | 'attack' | 'deaths' | 'summon' | 'end';
  ms: number;                               // duration at speed ×1
  events: BattleEvent[];                    // what plays inside this beat
  after: [BUnitSnap[], BUnitSnap[]];        // both rows once the beat is over
}
export function battleScript(b: BattleRecord): Beat[];
export function applyEvent(rows: [BUnitSnap[], BUnitSnap[]], e: BattleEvent): [BUnitSnap[], BUnitSnap[]];
```
Grouping, in log order:
- `intro` (900 ms): no events; shows `UI.battleTitle` and `UI.battleFirst`.
- `event` (1000 ms): an `event` and everything up to the next `event`, `trigger`, `attack`, `die` or `end`.
- `ability` (650 ms): a `trigger` and everything up to the next boundary. A `trigger` with `why: 'hurt'` or `'friendFired'` does not open a beat when it follows a `hit` or a `die` inside an attack or deaths beat: it stays in that beat.
- `attack` (700 ms): an `attack` and its `hit`, `kw`, `stat`, `trigger(hurt)` events.
- `deaths` (450 ms): a `die`; a following `trigger(fired | reborn)` opens its own `ability` beat; `summon`s that follow a trigger stay in that trigger's beat.
- `end` (1200 ms).

`after` of the last beat equals `record.final` (unit test over 200 seeded battles).

### 4.3 The player (`src/game/battlePlayer.ts` + `ui/screens/BattleScreen.tsx`, WS3)

- A small state machine: `{ beat: number; playing: boolean; speed: 1 | 2 | 4 }`, advanced by one `setTimeout` per beat (`ms / speed`). Rows render from `beats[i - 1].after` plus the transient effects of the current beat.
- Effects (CSS transforms and the Web Animations API, 60 fps on a mid-range phone, no canvas):
  - attack: the attacker's tile moves 70% of the way to the target (180 ms out, 120 ms hold, 180 ms back), the target shakes; `also` targets get a paper-wave arc;
  - hit: a red `−n` floats up and fades; blocked → the plaster-cross pip pops with `0`;
  - stat: the changed number flashes green (up) or grey (down);
  - trigger: the tile glows in its department colour and the ability's short icon pops above it;
  - die: the tile turns into a pink dismissal slip, tilts and falls (450 ms);
  - summon: a tile drops in from above; the row re-centres with a 200 ms slide;
  - event: a sticky note with the card name slides into the centre band from the owner's side;
  - end: the loser's budget bar drains by `damage` with a count-down; the result card slides up.
- Controls: `×1 ×2 ×4` (remembered in `localStorage` `office.speed`), skip (jumps to the last beat and the result card), replay.
- `prefers-reduced-motion`: no lunges or falls, 250 ms cross-fades per beat.
- When a new `view.battle` arrives the player starts by itself. A reconnect during a battle restarts it from the intro (the view still has the battle until `seen`).

---

## 5. State model and engine

`GameState` and all its parts are in `types.ts`. Notes for the builders:

- `players[seat].deck`: the top is the **end** of the array.
- `rs` is the running generator state for everything random in the recruit phase (`rngStep`); the battle uses its own generator seeded with `mix(seed, round)`. The engine has no other randomness and no clock.
- `pool` and `supply` count what is **not** in a market, on a board, in a deck or offered as a reward. Invariant (unit test): for every employee, pool + both markets + both boards (golden = 3) + pending rewards = its copies.
- `battle` is only the last battle. `players[seat].seen` says whether that seat has watched it.
- `startRound` deals in seat order 0,1 in odd rounds and 1,0 in even rounds.

API:
```ts
newGame(seed: number, branches?: [BranchId, BranchId]): GameState            // phase 'setup'
applyIntent(state: GameState, seat: Seat, intent: Intent): IntentOutcome     // pure
applyIntentMut(state: GameState, seat: Seat, intent: Intent): IntentError | null   // in place: sim and tests only
viewFor(state: GameState, seat: Seat): GameView
runBattle(input: BattleInput): { record: BattleRecord; uidNext: number }
botStep(view: GameView, level: BotLevel): Intent
```

Intents and their errors (all in `types.ts`):

| Intent | Phase | Errors |
|---|---|---|
| `branch {id}` | setup | `branch_taken`, `unknown` |
| `start {on}` | setup | |
| `buy {slot}` | recruit | `bad_slot`, `no_coins`, `board_full` |
| `buyCard {slot}` | recruit | `bad_slot`, `no_coins` |
| `sell {uid}` | recruit | `no_unit` |
| `move {uid, to}` | recruit | `no_unit`, `bad_slot` |
| `refresh` | recruit | `no_coins` |
| `freeze {on}` | recruit | |
| `up` | recruit | `max_floor`, `no_coins` |
| `play {hand, target}` | recruit | `bad_card`, `bad_target` |
| `shred {from, index}` | recruit | `already_shredded`, `bad_card`, `no_coins` |
| `pick {option}` | recruit | `no_bonus`, `bad_slot` |
| `ready {on}` | recruit | `pick_first` |
| `seen` | any | |
| `again {on}` | done | |

Every recruit intent except `ready` and `seen` returns `is_ready` while the seat is ready, and `pick_first` while a reward is pending (except `pick`). A wrong-phase intent returns `bad_phase`.

`server/parse.ts` (WS2) validates the shape of every intent before the engine sees it: known `t`, integers in range (`slot` 0-4, `to` 0-6, `hand` 0-19, `index` 0-29, `option` 0-2, `uid` a positive integer below 1e9), `from` one of the two strings, `id` one of `BRANCHES`, booleans for `on`. Anything else → `bad_frame`.

---

## 6. Redaction (what a phone may know)

`viewFor` builds the view field by field. A seat receives:

| About me | About the opponent |
|---|---|
| everything in `MyView`: coins, board, hand, the cards of this round, my deck and discard **sorted by id** (contents yes, order no), my market, freeze, queued events, pending reward | `branch`, `health`, `ready` |
| | `floor` **as of the last battle** (the final floor in `done`) |
| | `board`: what they fielded in the **last battle** (its `start` snapshot), `[]` before the first |

Public to both: `round`, `phase`, `start`, `history`, `winner`, `again`, and the last `BattleRecord` while the seat has not sent `seen` (it shows both boards and both sides' event cards: the battle is the reveal).

Never sent: `seed`, `rs`, `uid`, `pool`, `supply`, the opponent's coins, hand, deck, discard, market, current board and its order, current floor, queued events, pending reward, `golds`.

Tests (WS1, `view.test.ts`): for a state in the middle of a recruit where seat 1 has hired, moved, bought a card, gone up a floor and queued an event, `JSON.stringify(viewFor(s, 0))` is deeply equal to the view taken before those intents (so it holds none of seat 1's new uids, cards or the new floor). After seat 1 presses ready the only difference is `opp.ready`. The view never has the keys `seed`, `rs`, `pool`, `supply`.

---

## 7. Wire protocol, hub, persistence

### 7.1 Frames

`src/shared/wire.ts`: the same frames as detective without `wrong`; `welcome.app` is `'office-hub'`. Client frames are limited to 4096 bytes. Server `state` frames are not limited (a frame with a battle is 4-9 KB; an average battle log has about 50 events, the longest seen 140).

### 7.2 Who gets a state frame

After every accepted intent the hub builds both views and sends a `state` frame to a seat **only when that seat's room view differs from the last one sent to its socket** (compare the JSON strings; keep the last string per socket). So the other phone hears nothing about hires, and gets a frame when `opp.ready` flips, when the round resolves, or when a seat connects, disconnects or renames. On `seated` and `rejoin` the frame is always sent. `rev` counts accepted room changes as in detective; a client ignores a frame whose `rev` is lower than the last one it applied.

### 7.3 Hub

Copy from detective: `server/hub.ts`, `rooms.ts`, `store.ts`, `static.ts`, `lanInfo.ts`, `parse.ts`, `qrcode-terminal.d.ts`, `testkit.ts`, and adapt:

- default port **5221** (`HUB_PORT`); `PORT` env and CLI flags as detective: `--port --host --dist --data --no-static --no-qr --no-save --code`, plus `--seed <n>` (fixed game seeds for e2e: game k of a room uses `seed + k`);
- the home room **1111** always exists (as in detective); other rooms get four letters of `ROOM_CODE_ALPHABET`;
- a room starts its game (`newGame(seed)`, phase `setup`) when the second seat is taken; the seed is `crypto.randomInt(2 ** 31)` unless `--seed`;
- banner lines from `HUB` in `uk.ts`, LAN urls and the QR as detective; `/healthz` → `ok`; static files from `dist/`;
- no bots in the hub. Solo play is local (section 9).

### 7.4 Persistence and reconnect

As detective: one file `.rooms/<CODE>.json` per room, atomic write, debounced 200 ms, flushed on close.
```ts
interface SavedRoom { v: 1; code: string; seats: [{ name: string; token: string } | null, { name: string; token: string } | null];
  game: GameState | null; savedAt: number }
```
Restored on start when `game === null || game.v === 1` and every employee and card id in it exists in `cards.json` (a content change must not crash a restored room: such a file is skipped). The client keeps `{ code, token }` in `localStorage` `office.session`, reconnects with backoff and sends `rejoin`; a hub restart is the same path. After a rejoin the phone gets its full view: the recruit state as it left it, or the unseen battle.

---

## 8. Client

Structure as detective: `src/main.tsx`, `App.tsx` (screen switch on the snapshot), `state/store.ts` (zustand: snapshot, ui state), `state/profile.ts`, `game/sessionHost.ts`, `game/debugApi.ts`, `session/*`, `platform/*` (viewport, wake lock), `ui/screens/*`, `ui/components/*`, `ui/art/*`, `styles/*`.

- The UI renders from `GameView` only and sends intents. It never imports the engine. `localSession.ts` (which does) is loaded with `await import()` so the online bundle path does not need it.
- **Optimistic UI: none.** Every tap sends an intent and the screen updates from the next view (LAN latency is a few ms). The one local state is the drag in progress.
- Toasts from view diffs (`game/diff.ts`, pure, WS3): a new golden employee (`toastGold`), a new floor (`toastFloor`), the opponent becoming ready (`toastOppReady`), the first round with pressure (`toastPressure`).
- Wake lock on during a game. `visualViewport` handling as detective.

### 8.1 Debug API (`?debug`, `window.__office`)

Installed only with `?debug` in the URL. It works through the session, so it can do nothing a phone cannot.
```ts
interface OfficeDebug {
  state(): Snapshot;
  view(): GameView | null;
  send(intent: Intent): Promise<void>;          // resolves on the next snapshot or after 3 s
  solo: { start(level: BotLevel, seed?: number): Promise<void> };
  bot: {
    step(level?: BotLevel): Promise<Intent>;    // plays ONE intent for my seat with the bot's brain
    turn(level?: BotLevel): Promise<void>;      // repeats step until my seat is ready (max 200 intents)
  };
  battle: { skip(): void; speed(n: 1 | 2 | 4): void; beat(): number; beats(): number };
  play(rounds?: number): Promise<void>;         // for each round: bot.turn, wait for the battle, skip, seen; stops at `done`
  net: { cut(ms: number): void };               // online only
  fixture(name: string): void;                  // only with ?fixture: swaps in a fixture view (section 12, WS3)
}
```
`bot.step` imports `ai/bots.ts` dynamically. The API never exposes the opponent's hidden state because the client does not have it.

### 8.2 Look

A paper-company office at dusk: warm paper, manila folders, blue ballpoint, sticky notes, a pink dismissal slip. No logos, no photos, nothing drawn after a real person.

- Tokens (`styles/tokens.css`): `--paper #f3ecdd`, `--paper-2 #e7dcc5`, `--ink #22303c`, `--ink-2 #5a6672`, `--line #c9bba0`, `--coin #e2a400`, `--budget #c8433a`, `--good #2e8b57`, `--gold #d9a514`, `--slip #f2a7b5`, `--frost #8fc7e8`.
- Departments (frame and stripe colours): sales `#2f6fb5`, acc `#2e8b6a`, mgmt `#7a4fb0`, wh `#b5762f`, hr `#7d8792`, rec `#d4578a`, misc `#b89b1e`. Each also has a glyph (briefcase, calculator, tie, box, folder, phone, question mark) so colour is never the only cue.
- Fonts (bundled, no network): `@fontsource/rubik` 5.3.0 (UI and numbers, weights 400/500/700, Cyrillic subset) and `@fontsource/caveat` 5.3.0 (flavour lines, sticky notes).
- Background: a flat paper texture made with two CSS gradients; the battle screen darkens it and adds a long conference table as one rounded rectangle between the rows.
- **Icons** (`src/ui/art/`): one inline SVG component per employee, token and deck card, drawn after the `icon` description in `cards.json`: 64x64 viewBox, flat shapes, three or four colours (the department colour, ink, paper, one accent), 2 px ink outlines, no gradients, no faces or bodies. `art/index.ts` maps id → component; a missing id falls back to the department glyph and logs a warning in dev. Follow ashen-veil's `ui/art` structure (`useSvgId`, one file per group: `staff1.tsx` … `staff5.tsx`, `tokens.tsx`, `cards.tsx`, `glyphs.tsx`).
- Components: `UnitTile` (sizes `board` 48x64, `market` 64x84, `big` 160x210 for sheets), `DeckCardTile` (`row` 108x44, `hand` 56x52, `big`), `Sheet` (bottom sheet, max 80% height, scrolls inside), `Toast`, `CoinBadge`, `BudgetBar`.

---

## 9. Bots and solo play

`src/ai/bots.ts`, `botStep(view, level)`: one intent per call, from the bot's own `GameView` only.

- **«Стажер»** (`intern`, greedy): plays a trick on its highest attack; hires the highest-floor employee it can pay for; goes up a floor whenever it can pay; with a full board sells its lowest-floor employee when the market has one two floors higher; buys the most expensive deck card it can pay for; refreshes while it can still hire afterwards; never moves, freezes or shreds.
- **«Помічник менеджера»** (`assistant`): the manager's brain with its finer habits off (`ASSISTANT_TUNING`): floors two rounds late (3, 5, 7, 9), no economy-first rule, no shredder, no reordering, hoards deck cards up to 22. It hires and sells like the manager.
- **«Регіональний менеджер»** (`manager`): floors on a schedule (rounds 2, 4, 6, 8, or when the price is 1 or less); values every employee as printed stats + keyword values + an ability value + synergy with its board + triple progress; sells its weakest for a clearly better hire; in rounds 1-3 buys one economy card before staff; buys other deck cards by a round-dependent value table while its deck is under 11 cards (a lean deck wins, BALANCE.md); shreds «Спам»; refreshes while it can still hire; freezes a market with a triple piece or a prize it cannot pay for; orders the board (hitters first, shield-givers beside the best bodies) and checks four candidate orders with twelve simulated battles each against the board the opponent fielded last.

BALANCE.md has the win rates. The manager's choices are deterministic for a given view, so a bot turn always ends.

**Local session** (`src/session/localSession.ts`, WS1): implements `Session`; the engine runs in the browser; seat 0 is the human, seat 1 the bot.
- `create(name)` resumes the game in `localStorage` `office.local` (`{ v: 1, level, state }`) or starts `newGame(seed)`; the bot's `start` is sent at once.
- After every accepted human intent and after every round start the bot plays: it calls `botStep` and applies intents until its next intent is `ready`; that `ready` is applied **`BOT_READY_MS` = 6000 ms after the round started, or at once if the human is already ready** (so the bot never looks instant and never makes the human wait). The bot's `seen` and `again` are sent at once.
- The options take `{ level, seed, storage, readyMs, setTimeout }` for tests (`readyMs: 0`).
- The saved state is written after every change; a finished game is removed from storage when the player leaves it.
- There is no two-seats-on-one-phone mode: the recruit phase is hidden.

---

## 10. Project setup

`office/package.json` (versions pinned to what detective uses):
```json
{
  "name": "velyka-planirka",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "typecheck": "tsc -b --noEmit",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "sim": "tsx scripts/balance.ts 1000 --exp",
    "cards": "node scripts/cards-md.mjs",
    "hub": "tsx server/hub.ts --no-static",
    "lan": "npm run build && tsx server/hub.ts"
  },
  "dependencies": {
    "@fontsource/caveat": "5.3.0", "@fontsource/rubik": "5.3.0", "qrcode-terminal": "0.12.0",
    "react": "18.3.1", "react-dom": "18.3.1", "ws": "8.23.1", "zustand": "4.5.5"
  },
  "devDependencies": {
    "@playwright/test": "1.63.0", "@types/node": "22.10.2", "@types/react": "18.3.12", "@types/react-dom": "18.3.1",
    "@types/ws": "8.18.2", "@vitejs/plugin-react": "4.3.4", "tsx": "^4.19.2", "typescript": "5.6.3",
    "vite": "5.4.11", "vitest": "2.1.8"
  }
}
```
- Every script is a plain command chain with `&&` only (PowerShell through npm). No `rm`, no env-var prefixes, no shell globs.
- `tsconfig*.json`, `index.html`, `.gitignore`: copy from detective (`resolveJsonModule` is on there). The node tsconfig includes `server` and `scripts/*.ts`. `scripts/balance.ts` uses top-level await: the node tsconfig needs `"module": "ESNext"` and `"target": "ES2022"` (as detective's).
- `vite.config.ts`: as detective; dev port **5223**, proxy `/ws` → `ws://localhost:5221`, preview port **4223**, vitest `include: ['src/**/*.test.ts', 'server/**/*.test.ts']`.
- `playwright.config.ts`: as express; `E2E_PORT` default **4225**; data dir `.rooms-e2e`; projects `desktop` (1280x800, not `@small`/`@portrait`), `small` (360x640, mobile, touch, `@small` only), `portrait` (Pixel 7, `@portrait` only); `webServer.command`: `node -e "require('fs').rmSync('.rooms-e2e',{recursive:true,force:true})" && npx vite build && npx tsx server/hub.ts --port ${PORT} --host 127.0.0.1 --no-qr --data .rooms-e2e --seed 7`.
- `package-lock.json` is committed (the owner runs `npm ci`). Do not run `playwright install`; if no browser is present, e2e specs are written and type-checked but reported as not run.
- `public/`: `favicon.svg`, `icon.svg` (a coffee mug on a paper stack), `manifest.webmanifest` (name «Велика планірка», portrait, `--paper` background).
- Repo hub: add `{ id: 'office', dir: 'office', name: 'Велика планірка', port: 5221, kind: 'hub' }` to `GAMES` in `hub/launch.mjs` and a row to the table in `hub/README.md` (`| Велика планірка | 5221 | на двох, кімната 1111, або проти бота |`).
- Windows run: `cd $HOME\YearPercentageBot`, `git pull`, `npm run lan` (all games) or `cd office`, `npm ci`, `npm run lan`; phones open `http://<laptop-ip>:5221/`.
- `office/README.md` (Ukrainian, short): what the game is, how to start it, the two modes, the rules in ten lines.

---

## 11. Test plan

### 11.1 Unit (vitest)

`src/engine/battle.test.ts`
- initiative: more employees goes first; equal sizes give both seats over 200 seeds;
- attack order: left to right, a new lap after everyone attacked, a 0-attack employee never attacks, two sides of 0 attack → a draw;
- taunt is always the target while one stands; without taunt every enemy is hit over many seeds;
- shield absorbs one hit of any size and is gone; toxic fires through any health but not through a shield;
- overtime attacks twice and stops when the attacker falls; cleave hits the neighbours, who do not hit back;
- reborn returns once with 1 health and base attack; Чед returns with taunt and shield and without reborn;
- every `fired` ability (Рой, Кевін, Лонні, Анджела, Боб Венс, Гайд, Джо, навантажувач), every `battleStart` ability, `hurt` (Енді), `friendFired` (Двайт); Кевін за барною стійкою doubles and the golden one triples;
- summons respect the 7 seats and appear at the dead one's place;
- every event card, with and without «Свої»;
- determinism: the same input gives a deeply equal record; a battle never mutates its input boards;
- the log replays to `final` (through `applyEvent`); `end` is last and `health` matches `damage`;
- `heroDamage`: floors, tokens as 1, pressure from round 9.

`src/engine/engine.test.ts`
- `newGame`: 10 starter cards, pool and supply sizes, phase `setup`; branches must differ; both `start` → round 1 with shuffled decks, 5 cards drawn, markets of 3 + 3;
- the stipend table; coins do not carry over; coffee adds 1 on the draw; a trick waits in the hand;
- hire: cost, right end, the board limit, the triple exception, `hire` abilities (each one);
- buy a card: on top of the deck, drawn next round; Келлі grows;
- sell: +1, back to the pool (3 for a golden one), Чарльз grows;
- move, refresh (cost, free refresh from «Каса»), freeze (kept market, empty slots refilled, freeze ends), floor up (price table, the drop per round, floor 5);
- «Накладна» discount applies to the next hire only and expires with the round;
- «Свої» on the draw looks at the board of the round start; on a trick at play time;
- shredder: once a round, costs 1, from `played` and from `hand`, the card is gone for good;
- triple: merge position, stats (double base + buffs), keywords, the reward offer from the next floor, `pick`, the others return to the pool, everything blocked while pending; a reward that completes another triple;
- ready and un-ready; both ready → `turnEnd` abilities, discard, the battle, the damage, the next round;
- the end: budget ≤ 0; round 14 on budget, the tie-break, the full draw; `again` → a fresh game with the same branches;
- every error of the table in section 5; the pool invariant after 500 random legal intents; `applyIntent` never mutates its input.

`src/engine/view.test.ts`: section 6.

`src/content/cards.test.ts`: ids unique; every `ab.token`, `ab.dept`, effect name is known; every employee has `text`/`textGold` both empty or both set; golden text differs from the plain one when there is an ability; floors 1-5 hold 8, 9, 10, 6, 6; every market card has a positive cost; every string of `uk.ts` used with `fmt` has its placeholders; `HOW_TO` placeholders all resolve from `RULES`.

`src/ai/bots.test.ts`: in 50 seeded games per pairing every intent of both bots is accepted and every game reaches `done`; a bot turn takes at most 150 intents; `botStep` is deterministic for a view; the manager beats the intern in at least 80% of 200 games and the assistant in at least 60%.

`src/game/battleScript.test.ts`: section 4.2 (grouping examples, `after` of the last beat equals `final` over 200 battles, durations).

`src/session/localSession.test.ts`: a solo game runs to `done` with `readyMs: 0`; the bot is ready at once when the human is; save and resume; the view never contains the bot's hidden state.

`src/game/diff.test.ts`: the four toasts.

### 11.2 Hub (vitest, fake sockets as in detective `testkit.ts`)

Everything detective tests for rooms, tokens, limits, rate limits, restore and static files, adapted, plus:
- a recruit intent of seat 0 sends a `state` frame to seat 0 only; `ready` sends one to both; the round resolving sends both a frame with `battle`;
- no frame to seat 1 ever contains seat 0's hidden fields (scan the JSON of every frame in a scripted game for the uids and card ids seat 0 acquired during that round);
- `parse.ts`: every malformed intent → `bad_frame`;
- restore mid-recruit and mid-battle (unseen); a saved room with an unknown card id is skipped;
- `--seed 7` makes the first market of the home room reproducible.

### 11.3 End-to-end (Playwright, two browser contexts = two phones)

`e2e/helpers.ts`: `openTwo()`, `seatBoth()` (both into 1111 and through setup), `dbg(page)` (the `__office` handle), `finishRound(a, b)`.

- `hub-game.spec.ts`: two phones play a full game by `__office.play()` on both; both reach `result-screen` with opposite titles; «Ще партію» starts round 1.
- `recruit.spec.ts` (`@small`): by taps only: hire from the inspect sheet, move with the sheet buttons, sell, refresh, freeze, floor up, buy a deck card, play a trick on a target, shred a spam, the confirm on ready with coins left.
- `hidden.spec.ts`: while phone A hires and reorders, phone B's DOM and `__office.view()` do not change except the ready tick; after both are ready both see the same battle (`battle.beats()` equal, the same result card mirrored).
- `battle.spec.ts`: the overlay plays to the result card; `×4`, skip and replay work; «Далі» closes it; a reload during the battle shows it again from the intro.
- `reconnect.spec.ts`: `net.cut` mid-recruit keeps coins, board and market; a hub restart mid-game restores the room.
- `solo.spec.ts`: the three level buttons; a game against «Стажер» to the result screen through `__office.play()`; reload resumes.
- `bonus.spec.ts`: with `--seed 7` and a scripted line (found by the builder with the sim and written into the spec), a triple shows the reward sheet and the pick lands on the board.
- `layout.spec.ts` (`@small`, `@portrait`): for the fixtures `recruit-early`, `recruit-full` (7 on the board, 5 in the market, 8 cards in hand), `bonus`, `battle-mid`, `battle-end`, `result`: no horizontal scroll, the ready button inside the viewport, no board tile overlapping another, every text node at least 11 px.

---

## 12. Workstreams

Three streams. WS1 lands its **step 0** first (one commit: `package.json`, `package-lock.json`, tsconfigs, `vite.config.ts`, `playwright.config.ts`, `index.html`, `.gitignore`, `public/`, a placeholder `src/main.tsx`); WS2 and WS3 branch from that commit. After step 0 the three run in parallel; the only shared surface is the given contract.

### WS1 — scaffold, rules tests, solo play, battle script
Owns: the project scaffold (step 0), every `src/engine/*.test.ts`, `src/content/cards.test.ts`, `src/ai/bots.test.ts`, `src/session/localSession.ts` (+ test), `src/game/battleScript.ts` (+ test), `office/README.md`, bug fixes in the given engine files (each with a test and a line in `docs/DEVIATIONS.md`).
Done when: `npm run typecheck` and `npm test` pass; every item of 11.1 that names these files exists; `npm run sim` runs and its seat balance, manager-vs-intern and length numbers are within 3 points (0.3 rounds) of BALANCE.md; `npm run cards` reproduces `docs/CARDS.md` byte for byte; a solo game runs to `done` in a unit test.

### WS2 — hub and online session
Owns: `server/**`, `src/session/socket.ts`, `onlineSession.ts`, `fakeSocket.ts` (+ tests), `e2e/helpers.ts`, `e2e/hub-game.spec.ts`, `hidden.spec.ts`, `reconnect.spec.ts`, and the two lines outside the folder: `hub/launch.mjs` (`GAMES`), `hub/README.md` (table row).
Done when: all of 11.2 passes; `npm run lan` prints the banner with the QR on port 5221 and serves `dist/`; two browser tabs can sit in room 1111 and exchange intents; the per-seat send rule of 7.2 holds; a hub restart mid-game restores the room; `npm run lan` at the repo root lists and starts the game.

### WS3 — screens, art, battle player
Owns: `src/main.tsx`, `src/App.tsx`, `src/state/**`, `src/game/sessionHost.ts`, `debugApi.ts`, `diff.ts` (+ test), `battlePlayer.ts`, `src/platform/**`, `src/ui/**`, `src/styles/**`, `public/*.svg`, `e2e/recruit.spec.ts`, `battle.spec.ts`, `solo.spec.ts`, `bonus.spec.ts`, `layout.spec.ts`.
Until WS1 and WS2 merge, WS3 renders from fixture `GameView`s (`src/ui/fixtures.ts`: the six of 11.3, made by running the given engine and bots in a small script) behind `?fixture=name` with `?debug`, and writes a five-line local `battleScript` stub that it deletes on merge. The fixtures stay as the base of the layout spec.
Done when: every screen of section 3 matches its wireframe at 360x640 and on a Pixel 7; every row of the tap table works by touch only; drag reorder works on a touch device; the battle plays from a real `BattleRecord` with speed, skip and replay; all 60 icons are drawn (39 employees, 3 tokens, 18 cards); the debug API of 8.1 is complete; `npm run build` has no warnings about missing fonts or assets and the bundle loads nothing from the network except `/ws`.

### Integration (whoever merges last)
Merge order WS1 → WS2 → WS3. Then: `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, the e2e suite if a browser is installed, and one manual game on two phones through `npm run lan` at the repo root. Record anything that differs from this plan in `docs/DEVIATIONS.md`.

---

## 13. Decisions that are closed

- One ruleset, no options besides the cosmetic branch and the bot level (three levels).
- No timers. A round ends when both are ready.
- No hotseat mode: the recruit phase is hidden, so one phone cannot hold both seats.
- Employees cost 3 on every floor; only deck cards have different prices.
- Coins never carry over; the market rerolls for free every round; freeze is free.
- A draw in a battle costs nobody anything.
- The opponent sees my office only as it stood in the last battle.
- No sound in version 1 (the phones lie next to each other; a later version may add a stapler click).
