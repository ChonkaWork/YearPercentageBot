# «Кахлі» — build plan

A tile-drafting, pattern-building game for two phones and one laptop hub. Two potters each face a stove with painted tiles (кахлі): they take tiles from five trays, line them up on shelves, and at the end of every round each full shelf sets one tile into the stove. Tiles score for the neighbours they join; whatever does not fit a shelf breaks and costs points. About 20 minutes.

The genre is tile drafting with a personal 5x5 pattern board. **The mechanics and the numbers are the genre's classic two-player ones and must not drift** (the owner asked for them one to one): section 2 is the law, and the engine with its tests already implements it. **Everything else is our own**: the name, the theme, the five tile kinds and their motifs, the palette, the names of the things on the table, the arrangement of the kinds on the stove (section 2.9), every rule sentence and every piece of art. Builders must not "fix" names, art or the stove layout towards any published game.

**Clarity outranks flavour** (owner's requirement, section 4). The themed words are few and each one is drawn on the screen; a person who knows the genre must recognise every zone without reading the how-to.

Already in the repo (written and tested with this plan, treat as given):

| File | What |
|---|---|
| `src/shared/types.ts` | the contract: `Color`, `Rules`, `Board`, `GameState`, `Intent`, `GameView`, `LogEntry`, `PickPreview`, `Result` |
| `src/shared/wire.ts`, `session.ts`, `constants.ts`, `rng.ts` | wire frames, the `Session` interface, port and storage keys, the seeded generator with an explicit state |
| `src/content/rules.ts` | `RULES` (every number of section 2) and `layoutOf(step)`; the shipped stove is `layoutOf(2)` |
| `src/content/uk.ts` | every UI string, the how-to, the first-game hints, `KIND_UK`, `fmt`, `plural`, `tilesText`, `errorText`, hub banner lines |
| `src/engine/rules.ts` | pure helpers on a `Board`: `shelfError`, `legalShelves`, `previewPick`, `scoreAt`, `freeCols`, `floorPenalty`, `bonusOf`, `nextFullShelf`, `rowCompletable`, `wallCol`, `tilesAt` |
| `src/engine/engine.ts` | `newGame`, `applyIntent`, `legalIntents`, `tileCensus`, `scoreOf`, `resultOf` |
| `src/engine/view.ts` | `viewFor`: the state without the bag order, the seed and the generator |
| `src/engine/plausible.ts` | `plausibleGame`: the check before a saved game is trusted |
| `src/ai/bot.ts` | `chooseIntent(rules, view, level, params?)`: the greedy and the strong bot; `randomIntent` |
| `src/engine/engine.test.ts`, `plausible.test.ts`, `src/ai/bot.test.ts`, `src/content/uk.test.ts` | 44 reference tests (extend, do not delete) |
| `scripts/balance.ts`, `scripts/trace.ts` | the sim (`npm run sim`) and a one-game trace (`npm run trace -- 7 strong greedy`) |
| `package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.ts`, `.gitignore` | project setup with the right ports |
| `index.html`, `src/main.tsx`, `public/*` | placeholders so the build passes; step 0 replaces `main.tsx` |

**Builders do not change rules, numbers or copy.** `rules.ts`, `uk.ts`, `types.ts` and `wire.ts` are final. If something looks wrong, write it into `docs/DEVIATIONS.md` and tell the owner instead of rewording or retuning. A bug in the given engine or bot may be fixed, with a test and a line in `DEVIATIONS.md`.

Templates to copy from (never import across packages, never modify the other games): **`pysanky/`** for the hub, rooms, store, sessions, platform, shell, debug API and e2e helpers (the closest game: open information, turn-based, a bot and a hot seat); **`seance/`** is the newest member of the family: look there when a shell detail (Title, how-to sheet, result) is cleaner than in pysanky. Where this plan says "as pysanky", copy the file and change only what is listed.

---

## 1. Pillars

1. **The rules are the classic ones, exactly.** Five trays of four, a hundred tiles, take all of one kind, the rest to the middle, five shelves of 1 to 5, one tile per full shelf, neighbours score, shards cost, a full row ends the game. No house rules. The engine is the source of truth and it is tested against hand-scored examples.
2. **Readable at first sight.** The screen is the table: trays on top, the middle under them, my shelves next to my stove, the penalty row under both with its numbers printed in it. Every zone has a small label. The action bar always says whose turn it is and what can be done now.
3. **You see the bill before you pay.** Tap tiles, tap a shelf: ghost tiles show where each one lands, broken ones appear in the penalty row, the penalty changes from −2 to −4 in front of you. Nothing is sent before the confirm button, and one tap undoes the choice.
4. **The score is never a mystery.** At the end of a round the stove is tiled one tile at a time with the arithmetic in plain words («У ряду 3 поспіль і в стовпці 2 поспіль: 3 + 2 = +5»), then the shards are subtracted. Skippable.
5. **A kind is a picture, not a colour.** Five kinds: bird, flower, deer, fish, flowerpot. Each has its own glaze colour, but the copy and the counters always name and show the picture.
6. **Server-authoritative.** The hub runs the pure engine and sends each seat its view. The same engine runs in the browser for the bot and one-phone modes.

## 2. Rules (exact)

All numbers come from `RULES` in `src/content/rules.ts`. The engine is the source of truth; this section describes it in our own words. English names here are the code names; the Ukrainian words are in section 4.

### 2.1 Things
- **Tiles:** 100, five kinds, **20 of each**. Kinds in display order: `green` (bird), `ochre` (flower), `terra` (deer), `cobalt` (fish), `cream` (flowerpot).
- **Bag:** the face-down supply. **Box:** used and broken tiles. When the bag runs out while trays are being filled, the whole box is shuffled into the bag and filling goes on. If both are empty, the remaining trays stay short or empty and the round is played with what there is.
- **Trays:** **5** for two players, **4** tiles each at the start of a round.
- **The middle:** the middle of the table. Starts every round empty, with the rooster in it.
- **The rooster:** the first-move marker (a clay whistle). One in the game.
- **A player's board:** five **shelves** with room for 1, 2, 3, 4 and 5 tiles (top to bottom); a **stove** of 5 x 5 cells, row *i* belongs to shelf *i*; a row of **7 shard slots** with the penalties **1, 1, 2, 2, 2, 3, 3**; a score that starts at 0 and never goes below 0.

### 2.2 A round, step by step
1. **Fill the trays** (4 each, from the bag; see the box rule above). The rooster goes to the middle.
2. **Draft.** Players alternate, starting with the round's opener, until the trays and the middle are all empty.
3. **Tile the stove and score** (2.4), both players.
4. **Shards** (2.5), both players.
5. If any stove now has a full horizontal row, the game ends (2.6). Otherwise the player who holds the rooster opens the next round.

Who opens: the first round, a coin from the seed; later rounds, whoever took the rooster. (If nobody took it because the middle stayed empty the whole round, which needs every tray to hold a single kind, the same player opens again.)

### 2.3 A pick (`pick`)
On your turn you do exactly this, there is no pass:
- **Choose a source and a kind:** either one tray, or the middle. Take **all** tiles of that kind from it.
  - From a tray: the tray's other tiles slide to the middle.
  - From the middle: if the rooster is still there (you are the first this round to take from the middle), you take the rooster too. It goes into your **first free shard slot** before the tiles of this pick are placed. If all seven of your slots are already taken, you still hold the rooster (you open the next round) but it takes no slot and costs nothing.
- **Choose one target:** one of your five shelves, or the shards.
  - A shelf accepts the kind only if it is not full, it is empty or already holds this kind, and **its row of the stove does not have this kind yet**.
  - Tiles fill the shelf; **whatever does not fit goes to your shard slots**, left to right.
  - You may always send the whole pick straight to the shards (and you must, when no shelf accepts it).
  - Tiles that find no free shard slot (all seven taken) go to the box at no cost.

### 2.4 Tiling and scoring
For each player, shelves from top to bottom. A shelf that is **full**:
- one tile moves to the stove, into its own row; the other tiles of that shelf go to the box; the shelf is empty again;
- **painted stove:** the cell is the one painted for that kind in that row (`RULES.layout`);
- the tile scores at once: count the unbroken run of tiles through it in its row (itself included) = `h`, and in its column = `v`. **Alone on both axes: 1 point. Otherwise `(h if h > 1) + (v if v > 1)`.** Examples (all in `engine.test.ts`): alone = 1; third in a row = 3; one neighbour beside and one above = 2 + 2 = 4; the centre of a plus of five = 3 + 3 = 6; a gap breaks a run.

Shelves that are not full keep their tiles for the next round.

### 2.5 Shards
After tiling: the penalty is the sum of the taken slots (1, 1, 2, 2, 2, 3, 3; all seven = 14); the rooster counts as a slot like a tile. The score drops by the penalty but **not below 0**. Broken tiles go to the box, the rooster back to the middle.

### 2.6 End and winner
- The game ends after the scoring of the round in which **at least one horizontal row of five** was completed on any stove. The round is always played out and scored for both.
- End bonuses, each player: **+2** per full horizontal row, **+7** per full vertical column, **+10** per kind with all five of its tiles on the stove.
- More points wins. **Equal: more full horizontal rows wins. Still equal: both win** (`winner: null`, `decidedBy: 'draw'`).

### 2.7 The free stove (variant, setup toggle, off by default)
`GameState.free`. Nothing is painted on the stove. Everything above stays, except where the tile of a full shelf goes:
- the owner chooses the column in the shelf's row; legal: the cell is empty **and that column does not hold this kind yet** (`freeCols`);
- shelves are still resolved top to bottom, one at a time, so a choice can change what the next shelf may do;
- **if no column is legal, the whole shelf breaks:** all its tiles go to the shard slots (overflow to the box) and count in this round's penalty;
- drafting is unchanged: a shelf accepts a kind unless its row already has it. The engine does not stop a player from collecting a kind that will have no column; the UI warns (`UK.previewStuck`).

In the engine this is the phase `wall`: after the last pick both boards are settled as far as possible without a choice (a shelf with exactly one legal column is set automatically, `auto: true`); then each seat that still has a full shelf sends `place` intents, independently of the other seat (no turn order: a choice touches only one's own board). When nobody waits, shards and the rest follow.

One safety rule of our own, **free stove only**: two free stoves can be painted into a corner where no row of either can ever be completed (`rowCompletable`), and then nothing could end the game. If that is the case after a round's scoring, the game ends there with the usual bonuses (log entry `stuck`). It needs careless play from both; random bots hit it in about 1 game in 300, the shipped bots never did.

### 2.8 Start and rematch
- The hub picks a random 32-bit seed. The seed shuffles the bag and flips the coin for the opener. `rs` in the state carries the generator on, so later reshuffles are reproducible and survive a save.
- Rematch (`again`, both players agree): a new seed, a new deal, the same stove variant, **the loser opens** (after a shared win: the player who did not open last time).

### 2.9 The stove layout (our own)
The painted stove must show every kind once in each row and once in each column. Ours is the **knight's-step** arrangement: each row is the previous one shifted by **two** cells, `layout[r][c] = COLORS[(c + 2r) mod 5]`:

```
        col 1     col 2     col 3     col 4     col 5
row 1   bird      flower    deer      fish      pot
row 2   deer      fish      pot       bird      flower
row 3   pot       bird      FLOWER    deer      fish
row 4   flower    deer      fish      pot       bird
row 5   fish      pot       bird      flower    deer
```

Why this one: it is not the plain one-step diagonal; every kind also appears exactly once on **each of the two long diagonals**; two tiles of one kind never touch, not even by a corner (each kind sits a chess knight's move from itself), so the finished stove looks like scattered folk tiles instead of five diagonal stripes; and the flower sits in the centre cell. For play it is equivalent: scoring looks only at neighbours, never at kinds, and the sim shows no difference from the one-step layout in scores, rounds or opener share (`docs/BALANCE.md`, "Layout").

### 2.10 Edge cases the engine settles (all tested)
| Case | What happens |
|---|---|
| The rooster and tiles in one pick | the rooster takes its slot first, then the overflow tiles |
| The rooster when all 7 slots are taken | held (opens next round), no slot, no cost |
| More broken tiles than free slots | the extra go to the box, no cost |
| Nobody took the rooster | the same player opens the next round |
| The bag runs out mid-fill | the box is shuffled in and filling continues; with both empty the trays stay short |
| Penalty larger than the score | the score becomes 0 (`lost` records what was really taken) |
| A full row completed in the last round by both | one `last` entry, the game ends once, bonuses for both |
| Free stove: one legal column | set automatically; none: the shelf breaks |

## 3. Screens and flows

Portrait only, 360x640 minimum, designed so that the game screen fits in **360x560** (Chrome with the address bar). No page scroll on the game screen; `100dvh`. No horizontal scroll anywhere. Tappable things are at least 44x44 px, with one stated exception (tile groups on a tray, 3.3). Routing is by state: no session → Title; seated alone → Lobby; `view.phase` `draft` or `wall` → Game; `done` → Result.

### 3.1 Title (`title-screen`)
```
+----------------------------------+
|     [bird][flower][deer]         |   three <Tile> at 56 px, slightly fanned
|            КАХЛІ                 |
|  Гра на двох: хто гарніше        |
|  викладе піч                     |
|  Твоє ім'я                       |
|  [ Оля_________________ ]        |
|  Яка піч                         |
|  (•) Із малюнком   ( ) Без малюнка|  segmented control `setup-painted` / `setup-free`
|  Місце кожної кахлі намальоване… |   the sub-line of the chosen option
|  [    Нова гра на двох      ]    |
|  Ігри в цій мережі               |
|  [ Гра 1111 · Андрій чекає   > ] |   + «піч без малюнка» tag when room.free
|  Код гри [ 1111 ] [Приєднатися]  |
|  Гра з ботом                     |
|  [ Підмайстер Гриць · бере…  ]   |
|  [ Майстриня Явдоха · рахує… ]   |
|  [ Удвох на одному телефоні  ]   |
|  [Як грати]   Підказки: увімкнено|   `btn-howto`, `hints-toggle`
+----------------------------------+
```
As pysanky's Title: the socket opens when the screen mounts; open rooms come from `rooms` frames; without a hub the online part shows `UK.offline` and the local buttons still work. A saved online session (`kahli.session`) is rejoined automatically; a saved local game (`kahli.local`) shows `btnResume`. Name: max 16 characters, `kahli.name`, default `UK.defaultName`. `?room=1111` prefills the code. The stove choice applies to «Нова гра на двох», both bot buttons and hot seat; it is remembered in `kahli.free`. The how-to opens by itself once per device (`kahli.howto`).

### 3.2 Lobby (`lobby-screen`)
The code in big digits, `UK.lobbyPainted` or `UK.lobbyFree`, `UK.lobbyWaiting`, `btnLeave`. When the second player sits down the hub creates the game (`newGame(RULES, seed, { now, free: room.free })`) and both phones go straight to the Game screen.

### 3.3 Game (`game-screen`)
```
+------------------------------------+ y
| ТВІЙ ХІД   Коло 2      Оля 12 : 9 А|   0  top bar 32: turn chip, round chip, both scores
|------------------------------------|
|СУПЕРНИК Андрій 9  [▪▪▪▪▪|▦▦▦▦▦] ▫▫▫ ⤢|  36  opponent strip 62: name, score, mini shelves + mini
|                   [mini board 50px] |      stove, shard dots, rooster; the whole strip is a button
|------------------------------------|
|ЛОТКИ                               | 102  trays 64: five trays 64x64, tiles 26 px in 2 x 2,
| [🐦🐦] [🌼🐟] [    ] [🦌🦌] [🐟🐟]  |      sorted by kind; an empty tray is a dashed outline
| [🌼🦌] [🐟🏺] [    ] [🦌🏺] [🐟🌼]  |
|------------------------------------|
|СЕРЕДИНА  (🐓) [🌼×2] [🦌×1] [🏺×3]  | 170  the middle 52: the rooster (while it is here) and
|------------------------------------|      one group per kind: a tile 32 px with «×n»
|ПОЛИЦІ                  ПІЧ         | 226  my board 5 x 44: shelves on the left, right-aligned
|             [ ] ▸ [·][·][·][·][·]  |      (1..5 cells of 31 px), a 14 px gutter with a small
|          [🐟][ ] ▸ [·][·][·][■][·]  |      arrow per row, the stove on the right (5 x 5 of 31 px).
|       [ ][ ][ ] ▸ [·][■][■][·][·]  |      Empty stove cells show the faint picture of the
|    [🦌][🦌][🦌][ ] ▸ [·][·][■][·][·]  |      kind that belongs there (painted stove).
| [ ][ ][ ][ ][ ] ▸ [·][·][·][·][·]  |
|------------------------------------|
|ЧЕРЕПКИ: ШТРАФ                  БАЛИ| 450  shards 44: seven slots of 31 px, the penalty printed
| [🐓][🌼][ ][ ][ ][ ][ ]   −2     12 |      under each (−1 −1 −2 −2 −2 −3 −3), then the current
|  −1  −1  −2  −2  −2  −3  −3        |      penalty in red, then my score, large
|------------------------------------|
| Торкнися кахель одного малюнка:    | 498  action bar 58: what can be done now (two lines),
| на лотку або в середині.     [≡][?]|      on the right `btn-log` and `btn-help`
+------------------------------------+ 556
```
(The emoji stand for the five tile pictures and the rooster. The UI draws them with `<Tile>` and `<Rooster>`, never with emoji or font glyphs.)

Vertical budget at 360x560: top bar 32, opponent strip 62, trays 64, middle 52, board `5 x P`, shards 44, action bar 58, seven gaps of 4. `P = clamp(36, floor((H - 340) / 5), 50)` where `H` is the visual viewport height: 44 at 360x560, 50 from 590 up. Cell `C = min(P - 4, floor((W - 16 - 14) / 10) - 2)`: 31 at 360, 36 on a Pixel 7. Space left over on tall screens goes to the opponent strip: `oppH = clamp(62, H - 278 - 5P, 200)` (278 = the other fixed zones, 250, plus the gaps, 28); from `oppH >= 150` the strip shows the opponent's whole board with cells of 22 px (shelves, stove, shards with numbers) instead of the 9 px miniature.

- **Zone labels** (`UK.zoneTrays`, `zoneCenter`, `zoneShelves`, `zoneStove`, `zoneFloor`, `zoneOpp`): 10 px Nunito 800, letter-spaced caps, 55% opacity, in the top-left corner of each zone. They are always there, not only in the first game.
- **Top bar** (`top-bar`): the chip `turnYours` (gold) / `turnTheirs` / `turnBot` / `turnTiling` / `turnPlaceYours` / `turnPlaceTheirs`; `roundChip`; when `lastRound`, `lastRoundChip` instead of the round chip. Right: both names and scores, the leader's bold.
- **Whose turn, beyond the chip:** on my turn the trays and the middle are bright and the action bar has a gold top edge; on the opponent's turn the trays and the middle are dimmed to 70% and do not react (a tap shows the toast `whyNotYourTurn`).
- **Opponent strip** (`opp-strip`, one button → `opp-sheet`): `zoneOpp`, name, score, a miniature of the board (shelves as filled dots in kind colours, the stove as a 5x5 grid of 9 px cells with set tiles in their glaze colour and a 1 px motif dot pattern, shard slots as seven dots, the rooster if they hold it), and an enlarge glyph.
- **Trays** (`trays`; `tray-0`..`tray-4`; a group inside is `tray-<i>-<kind>`): a tray is a round-cornered wooden board 64x64 with its tiles in a 2x2 grid, sorted in kind order, so tiles of a kind sit together. Tapping any tile selects **all tiles of that kind on that tray**. Hit areas are the tray's quadrants (32x32 at 360, 37 on a Pixel 7): this is the one exception to the 44 px rule, accepted because five trays must stay in one row and a wrong tap costs nothing (nothing is sent before confirm; tapping another group just moves the selection).
- **The middle** (`center`; groups `center-<kind>`; `rooster`): the rooster token (36 px, with the tiny caption `roosterShort`) while `view.rooster === 'center'`, then one button per kind present: a 32 px tile with a count badge «×n», 60x44. Empty: the dashed outline with `centerEmpty` (or `centerEmptyRooster`). Tapping the rooster opens a small popover with `roosterAbout`.
- **My board** (`my-board`): `<BoardView>` (10.3). Shelf rows are `shelf-0`..`shelf-4` (the tap area is the whole left half of the row, 170x44), stove cells `cell-<row>-<col>`, the shard row `floor` (one button, the whole row).
- **Shards** (`floor`): seven slots with the penalties printed under them; the running penalty (`−n`, red when above 0, test id `penalty`) and my score (`my-score`, 28 px Yeseva).
- **Action bar** (`action-bar`): section 5. Always on the right: `btn-log` (≡) and `btn-help` (?), 44x44; they give way to the confirm buttons while a target is chosen.
- **Bag** (`btn-bag`, a small bag glyph with `view.bagLeft` at the right end of the trays' label line, 44x24 hit area extended to 44x44): opens `bag-sheet` with `bagText` and two rows of five counters (bag and box, per kind). Useful for counting, never needed to play.

### 3.4 Result (`result-screen`), phase `done`
The last round's tiling (6), then the staged reveal (12), then:
```
+----------------------------------+
|        Перемагає Оля!            |
|   Оля                 Андрій     |
|   Добрий кахляр       Підмайстер |   UK.masterTitles[result.titles[seat]]
|  [stove 5x5, 22px]  [stove 5x5]  |   full rows / columns outlined in gold
|  За кахлі на печі   61     48    |
|  За черепки        −13     −9    |
|  Повні ряди         +2     +2    |
|  Повні стовпці      +7      0    |
|  П'ять одного мал. +10      0    |
|  Разом              67     41    |
|  Кіл: 5 · кахель на печах: 33    |
|  Грали 19 хв                     |
|  [     Ще одну партію       ]    |
|  [        На головну        ]    |
+----------------------------------+
```
`btn-again`, `btn-title`. After my «Ще одну партію» the button shows `btnAgainWait`; the other phone shows `againPartner` and `againNote`. In bot and hot-seat modes one tap restarts.

### 3.5 Sheets
Sheets slide up over the game (200 ms) and close on the button, on the backdrop and on the Android back gesture.
- **Opponent sheet** (`opp-sheet`): `oppTitle`, the opponent's `<BoardView>` at full size, read-only, with score and penalty; `oppClose`.
- **Log sheet** (`log-sheet`): section 5.5.
- **Bag sheet** (`bag-sheet`): above.
- **How to play** (`howto-sheet`): section 3.7.
- **Leave** confirm: `leaveConfirm` (online) or `leaveConfirmLocal`. Reached from the how-to sheet's footer and from the Android back gesture on the game screen.

### 3.6 Connection states
As pysanky: `connecting` on the Title; a thin banner `reconnecting` over the game while the socket is down (the screen stays, input is disabled); `offline` after 15 s with no hub; `partnerAway` / `partnerBack` toasts. A selection in progress survives a reconnect; it is dropped only if it is no longer legal.

### 3.7 How to play: five short screens with live examples (`howto-sheet`)
A pager: one card per screen, dots, `btnNext` / `btnBack`, swipe. `UK.how[i]`: the heading `h`, the text `p` (at most 330 characters, enforced by a test), and under it a **live example**: a small scene built from the real `<Tile>`, `<BoardView>` and tray components, 328x150, that plays by itself in a 3 s loop and can be tapped. The caption under the scene is `ex`.

| # | `id` | The scene |
|---|---|---|
| 1 | `goal` | a stove with nine tiles set; a new tile drops in next to two others and «+3» pops |
| 2 | `pick` | one tray (fish, fish, flower, deer) and the middle: the two fish lift and fly to a shelf, the flower and the deer slide to the middle. Tappable: tapping the fish does it at once |
| 3 | `shelf` | three tiles go to a shelf of two: two land, the third falls into the first shard slot and cracks; «−1» lights up under the slot |
| 4 | `round` | a full shelf of three: the rightmost tile moves into the stove between neighbours; the caption counts «3 + 2 = 5»; the other two tiles leave to the box |
| 5 | `end` | a finished stove: a row lights up «+2», a column «+7», the five fish «+10» |

After the last card: `howKinds` with the five tiles and their names, `howTip`, and, only when the current game or the Title choice is the free stove, the extra card `howFree`. Footer: the hints toggle and `btnLeave` (in a game).

## 4. Learnability

The owner's requirement: the game must be clear at first sight; clarity outranks theme flavour.

### 4.1 The words of the game
Ten words, all of them plain Ukrainian, each drawn on the screen. No other themed term may appear in the UI.

| On screen | Code | What it is | Why this word |
|---|---|---|---|
| кахля, кахлі | tile | a game tile | the name of the game; everybody knows the thing |
| пташка, квітка, олень, риба, вазон | `green`, `ochre`, `terra`, `cobalt`, `cream` | the five kinds | named by what is painted on them, so a colour-blind player and the log speak the same language («3 риби») |
| лоток, лотки | tray | one of the five displays | a flat tray of goods; needs no explaining |
| середина | center | the middle of the table | plain |
| півник | rooster | the first-move marker | the only "character"; always captioned «перший хід» |
| полиця, полиці | shelf | one of my five lines | a shelf holds a row of things |
| піч | wall (stove) | the 5x5 grid | what the tiles are for |
| черепки | floor (shards) | the penalty row | broken tiles; always labelled «Черепки: штраф» with the numbers printed |
| мішок, ящик | bag, box | supply and used tiles | plain; only in the bag sheet and one log line |
| коло, бали | round, points | | plain |

Rows and columns of the stove are «ряд» and «стовпець». A pick is «хід». The free variant is «піч без малюнка».

### 4.2 What is always on the screen
- whose turn it is: the chip, the gold edge of the action bar, the dimmed trays when it is not mine;
- what I can do now: the action bar sentence (5.1), never empty;
- the zone labels;
- the penalty numbers under the shard slots and the current penalty sum;
- on the painted stove, the faint picture of the kind that belongs in every empty cell;
- before a confirm: where every taken tile lands, the new penalty, the rooster if it comes along (5.2);
- at the end of a round: the arithmetic of every tile and of the shards, in words (6).

### 4.3 First-game hints (`UK.tips`, `src/game/tips.ts`, `<Tip>`)
Small bubbles anchored to the zone they talk about, one at a time, each shown **once per device**; a bubble has the button `btnGotIt` and the link `tipsOff`. Switchable on the Title and in the how-to footer (`hintsToggle`). Storage: `kahli.hints` = `{ off: boolean, seen: TipId[] }`. A bubble never blocks input: tapping anywhere else also dismisses it and counts as seen. Not shown under `?debug` unless `__kahli.ui.hints(true)`.

| `TipId` | When (pure `tipFor(view, ui, seen)`) | Anchor | Text (`UK.tips[id].p`) |
|---|---|---|---|
| `firstPick` | my turn, draft, nothing selected, I have made no pick yet in this game | trays | «Торкнися кахель одного малюнка: забереш усі такі з цього лотка. Решта з лотка з'їде на середину.» |
| `chooseShelf` | a group is selected, no target yet | my shelves | «Обери одну полицю. Коли полиця повна, наприкінці кола одна кахля з неї стає на піч у тому самому ряду.» |
| `overflow` | a target is chosen and the preview has `broke > 0` | shards | «Кахлі, що не вмістилися на полиці, падають у черепки й забирають бали. Скільки саме, написано під кожним місцем.» |
| `center` | my turn, the middle holds tiles, nothing selected, `firstPick` seen | the middle | «Із середини беруть так само: усі кахлі одного малюнка. Хто бере звідси першим, забирає й півника.» |
| `rooster` | a new `pick` entry with `rooster: true` (mine or theirs) | the rooster where it now lies | «Півник займає одне місце в черепках, тобто коштує бал. Зате в наступному колі перший хід твій.» |
| `tiling` | the tiling overlay opens (6) | overlay, top | «Лотки й середина порожні. Тепер кожна повна полиця віддає одну кахлю на піч, решта з неї йде в ящик. Неповні полиці чекають далі.» |
| `scoring` | the overlay shows the first tile with `points > 1` | the tile | «Нова кахля рахує всі кахлі поспіль у своєму ряду й у своєму стовпці, разом із собою. Стоїть сама: 1 бал.» |
| `floor` | the overlay reaches the first shard step with a penalty | shards | «Після печі знімаються бали за черепки. Нижче нуля рахунок не падає. Черепки прибирають, і нове коло починається з чистого.» |
| `lastRound` | `view.lastRound` becomes true | top bar | «На чиїйсь печі є повний ряд. Гра закінчиться, щойно це коло дограють. Потім додадуться бонуси.» |
| `freePlace` | free stove: `view.toPlace[you]` is set for the first time | my stove | «Обери місце в цьому ряду. Правило одне: у кожному стовпці кожен малюнок лише раз. Числа на місцях показують, скільки балів дасть кахля.» |

While the tiling overlay shows a tip, its playback pauses until the tip is dismissed.

## 5. Interactions (exact)

All of this is local UI state in the store. Nothing reaches the session before a confirm button.

### 5.1 The action bar always says what can be done
| Situation | Left side | Right side |
|---|---|---|
| my turn, nothing selected | `hintPick` (`hintPickFirst` on the very first pick of the game) or, for 6 s after the opponent's move, the «what changed» sentence (5.4) | `btn-log`, `btn-help` |
| a group selected, no target | `hintChooseShelf` with `tilesText(n, kind)`; `hintChooseShelfOnlyFloor` when `legalShelves` is empty | `btn-undo` (`btnUndo`) |
| a target chosen | the preview sentence (5.2) | `btn-undo`, `btn-confirm` (`btnConfirmShelf` or `btnConfirmFloor`, gold, 96x44) |
| opponent's turn | `hintWait` / `hintWaitBot` | `btn-log`, `btn-help` |
| wall phase, I must choose | `hintPlace` | `btn-confirm` when a cell is chosen (`btnConfirmPlace`) |
| wall phase, the opponent chooses | `hintPlaceWait` | |

### 5.2 Picking: group → target → confirm
State: `sel: { from: Source; color: Color; to: Target | null } | null`. Pure functions in `src/game/pick.ts` (tested):
```ts
export type Sel = { from: Source; color: Color; to: Target | null };
export function tapGroup(view: GameView, sel: Sel | null, from: Source, color: Color): Sel | null;   // same group again → null (deselect); another group → new Sel with to: null
export function tapTarget(rules: Rules, view: GameView, sel: Sel, to: Target): { sel: Sel } | { why: 'whyShelfFull' | 'whyShelfColor' | 'whyRowHas' };
export function previewOf(rules: Rules, view: GameView, sel: Sel): PickPreview | null;                 // null until `to` is set; uses previewPick
export function stillLegal(rules: Rules, view: GameView, sel: Sel): boolean;                          // after a new view
```
1. **Tap a group** (my turn, draft): its tiles lift 6 px and get a gold rim. On a tray the other tiles tilt toward the middle with a small arrow. **Shelves that accept the kind light up** (gold outline, their free cells pulse softly); shelves that do not are dimmed; **the shard row lights up too** (it is always a legal target). `tip chooseShelf`.
2. **Tap a lit shelf or the shard row:** `to` is set. **Ghost tiles** (50% opacity, dashed rim) appear in exactly the cells the tiles will take: on the shelf from its free end, the overflow in the next free shard slots with a small crack mark; if the rooster comes along, its ghost takes the first free slot before them. The penalty label switches to «−before → −after» in red. If the shelf becomes full, its row's target cell on the stove pulses (painted stove). The action bar shows one sentence:
   - `previewAllFit` or `previewCompletes` (shelf, nothing broken), `previewBroke` (shelf with overflow), `previewFloorOnly` (shards);
   - a second short line when it applies, in this priority: `previewRooster` / `previewRoosterFree`; `previewSpilled`; free stove only, `previewStuck` when `freeCols` for this kind in this row is empty; otherwise `previewPushed` (from a tray with other tiles).
3. Tapping **another** lit target moves the choice; tapping a dimmed shelf shows the toast with the reason (`whyShelfFull`, `whyShelfColor`, `whyRowHas`); tapping another group restarts from 1; `btn-undo` (or tapping the selected group again) clears the selection.
4. **`btn-confirm`** sends `{ t: 'pick', from, color, to }` and clears the selection. The tiles fly to their places (250 ms), broken ones crack (10.5). The next `state` frame is the truth; on `rejected` the error toast is shown and the selection is cleared.
5. There is no undo after confirm.

Tapping a shelf or the shards with nothing selected: toast `whyPickFirst`.

The screen with a target chosen (three fish from tray 5 onto shelf 2, which has one free place):
```
|ЛОТКИ                               |
| [🐦🐦] [🌼🐟] [    ] [🦌🦌] [🐟̲🐟̲]  |   the three fish are lifted, gold rim;
| [🌼🦌] [🐟🏺] [    ] [🦌🏺] [🐟̲🌼→] |   the flower leans to the middle with an arrow
|------------------------------------|
|СЕРЕДИНА  (🐓) [🌼×2] [🦌×1] [🏺×3]  |
|------------------------------------|
|ПОЛИЦІ                  ПІЧ         |
|             [ ] ▸ [·][·][·][·][·]  |   shelf 1: lit (would take one fish)
|        ╔[🐟][🐟̤]╗▸ [·][·][·][◎][·]  |   shelf 2: chosen; ghost fish in its free cell;
|       [ ][ ][ ] ▸ [·][■][■][·][·]  |   the stove cell where its tile will go pulses
|    [🦌][🦌][🦌][ ] ▸ [·][·][■][·][·]  |   shelf 4: dimmed (holds deer)
| [ ][ ][ ][ ][ ] ▸ [·][·][·][·][·]  |   shelves 3, 5: lit
|------------------------------------|
|ЧЕРЕПКИ: ШТРАФ                  БАЛИ|
| [🐓][🌼][🐟̤][🐟̤][ ][ ][ ] −2 → −6  12|   two ghost fish with crack marks in slots 3, 4
|  −1  −1  −2  −2  −2  −3  −3        |
|------------------------------------|
| На полицю 2 стане 1,               |
| розіб'ється 2.        [↶][Поставити]|
+------------------------------------+
```

### 5.3 The free stove: choosing a column
When `view.toPlace[you]` is set, the tiling overlay (6) is showing my board and stops at that shelf: the shelf's row is lit, every legal cell (`cols`) shows the points it would give (`scoreAt` on my stove with the tile there) as «+n», other cells of the row are dimmed (a tap: toast `whyBadCell`). Tap a cell: a ghost tile sits there, the run it would join is outlined; `btn-confirm` reads `btnConfirmPlace`. Confirm sends `{ t: 'place', row, col }`. The next shelf that needs a choice follows the same way; shelves set automatically are simply played. While I choose, the opponent may be choosing too: the two are independent. When I am done and the opponent is not, the overlay shows `hintPlaceWait`.

### 5.4 «What changed» after the opponent's move
Pure function in `src/game/changes.ts` (tested):
```ts
export interface Changes {
  entry: Extract<LogEntry, { k: 'pick' }> | null;   // the opponent's last pick since I last acted
  from: Source | null;                              // where they took from
  pushed: Color[];                                  // kinds that arrived in the middle
  shelf: Target | null;                             // where it went on their board
  rooster: boolean;
}
export function changesSince(view: GameView, sinceSeq: number): Changes;
```
`seenSeq` is set to `view.seq` every time a view arrives in which it is not my turn. When a view arrives in which it is my turn and `view.seq > seenSeq`:
- the emptied tray shows, for 1.2 s, ghost outlines of what was taken, then fades to its dashed state;
- groups in the middle that grew get a gold ring that pulses twice and the ribbon `changedNewInCenter`;
- the opponent strip flashes and the shelf they filled bumps in the miniature;
- the action bar shows `changedTook` / `changedTookFloor` for 6 s or until my first tap;
- the toast `toastYourTurn` and `navigator.vibrate(30)`.
Under `prefers-reduced-motion` nothing pulses; the sentence and the ring stay. In hot seat the same runs for the player who receives the phone.

### 5.5 The log (`log-sheet`)
`view.log` newest first, grouped by round (`logRound` as the header, `logRefill` under it when `refilled`), one line per entry from `formatEntry(entry, names)` in `src/game/logText.tsx` (text from `uk.ts` plus inline `<Tile size={16}>` icons): `pick` → `logPickTray` / `logPickCenter` / `logPickTrayFloor` / `logPickCenterFloor`, then `logBroke` when `broke > 0`, then `logRooster`; `tile` → `logTile`; `dump` → `logDump`; `floor` → `logFloor`; `last` → `logLast`; `stuck` → `logStuck`; `bonus` → `logBonus`. Tray numbers and shelf numbers in the copy are 1-based.

### 5.6 Hot seat
Nothing is hidden in this game, so there is no curtain. The session shows the view of the seat that must act (draft: `turn`; wall phase: the first seat with a `toPlace`), "my board" is that seat's board, the opponent strip is the other's. A strip above the action bar says `hotseatBanner`; when the seat changes, the two boards swap with a 400 ms slide and the toast `hotseatPass`.

## 6. The end of a round: tiling, step by step

`src/game/tiling.ts` (pure, tested) turns two consecutive views into a script; `TilingOverlay.tsx` plays it.
```ts
export type TilingStep =
  | { k: 'board'; seat: Seat }                                                  // switch to this seat's board (title tilingBoardYours / tilingBoardTheirs)
  | { k: 'tile'; seat: Seat; entry: Extract<LogEntry, { k: 'tile' }>; before: number }   // score before the tile
  | { k: 'dump'; seat: Seat; entry: Extract<LogEntry, { k: 'dump' }> }
  | { k: 'none'; seat: Seat }                                                   // no full shelf: tilingNothing
  | { k: 'floor'; seat: Seat; entry: Extract<LogEntry, { k: 'floor' }> | null; slots: FloorItem[]; before: number }   // null = no shards
  | { k: 'choose'; seat: Seat; req: PlaceRequest }                              // free stove: wait for the seat (5.3)
  | { k: 'next'; round: number; first: Seat };                                  // tilingNextRound / tilingNextRoundYou
export function boardsAfterDraft(prev: GameView, next: GameView): [Board, Board];   // prev's boards with the last pick of `next.log` applied
export function tilingScript(prev: GameView, next: GameView): TilingStep[];
export function applyStep(board: Board, step: TilingStep): Board;                    // the board the overlay shows after a step
```
- **When it opens:** a view arrives whose log has new `tile`, `dump` or `floor` entries, or whose phase is `wall`. It opens after the last pick's flight animation (300 ms).
- **What it shows:** a full-screen layer over the game: the title `tilingTitle`, one `<BoardView>` at full size, a caption area of three lines, the score as `tilingScore` («12 → 17»), `btn-skip` (`tilingSkip`). **My board first, then the opponent's** (in hot seat: the round's opener first).
```
+------------------------------------+
|          Кінець кола 2             |   tilingTitle
|            Твоя піч                |   tilingBoardYours / tilingBoardTheirs
|                                    |
|             [ ] ▸ [·][·][·][·][·]  |   <BoardView> at the game screen's size;
|        ╔[  ][  ]╗▸ [·][·][■][🐟][·] |   the lit shelf has just sent its fish
|       [ ][ ][ ] ▸ [·][■][■][·][·]  |   into the stove; the run it joined
|    [🦌][🦌][🦌][ ] ▸ [·][·][■][·][·]  |   (2 in the row, 2 in the column) is outlined
| [ ][ ][ ][ ][ ] ▸ [·][·][·][·][·]  |
| [🐓][🌼][🐟][🐟][ ][ ][ ]            |
|  −1  −1  −2  −2  −2  −3  −3        |
|                                    |
|  Полиця 2 повна: риба стає на піч. |   `tiling-caption`, three lines
|  У ряду 2 поспіль і в стовпці 2    |
|  поспіль: 2 + 2 = +4               |
|                                    |
|            12 → 16                 |   `tiling-score`, Yeseva 28
|                                    |
|          [ Пропустити ]            |   `btn-skip`
+------------------------------------+
```
- **Per step:**
  - `tile` (900 ms): the shelf's row lights; `tilingShelf`; the rightmost tile slides into its cell and "glazes" (10.5); the horizontal run it joined is outlined, then the vertical one; the caption says the arithmetic: `tilingAlone`, `tilingRow`, `tilingCol` or `tilingBoth`; «+n» rises from the tile and the score ticks up; the other tiles of the shelf slide off to the right (to the box).
  - `none` (700 ms): `tilingNothing`.
  - `dump` (900 ms): `tilingDump`, the shelf's tiles drop into the shard slots.
  - after the last tile of a board, if shelves stay part-filled, the line `tilingStays` joins the caption of the shard step.
  - `floor` (1200 ms): the slots light one by one with their numbers; `tilingFloor` with `sum` written out («1 + 1 + 2») or `tilingFloorClamp` when `lost < penalty`, or `tilingFloorNone`; the score ticks down; the shards fade. If a row was completed on this board: `tilingRowDone` as a gold line.
  - `choose`: section 5.3; no timer.
  - `next` (900 ms): the overlay closes onto the refilled trays with the toast `tilingNextRound` / `tilingNextRoundYou`. Not present when the game is over: then the reveal (12) follows.
- **Skipping:** `btn-skip` or a tap on the caption area jumps to the next `choose` step or to the end. A whole round's playback is at most about 12 s (5 tiles + shards, twice).
- **Reduced motion:** every step is shown as its final picture with the caption for the same time; no flights.
- **Reconnect or reload in the wall phase:** there is no `prev` view, so no playback: the overlay opens directly on the `choose` step if I must choose, otherwise the game screen shows the current boards.
- It plays once: the store remembers the last played `seq` (`sessionStorage` `kahli.tiled.<code or 'local'>.<game>`).

## 7. State model and engine

Types: `src/shared/types.ts` (given). The engine is pure; `applyIntent` never mutates its input.

```ts
// src/engine/engine.ts (given)
export function newGame(rules: Rules, seed: number, opts?: { first?: Seat; game?: number; now?: number; free?: boolean }): GameState;
export function applyIntent(rules: Rules, s: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome;
export function legalIntents(rules: Rules, s: GameState | GameView, seat: Seat): Intent[];   // picks in the draft (for the seat to move), places in the wall phase
export function tileCensus(s: GameState): ColorCount;                                        // always 20 of each
export function scoreOf(rules: Rules, s: GameState, seat: Seat): SeatScore;
export function resultOf(rules: Rules, s: GameState): Result;
// src/engine/rules.ts (given): work on a Board, so on the state and on the view alike
export function shelfError(rules: Rules, board: Board, i: number, color: Color): IntentError | null;
export function legalShelves(rules: Rules, board: Board, color: Color): number[];
export function previewPick(rules: Rules, table: { trays; center; rooster }, board: Board, from: Source, color: Color, to: Target): PickPreview;
export function scoreAt(wall: (Color | null)[][], row: number, col: number): TileScore;
export function freeCols(board: Board, row: number, color: Color): number[];
export function floorPenalty(rules: Rules, n: number): number;
export function bonusOf(rules: Rules, wall: (Color | null)[][]): Bonus;
export function nextFullShelf(rules: Rules, board: Board): PlaceRequest | null;
export function rowCompletable(board: Board, row: number): boolean;
// src/engine/view.ts, plausible.ts (given)
export function viewFor(rules: Rules, s: GameState, seat: Seat): GameView;
export function plausibleGame(rules: Rules, g: unknown): g is GameState;
```

### 7.1 State
`GameState` (see `types.ts`): `bag` (an array, drawn from its end; the only hidden thing), `box` and `center` as counts per kind, `trays` (five arrays, sorted), `rooster` (`'center'` or a seat), two `Board`s (`shelves`, `wall`, `floor`, `score`, `gained`, `lost`), `opener`, `first` (this round's opener), `turn`, `lastRound`, `phase` (`draft` | `wall` | `done`), `round`, `free`, `log` (the newest 120 entries), `seq`, `again`, `rs` (generator state), timestamps. **Tiles are conserved:** bag + box + trays + middle + shelves + stoves + shards = 20 of each kind, always (`tileCensus`; the sim and the tests check it after every intent).

### 7.2 Intents

| Intent | Phase | Checks, in order | Effect |
|---|---|---|---|
| `pick` | draft | phase else `bad_phase`; `turn === seat` else `not_your_turn`; a known kind else `no_tiles`; `from` is `'center'` or a tray index else `no_source`; the source has the kind else `no_tiles`; `to` is `'floor'` or a shelf that passes `shelfError` (`bad_target`, `shelf_full`, `shelf_color`, `row_has`) | 2.3; one `pick` entry; if the table is now empty, the wall phase runs (below), otherwise the turn passes |
| `place` | wall, free stove only | else `bad_phase`; my topmost full shelf is `row` else `no_place`; `col` is in `freeCols` else `bad_col` | sets the tile (one `tile` entry), then the wall phase runs on |
| `again` | done | else `bad_phase` | sets my vote; both on → `newGame` with a derived seed, `game + 1`, the same `free`, the loser opens |

**The wall phase** (`progress` in the engine): settle the opener's board, then the other's (`tile` entries, `auto: true`; on the free stove it stops at the first shelf with two or more legal columns; `dump` entries for shelves with none). If a seat still waits, the phase stays `wall`. Otherwise: one `floor` entry per seat that has shards (opener first), then either the end (`stuck` if 2.7 applies; a `bonus` entry per seat; phase `done`) or the next round (`round` entry, `refilled` when the box was poured into the bag). A completed horizontal row writes one `last` entry at the moment the tile is set.

### 7.3 Views
`viewFor(rules, s, seat)`: the whole state **except** `seed`, `rs` and the order of `bag` (the view carries `bag` as counts per kind, which anyone could work out by counting, and `bagLeft`). Added: `you`, `yourTurn` (draft and my turn), `toPlace` (per seat, the pending `PlaceRequest` in the wall phase of the free stove), `result` (in `done`). Both seats get the same picture apart from `you` and `yourTurn`; a test asserts it.

The client computes everything else with the given pure functions on the view: lit shelves with `legalShelves(RULES, view.players[you], color)`, the preview with `previewPick(RULES, view, view.players[you], from, color, to)`, points on free cells with `scoreAt`. **The UI never re-implements a rule.**

## 8. Wire protocol, hub, persistence, reconnect

`src/shared/wire.ts` (given). JSON text frames over WebSocket at `/ws`. As pysanky, with three differences: `app: 'kahli-hub'`; `create` carries `free: boolean`; `rooms` entries and `RoomView` carry `free`.

`parseIntent` (strict, exact keys per type, anything else → `bad_frame`): `pick`: `from` is the string `'center'` or an integer 0..4, `color` one of `COLORS`, `to` the string `'floor'` or an integer 0..4; `place`: `row` and `col` integers 0..4; `again`: `on` boolean. `create`: `name` a string, `free` a boolean (missing → `bad_frame`).

Copy from pysanky and adapt: `server/hub.ts`, `rooms.ts`, `parse.ts`, `store.ts`, `static.ts`, `lanInfo.ts`, `qrcode-terminal.d.ts`, `testkit.ts` and their tests.
- Default port **5291** (`HUB_PORT`); the same CLI flags: `--port --host --dist --data --no-static --no-qr --no-save --code --seed`.
- Room rules as pysanky (`create`: the first free room gets the home code `1111`; `join`; the game starts when both seats are filled; `intent` → `parseIntent` → `applyIntent(RULES, ...)` → a `state` frame to each seat with its own `viewFor`; `leave`, ping/pong, rate limit, idle expiry, max 20 rooms). The room remembers `free` from `create`.
- Persistence: `.rooms/<CODE>.json`, atomic write, debounced 200 ms, flushed on close: `{ v: 1, code, free, seats: [{ name, token } | null, ...], game: GameState | null, savedAt }`. On start every valid, fresh file whose game passes `plausibleGame(RULES, game)` is restored; anything else is skipped, never fatal.
- Reconnect: `{ code, token }` in `localStorage` `kahli.session`; backoff and `rejoin` as pysanky. Because the full state (bag order and `rs` included) is saved, a restored game deals the same tiles it would have dealt.
- Banner: `BANNER_TITLE`, urls, QR, `BANNER_HELP`, `BANNER_CODE`. `/healthz` → `ok`. Static files from `dist/`.

## 9. Client

React 18 + zustand, structure as pysanky:

```
src/main.tsx, src/App.tsx
src/shared/      types.ts, wire.ts, session.ts, constants.ts, rng.ts          (given)
src/content/     rules.ts, uk.ts                                              (given)
src/engine/      rules.ts, engine.ts, view.ts, plausible.ts (+ tests)         (given)
src/ai/          bot.ts (+ test)                                              (given)
src/session/     socket.ts, onlineSession.ts, fakeSocket.ts, localSession.ts (+ tests)   step 0
src/state/       store.ts (snapshot + ui state), profile.ts                   step 0; each stream adds its ui state in a marked block
src/game/        sessionHost.ts, debugApi.ts                                  step 0
                 pick.ts, changes.ts, logText.tsx (+ tests)                   WS-A
                 tiling.ts, reveal.ts, revealControl.ts (+ tests)             WS-B
                 tips.ts, toasts.ts (+ tests)                                 WS-C
src/platform/    wakeLock.ts, viewport.ts, useViewport.ts, haptics.ts         step 0 (copied)
src/art/         Tile.tsx, motifs.tsx, palette.ts, Rooster.tsx, Icons.tsx, Gallery.tsx (+ motifs.test.ts)   WS-A (step 0 leaves stubs)
src/ui/common/   Sheet.tsx, Toasts.tsx, ConnectionBanner.tsx, Confirm.tsx     step 0
src/ui/game/     GameScreen, TopBar, OppStrip, Trays, Center, BoardView, FloorRow, ActionBar, OppSheet, LogSheet, BagSheet   WS-A
                 TilingOverlay, PlaceChooser                                  WS-B
                 Tip                                                          WS-C
src/ui/screens/  ResultScreen, Reveal                                         WS-B
                 TitleScreen, LobbyScreen, HowToSheet, HowToScenes            WS-C (step 0 leaves bare Title and Lobby)
src/styles/      tokens.css, base.css (step 0), game.css (WS-A), tiling.css, reveal.css (WS-B), shell.css, tips.css (WS-C)
server/          hub.ts, rooms.ts, parse.ts, store.ts, static.ts, lanInfo.ts, testkit.ts (+ tests)   step 0
e2e/             helpers.ts (step 0), *.spec.ts (WS-C)
```

### 9.1 Session (`src/shared/session.ts`, given)
`Snapshot` carries `mode`, `botLevel`, `seat`, `free`, `names`, `connected`, `rooms`, `view`, `lastError`. The UI talks only to `Session`.
- **`onlineSession.ts`:** pysanky's, adapted: `create(name, free)`; saved `{ code, token }` in `kahli.session`; `debugCut`.
- **`localSession.ts`:** `createLocalSession({ mode: 'bot' | 'hotseat', level?, free?, seed?, storage?, now?, botDelay? })`, pysanky's adapted.
  - Runs the engine in the browser. Saved after every accepted intent in `localStorage` `kahli.local`: `{ v: 1, mode, level, name, state }`; a save with another `v` or one that fails `plausibleGame` is dropped.
  - `mode: 'bot'`: the human is seat 0, the bot seat 1; `names = [name, UK.botNameGreedy | UK.botNameStrong]`. After every change, while the bot has something to do (draft and `turn === 1`, or wall phase and `toPlace[1]`), a timer (700-1300 ms for a pick, 500 ms for a place; a fixed 0 in tests through `botDelay`) calls `chooseIntent(RULES, viewFor(RULES, state, 1), level)` and applies it. In `done` the bot votes `again` as soon as the human does.
  - `mode: 'hotseat'`: `names = UK.hotseatNames`; after every accepted intent `seat` = the seat that must act (5.6); `setSeat` lets a tester look from the other side. In `done` one `again` restarts.
  - `leave()` keeps the save; starting a new local game from the Title overwrites it.

### 9.2 Debug API (`?debug`, `window.__kahli`)
```ts
interface KahliDebug {
  state(): Snapshot;
  view(): GameView | null;
  legal(): Intent[];                              // legalIntents(RULES, view, view.you)
  send(intent: Intent): Promise<void>;            // resolves on the next snapshot of this client (state or rejection), 3 s timeout
  bot: { next(level?: BotLevel): Intent | null }; // what the bot would do in my place now, without doing it
  auto(level?: BotLevel): Promise<Intent | null>; // if I must act (a pick or a place): one bot move for my seat (default 'greedy'); returns it
  autoPlay(level?: BotLevel): Promise<number>;    // repeats auto() while I must act or the game is local, until 'done'; returns the number of intents
  ui: {
    select(from: Source, color: Color): void; target(to: Target): void; confirm(): void; undo(): void;
    open(what: 'opp' | 'log' | 'bag' | 'howto' | null): void;
    hints(on: boolean): void;                     // first-game hints are off under ?debug unless switched on
    state(): unknown;
  };
  local: { start(mode: 'bot' | 'hotseat', opts?: { level?: BotLevel; seed?: number; free?: boolean }): Promise<void>; seat(seat: 0 | 1): void };
  tiling: { skip(): void };
  reveal: { skip(): void };
  net: { cut(ms: number): void };
}
```
`auto` calls `chooseIntent(RULES, view, level)` directly: the bots work from the view. URL shortcuts as pysanky: `?bot=greedy|strong`, `?hotseat`, plus `&free` for the free stove and `&seed=<n>`; `?debug&gallery` shows the art page (10.6).

### 9.3 Toasts (`src/game/toasts.ts`, pure, tested)
Given the previous and the next view and the names, for the entries with `seq > prev.seq`: it became my turn → `toastYourTurn` and `vibrate(30)`; a `pick` with `rooster` → `toastRoosterYou` / `toastRoosterTheirs`; a `last` entry → `toastLastRoundYou` / `toastLastRound` (shown when the tiling overlay reaches that tile, not before); a `round` entry with `refilled` → `toastRefill`; a rejected intent → `errorText(lastError)`. One toast at a time, over the top bar, 3 s each, queued.

## 10. Look

Warm glazed ceramics on dark wood. The table is walnut; trays are lighter wooden boards; my board is a lime-washed wall with the stove set into it; tiles are glossy and slightly uneven, as if cut and painted by hand. SVG and CSS only, no image files, no CDN. Fonts through `@fontsource` (already in `package.json`): **Yeseva One 400** for display (title, scores, overlay titles) and **Nunito 600 / 800** for text and small numbers; import only the `cyrillic`, `cyrillic-ext` and `latin` subsets.

### 10.1 Tokens (`src/styles/tokens.css`, step 0 writes it verbatim)
```css
:root {
  --wood-0: #24150d; --wood-1: #3a2418; --wood-2: #4d3222;      /* table: deep, base, raised (trays, panels) */
  --lime: #f1e9d6; --lime-2: #e3d8bf; --lime-line: #c9b994;      /* my board: lime-washed wall, its shade, its joints */
  --clay: #d8b48a; --clay-2: #c49a6c;                            /* unglazed clay: empty stove cells, empty shelf cells */
  --ink: #2c1a10; --ink-soft: #6a5140;                           /* text on lime: 13.8:1 and 6.1:1 */
  --text: #f6ecd6; --text-soft: #cdb898;                         /* text on wood: 12.4:1 and 7.5:1 on --wood-1 */
  --gold: #e8b23a;                                               /* my turn, confirm, lit targets, scores popping */
  --ok: #7fd1a3; --bad: #e2533a;                                 /* penalty numbers, cracks */
  --glaze-green: #35a06a;  --line-green: #2c1a10;
  --glaze-ochre: #e2a72a;  --line-ochre: #4a2c12;
  --glaze-terra: #a53f24;  --line-terra: #f6efdc;
  --glaze-cobalt: #2456a6; --line-cobalt: #f6efdc;
  --glaze-cream: #f3ead6;  --line-cream: #6b3a1e;
  --font-display: 'Yeseva One', serif; --font-body: 'Nunito', sans-serif;
  --safe-t: env(safe-area-inset-top, 0px); --safe-b: env(safe-area-inset-bottom, 0px);
  --ease: cubic-bezier(.2, .8, .2, 1);
}
```
The five glazes differ in lightness as well as hue (cream 93, ochre 72, green 59, terra 41, cobalt 37 in L*), so they stay apart in greyscale; the green/terra pair, the weak one for red-green colour blindness, is carried by three more things: the pictures (bird against deer), the frame style (10.2), and the line colour (dark lines on green, light lines on terra).

### 10.2 The tile (`src/art/Tile.tsx`, `motifs.tsx`, `palette.ts`)
`<Tile kind={Color} size={number} seed?={number} state?={'normal' | 'ghost' | 'faint' | 'broken'} />` draws one tile as inline SVG, `viewBox="0 0 40 40"`. Pure: the same props give the same tile. `seed` (default 0; the UI passes a stable number per place, e.g. `tray * 4 + index` or `row * 5 + col`) chooses the hand-made variation.

Layers, bottom to top:
1. **Body:** a rounded square 38x38 at (1, 1), radius 5, filled with the glaze colour. Its four corners are moved by up to ±0.6 px from `seed` (a tile is never a perfect square).
2. **Frame:** drawn in the line colour, 1.4 px, inset 4. One frame style per kind, so the frame alone tells the kinds apart:
   `green` a plain line with a dot in each corner; `ochre` a line of short dashes (a rope); `terra` a plain line with a small triangle in each corner pointing in; `cobalt` a wavy line (four waves a side); `cream` a double thin line.
3. **Motif:** in the line colour, centred, in a 22x22 box, stroke 1.6 with round caps, simple fills allowed. Turned by −3°..+3° from `seed`.

| Kind | Motif | Drawing (in a box −11..11) |
|---|---|---|
| `green` | пташка | a plump teardrop body lying on its side, pointed end to the left as a beak: `M-9 -1 C-4 -8 6 -6 7 1 C7 6 0 8 -4 5 Z`, filled; an eye (a dot r 1 in the glaze colour) at (-4, -1); a tail of three strokes from (7, 1) fanning to (11, -5), (11, 0), (11, 5); two short legs from (0, 6) and (3, 6) down to y 10; a wing: one arc inside the body in the glaze colour |
| `ochre` | квітка | eight petals: ellipses rx 2.2 ry 4.6 centred 5.5 from the middle, turned k x 45°, filled; a centre disc r 2.4 in the glaze colour with a line-colour dot r 1 |
| `terra` | олень | side view, facing left: a body `M-6 0 L6 0 L7 4 L-5 4 Z` filled; a neck and head: a stroke from (-5, 0) up to (-8, -5) with a small filled triangle head; antlers: two branched strokes from the head up to y -11; four legs: strokes from the body down to y 10, the front and back pairs slightly splayed; a short tail stroke at (7, 0) |
| `cobalt` | риба | an almond body `M-9 0 C-4 -7 4 -7 7 0 C4 7 -4 7 -9 0 Z` filled; a tail: a filled triangle (7, 0) (11, -5) (11, 5); an eye (glaze-colour dot r 1.1) at (-5, -1); two scale arcs in the glaze colour inside the body; one fin stroke on top |
| `cream` | вазон | a pot: a filled trapezoid (-4, 10) (4, 10) (5.5, 5) (-5.5, 5); a stem from (0, 5) to (0, -9); two pairs of curved branches leaving the stem at y 1 and y -4, each ending in a filled bud r 1.6; a bud r 2 at the top. On the cream tile the buds are filled with `--glaze-terra` and `--glaze-green` alternately (the Kosiv look), everything else in the line colour |

4. **Glaze:** a linear gradient from the top-left corner, white at 26% → 0% by the middle; a soft dark edge inside the bottom and right sides (black 0% → 18%, 3 px); one small highlight blob (an ellipse 6x2.5, white 35%) whose position moves a little with `seed`; 0 to 2 pin-hole specks (r 0.5, black 15%) from `seed`.

States: `ghost`: the whole tile at 50% with a dashed gold outline (previews). `faint`: for empty cells of the painted stove: the body in `--clay`, the frame and the motif in the kind's glaze colour at 45%, no glaze layer (an unfired tile waiting for its place). `broken`: the normal tile with a jagged crack path from one edge to another in `--ink` and the two halves pulled 1 px apart (shard slots).

Sizes: at `size < 20` (the opponent miniature, the log) the frame is dropped and the motif stroke is 2.4; at `size < 12` only the body and the glaze are drawn.

### 10.3 The board (`src/ui/game/BoardView.tsx`)
```ts
interface BoardViewProps {
  board: Board; free: boolean; cell: number; pitch: number;          // sizes in px
  readOnly?: boolean;
  litShelves?: number[]; litFloor?: boolean; dimShelves?: number[];   // picking (5.2)
  ghost?: { to: Target; color: Color; placed: number; broke: number; rooster: boolean } | null;
  pulseCell?: { row: number; col: number } | null;                    // where a completing shelf's tile will go
  choose?: { row: number; color: Color; cols: number[]; picked: number | null } | null;   // free stove (5.3)
  mark?: { rows?: number[]; cols?: number[] };                        // gold outlines (result)
  onShelf?(i: number): void; onFloor?(): void; onCell?(row: number, col: number): void;
}
```
- **Shelves:** row *i* has *i + 1* cells, right-aligned, so they form a staircase against the gutter. An empty shelf cell is a `--clay-2` socket with an inner shadow; a filled one holds a `<Tile>`. Tiles fill from the right (the cell next to the stove first). Between shelf and stove a small arrow glyph (`▸`, 8 px, `--ink-soft`) shows where a full shelf sends its tile; it turns gold when the shelf is full.
- **Stove:** a 5x5 grid framed like a stove face: a `--lime-2` surround with a 2 px `--lime-line` joint between cells and a moulded cornice line on top (a simple double rule). Painted stove: empty cells are `<Tile state="faint">` of `RULES.layout[row][col]`. Free stove: empty cells are plain `--clay` with a small centre dot. Set tiles are normal tiles.
- **Shards** (`FloorRow.tsx`, used under the board): seven sockets, each with its penalty under it in `--bad`; taken slots hold `<Tile state="broken">` or the rooster.
- The same component at `cell = 22` is the opponent sheet's small sibling and the result screen's stove; at `cell = 9` it is not used (the miniature of the opponent strip is its own simple SVG).

### 10.4 The rooster, the trays, icons
- **Rooster** (`Rooster.tsx`): a clay whistle seen from the side in a round token: an ochre body with a fan tail of three feathers, a terracotta comb and wattle, a cobalt wing stripe, a hole dot on the tail (it is a whistle), a dark eye. 36 px in the middle, 31 px in a shard slot, 14 px in the miniature. Never an emoji.
- **Tray:** a board of `--wood-2` with a lighter 1 px top edge, radius 10, a faint grain (two repeating linear gradients). An empty tray: a dashed 1.5 px outline at 35%.
- **The middle:** a strip of coarse cloth: `--lime-2` at 14% over the wood with a woven pattern (two crossing repeating gradients at 4 px), radius 10.
- **Icons** (inline SVG): log, question mark, undo arrow, enlarge, bag, tick, cross. No emoji in the UI.

### 10.5 Motion (all short; all off under `prefers-reduced-motion` except state changes)
- selected tiles lift 6 px (120 ms);
- a confirmed pick: tiles fly from the source to their cells along a slight arc, 250 ms, 40 ms apart; a tray's other tiles slide to the middle (200 ms);
- **a break:** a tile landing in a shard slot shakes 2 px twice and its crack draws in (180 ms); one `vibrate(20)` on my own break;
- **a glaze:** a tile set into the stove arrives matt (the glaze layer at 0), then the highlight sweeps across it once from left to right (300 ms) and stays: this is the "it scored" moment; the «+n» rises 14 px and fades (500 ms);
- runs being counted are outlined in gold for the time of the caption;
- sheets 200 ms; the «what changed» ring pulses twice (2 x 600 ms).
Viewport guards, wake lock and haptics: copy `src/platform/` from pysanky.

### 10.6 Gallery and checks
- `?debug&gallery` (`Gallery.tsx`, as pysanky's): every kind at 64, 31, 22, 16 and 9 px in all four states, eight seeds of each kind side by side, the rooster at its three sizes, a painted and a free `<BoardView>` half full, a tray and the middle. A screenshot goes to `docs/screens/gallery.png`.
- `src/art/motifs.test.ts`: render all five kinds in all states and sizes to a string with `react-dom/server`: no `NaN`, no `undefined`; the five kinds differ at every size from 12 up; each contains the hex of its glaze; two seeds of one kind differ at 31 px; the frame styles are pairwise different.

## 11. Bots (`src/ai/bot.ts`, given)

`chooseIntent(rules, view, level, params?)` returns one legal intent for the seat `view.you`: a `pick` when it is that seat's turn in the draft, a `place` when `view.toPlace[you]` is set. It decides from the **view**. Deterministic.

- **greedy («Гриць»):** tries every legal pick and keeps the one after which its own board is worth most by a simple count: the points its full shelves would score right now, minus half the shard penalty, plus a little for every started shelf. It never looks at the opponent, the bonuses or the rooster. On the free stove it puts a tile where it scores most now.
- **strong («Явдоха»):** values a position as *my expected final score minus the opponent's*: the stove points the full shelves will give, the shards, a share of every end bonus in sight (a column with four tiles counts for about half its 7), started shelves by how full they are and whether their kind is still on the table, the rooster. If a row is about to be completed it knows the game ends and counts the exact bonuses, so it ends a game it is winning and avoids ending one it is losing. Over this it runs an alpha-beta search that deepens one pick at a time (my pick, the opponent's best answer, mine again...) until the round is played out or a budget of 8000 evaluations is spent (`BOT_PARAMS.nodes`, the one dial of its strength); with few tiles left it plays the round out exactly. Denying the opponent a kind and pushing shards onto them both come out of the search. On the free stove it also weighs the bonuses in sight and keeps columns open for its started shelves.
- Strength and cost: `docs/BALANCE.md`. The budget is counted in evaluations, not time, so the bot plays the same on every device; about 15 ms a move on a laptop (slowest seen: 110 ms), so expect up to a few hundred ms on a phone in the worst case. Run it on the main thread inside the bot's "thinking" timeout; no worker.

The bot lives only in the browser (`LocalSession`, mode `bot`). The hub has no bot.

## 12. End of the game: the staged reveal

After the last round's tiling overlay. `src/game/reveal.ts` exports a pure `revealScript(view)`; `Reveal.tsx` plays it; a tap anywhere or `btn-skip` (`revealSkip`) jumps to the final table (3.4). It plays once per game and device (`sessionStorage` `kahli.revealed.<code or 'local'>.<game>`).

| # | At | What |
|---|---|---|
| 1 | 0.0 s | Both stoves side by side (cell 22), names and the scores before bonuses. `revealClose`, `revealCloseSub` (`revealStuck` when the log has a `stuck` entry). One vibration (60 ms). |
| 2 | 1.2 s | Rows: on both stoves every full row gets a gold outline, one after another (300 ms each); under each stove `revealRows` with the arithmetic («2 × 2 = +4»); the score ticks. A stove with none shows nothing for this step. |
| 3 | after 2 | Columns the same way: `revealCols`. |
| 4 | after 3 | Kinds: the five tiles of a complete kind glaze-sweep together: `revealColors`. A player with no bonus at all gets `revealNoBonus`. |
| 5 | +0.8 s | `revealTotal`: both totals pop (scale 1.3 → 1). The winner's stove gets a gold frame; `revealWinnerYou` / `revealWinner` (in hot seat always `revealWinner`), `revealTieRows` when `decidedBy === 'rows'`, `revealDraw` when it is a shared win; the loser's phone shows `revealLoserYou`. A double vibration on the winner's phone. |
| 6 | +0.8 s | The table of 3.4. |

At most about 8 s. Under `prefers-reduced-motion` only step 6 is shown.

## 13. Project setup

- `package.json` (given): scripts `dev`, `build`, `preview`, `typecheck`, `test`, `test:e2e`, `sim`, `trace`, `hub`, `lan`. Every script is a plain command chain with `&&` only, so it works from PowerShell. No env-var prefixes, no shell globs, no `rm`.
- Ports: hub **5291**, vite dev **5293** (proxy `/ws` → `ws://localhost:5291`), preview **4293**, e2e **4295** (`E2E_PORT`).
- `playwright.config.ts` (step 0): copy pysanky's; `E2E_PORT` default 4295; data dir `.rooms-e2e`; projects `desktop`, `small` (360x640, touch, `@small` only), `portrait` (Pixel 7, `@portrait` only); `webServer.command` as pysanky with the port and `--seed 7`.
- `package-lock.json` is committed; the owner runs `npm ci`. Do not add dependencies without a line in `DEVIATIONS.md`.
- `index.html` and `public/*` (given): theme colour `#3a2418`; step 0 may redraw `favicon.svg` / `icon.svg` with the real `<Tile>` art once WS-A lands.
- Launcher: add `{ id: 'kahli', dir: 'kahli', name: 'Кахлі', port: 5291, kind: 'hub' }` to `GAMES` in `hub/launch.mjs` (step 0).
- Windows run: `cd $HOME\YearPercentageBot`, `git pull`, `cd kahli`, `npm ci`, `npm run lan`; phones open `http://<laptop-ip>:5291/`.

## 14. Test plan

### 14.1 Unit (vitest, `src/**/*.test.ts`)
- `engine.test.ts` (given, 33 tests): the stove layout (rows, columns, both diagonals, not the one-step shift, no equal neighbours); hand-scored tiles (1, 3, 2 + 2, 3 + 3, 5 + 5, a gap); the penalty sums; the bonuses; setup; every branch of a pick (tray, middle, rooster first, overflow, straight to the shards, the eighth shard, the rooster with a full row of shards) and every error code; a whole scripted round with its scores, the box and the next opener; the score floor at 0; the opener when nobody took the rooster; the end trigger, the bonuses, both tie-breaks, the rematch; the free stove (choices, refusals, the single-column automatic set, the breaking shelf, `rowCompletable`, the stuck ending); **tile conservation after every intent of 120 random games on both stoves**, with the previews compared to what the engine did; the view hides the bag order, the seed and the generator.
- `plausible.test.ts` (given): accepts every state of real games after a JSON round trip; refuses 99 and 101 tiles, a wrong version, a missing tray, a negative score, a tile in a wrong painted cell, a second rooster, an unknown phase.
- `bot.test.ts` (given): both levels return only legal intents on both stoves; deterministic; the same answer for a view and its JSON copy; strong beats greedy in at least 26 of 40 games; greedy beats random in at least 38 of 40.
- `uk.test.ts` (given): `plural`; every `IntentError` and `RoomError` has a text; every kind has a name and three forms; the how-to states the numbers of `RULES` and each page is short; ten tips within their length limits.
- step 0 adds: `localSession.test.ts` (bot mode plays to `done` on both stoves with `botDelay: 0`, the bot also answers its own `place`; hot seat follows the seat that must act, also in the wall phase; save and resume; a damaged save is dropped), `onlineSession.test.ts`, `socket.test.ts` as pysanky.
- WS-A: `pick.test.ts` (every branch of `tapGroup` and `tapTarget`; `previewOf` equals the engine's log entry along 30 bot games; `stillLegal`), `changes.test.ts`, `motifs.test.ts` (10.6).
- WS-B: `tiling.test.ts` (along 30 bot games on both stoves: applying the script's steps to `boardsAfterDraft` gives exactly `next.players`; the scores in the steps add up; my board comes first; a `choose` step exists exactly when `toPlace` is set; no `next` step when the game is over), `reveal.test.ts` (step order; the no-bonus branch; both tie lines; the stuck line).
- WS-C: `tips.test.ts` (each row of the table in 4.3; a seen tip never returns; `off` silences all), `toasts.test.ts` (9.3).

### 14.2 Hub (vitest, `server/*.test.ts`, fake sockets)
Adapted from pysanky: create/join/rejoin/leave, home code 1111, `room_full`, takeover of a disconnected seat, strict `parseFrame`/`parseIntent` (a tray index 5, `to: 5`, an unknown kind, extra keys, `create` without `free` → `bad_frame`), rate limit; `free` travels from `create` to the room list, the `RoomView` and the game; both seats' `state` frames are equal apart from `you` / `yourTurn` and never contain `seed`, `rs` or an array under `bag`; `store`/`restore`: save, atomic write, a game restored mid-way continues with the same tiles (compare with an uninterrupted run of the same seed and intents), corrupt and implausible files are skipped; `static`, `lanInfo`. One test plays a whole game over a real hub (`startHub({ port: 0 })`) with two sockets driven by `chooseIntent` on the received views, kills the hub half-way, restarts it on the same data dir and finishes the game; once on each stove.

### 14.3 End-to-end (Playwright, WS-C)
`e2e/helpers.ts`: `openPhone(browser, name)`, `dbg(page, fn)`, `seatTwo()`, as pysanky, with `__kahli` and the `kahli.*` keys.
- `happy.spec.ts`: two contexts; create + join through the room list; both see the same trays; real taps: a group on a tray, a lit shelf, the preview sentence, `btn-confirm`; the other page shows the «what changed» sentence; a pick from the middle takes the rooster; a pick with overflow shows the new penalty before confirm; then `__kahli.auto()` on whichever page must act; the tiling overlay appears on both and can be skipped; both pages reach the result with the same totals and winner; `again` on both starts game 1.
- `pick.spec.ts` `@small`: select, change target, undo, a dimmed shelf gives its reason toast, straight to the shards with `btnConfirmFloor`; nothing is sent before confirm (the other page's view does not change).
- `free.spec.ts`: a local free-stove bot game from the Title toggle; at the end of a round the chooser shows «+n» on legal cells; a tap and confirm set the tile; a dimmed cell gives `whyBadCell`.
- `tiling.spec.ts`: the overlay's captions contain the arithmetic of the log entries; skip works; after a reload in the next round it does not replay.
- `tips.spec.ts`: with `ui.hints(true)` and a fresh storage: `firstPick` shows on the first turn, `chooseShelf` after selecting, neither returns after «Зрозуміло»; `tipsOff` silences the rest; the Title toggle brings them back.
- `bot.spec.ts`: `/?debug`, start a bot game from the Title by tap, `autoPlay()` to the result, the reveal can be skipped; both levels, both stoves.
- `hotseat.spec.ts`: a hot-seat game: the boards swap with the turn; the banner names the mover; `autoPlay()` finishes it.
- `reconnect.spec.ts`: mid-game `net.cut(3000)` → banner → same state; page reload → same seat and state; a reload in the wall phase of a free-stove game reopens the chooser.
- `shell.spec.ts`: the how-to opens once by itself, its five pages turn, the scenes render; the stove toggle is remembered.
- `layout.spec.ts` `@small` and `@portrait`: Title, Lobby, Game (idle, group selected, target chosen, opponent's turn, every sheet, the tiling overlay, the chooser), Result: `scrollWidth <= innerWidth`; at 360x560 the game screen has no vertical scroll and the action bar is fully visible; every visible `button`, `[role=button]`, `input` is at least 44x44 except `[data-testid^="tray-"]` groups (at least 32x32); no text is clipped in the action bar (`scrollHeight <= clientHeight`).
Do not run `playwright install`. If the browsers are missing, say so and rely on unit and hub tests plus a manual two-window run.

## 15. Workstreams

**Step 0 lands first, alone. Then WS-A, WS-B and WS-C run in parallel** from the step-0 commit and touch disjoint files. Nobody edits the given content and contract files (`rules.ts`, `uk.ts`, `types.ts`, `wire.ts`); see the note at the top.

### Step 0. Scaffold: hub, sessions, shell (one agent, mostly copying from pysanky)
Owns: `server/**`, `src/session/**`, `src/state/**`, `src/platform/**`, `src/game/sessionHost.ts`, `src/game/debugApi.ts`, `src/ui/common/**`, `src/styles/tokens.css`, `src/styles/base.css`, `src/main.tsx`, `src/App.tsx`, `playwright.config.ts`, `e2e/helpers.ts`, the line in `hub/launch.mjs`, `docs/DEVIATIONS.md`.
It also leaves working stubs with the final props so that all three streams can start: `src/art/Tile.tsx` (a rounded square in the glaze colour with the first letter of the kind's name), `src/art/Rooster.tsx` (a circle), `src/ui/game/BoardView.tsx` (the full props of 10.3, plain boxes, the callbacks wired), bare `TitleScreen` and `LobbyScreen` (functional, unstyled, with the stove toggle), a `GameScreen` that prints the view as text with the test id `game-screen` and lists `legal()` as buttons, a `ResultScreen` with `btn-again` and `btn-title`, and `src/ui/game/Tip.tsx` exporting a `<TipLayer />` that renders nothing yet (WS-C fills it).
Done when:
- `npm ci`, `npm run typecheck`, `npm test`, `npm run build` pass; the tests of 14.2 and the step-0 part of 14.1 exist and pass;
- `npm run hub` starts on 5291 and prints the banner with the code 1111; `node hub/launch.mjs --only kahli` lists «Кахлі»;
- two browser windows on `npm run lan` with `?debug` finish a whole game through `__kahli.autoPlay()`, including one hub restart and one page reload in the middle; once on each stove;
- `?bot=greedy`, `?bot=strong`, `?hotseat`, each with and without `&free`, start local games that `autoPlay()` finishes.

### WS-A. The table: art, game screen, picking
Owns: `src/art/**`, `src/ui/game/` (`GameScreen`, `TopBar`, `OppStrip`, `Trays`, `Center`, `BoardView`, `FloorRow`, `ActionBar`, `OppSheet`, `LogSheet`, `BagSheet`), `src/styles/game.css`, `src/game/pick.ts`, `changes.ts`, `logText.tsx` and their tests; its ui state (`sel`, `sheet`, `seenSeq`) in a marked block of `src/state/store.ts`; fills `debugApi.ui` except `hints`.
Done when:
- the game screen is section 3.3 with every test id named there and in 3.5 (`game-screen`, `top-bar`, `opp-strip`, `trays`, `tray-<i>`, `tray-<i>-<kind>`, `center`, `center-<kind>`, `rooster`, `my-board`, `shelf-<i>`, `cell-<r>-<c>`, `floor`, `penalty`, `my-score`, `action-bar`, `btn-confirm`, `btn-undo`, `btn-log`, `btn-help`, `btn-bag`, `opp-sheet`, `log-sheet`, `bag-sheet`, `toast`); `BoardView` keeps the props of 10.3 exactly (WS-B and WS-C use it); `GameScreen` renders `<TipLayer />` once, as the stub did, and mounts `<TilingOverlay />`;
- sections 5.1, 5.2, 5.4, 5.5 and 5.6 work exactly as written, checked by hand at 360x640 with touch emulation in a bot game and a hot-seat game: a pick that fits, one that completes a shelf, one with overflow, one straight to the shards, the first pick from the middle with the rooster, every refusal toast, undo, the «what changed» marks;
- the five tiles, the four states, the rooster, trays and the middle are drawn as 10.2-10.4; the `?debug&gallery` page shows them and `motifs.test.ts` passes;
- no horizontal scroll and no vertical scroll on the game screen at 360x560; tap sizes as 14.3 `layout`;
- every string comes from `uk.ts`; `npm run typecheck`, `npm test`, `npm run build` pass.

### WS-B. The scoring shows: tiling overlay, free-stove chooser, result and reveal
Owns: `src/ui/game/TilingOverlay.tsx`, `PlaceChooser.tsx`, `src/ui/screens/ResultScreen.tsx`, `Reveal.tsx`, `src/styles/tiling.css`, `reveal.css`, `src/game/tiling.ts`, `reveal.ts`, `revealControl.ts` and their tests; its ui state (`tiling`, `placePick`, `revealed`) in a marked block of the store; fills `debugApi.tiling` and `debugApi.reveal`. Uses `<BoardView>` and `<Tile>` only through their props (the stubs until WS-A lands).
Done when:
- `TilingOverlay` renders `<TipLayer />` once and pauses while a tip is open (`useApp(s => s.tip)` is not null);
- section 6 works exactly as written on both stoves: every caption carries the arithmetic of its log entry, my board plays first, skipping works, a reload does not replay, reduced motion shows stills;
- section 5.3 works: legal cells show their points, a choice can be changed before confirm, the two players choose independently (checked with two windows on a free-stove game), the wait line shows;
- the result screen is 3.4 and the reveal is section 12, with the test ids `tiling-overlay`, `tiling-caption`, `tiling-score`, `btn-skip`, `place-chooser`, `result-screen`, `btn-again`, `btn-title`;
- `tiling.test.ts` and `reveal.test.ts` pass; `npm run typecheck`, `npm test`, `npm run build` pass.

### WS-C. Around the table: title, lobby, how-to, hints, toasts, e2e, README
Owns: `src/ui/screens/TitleScreen.tsx`, `LobbyScreen.tsx`, `HowToSheet.tsx`, `HowToScenes.tsx`, `src/ui/game/Tip.tsx`, `src/styles/shell.css`, `tips.css`, `src/game/tips.ts`, `toasts.ts` and their tests, `e2e/*.spec.ts`, `README.md`, `docs/screens/**`; its ui state (`tip`, hints profile) in a marked block of the store; fills `debugApi.ui.hints`. `<Tip>` anchors to zones by their `data-testid`, so it needs no change in WS-A's files; `GameScreen` and `TilingOverlay` each render one `<TipLayer />` (a one-line import that step 0 already puts into the stubs). After WS-A and WS-B are merged, WS-C makes the e2e suite green and may fix bugs in any file of `kahli/`.
Done when:
- Title, Lobby and the how-to are sections 3.1, 3.2 and 3.7 with the test ids `title-screen`, `lobby-screen`, `btn-create`, `btn-join`, `code-input`, `room-<code>`, `setup-painted`, `setup-free`, `btn-bot-greedy`, `btn-bot-strong`, `btn-hotseat`, `btn-resume`, `btn-howto`, `hints-toggle`, `howto-sheet`, `howto-page-<id>`, `net-banner`; the five scenes play and scene 2 reacts to a tap;
- the hints of 4.3 appear at their moments, once each, and the toggle works (`tip-<id>`, `btn-tip-ok`, `btn-tips-off`); the toasts of 9.3 work;
- `npm run test:e2e` passes after the merge, or is reported as not runnable for lack of browsers together with a written manual two-window check;
- `README.md`: Ukrainian part first (how to start on Windows, how to join, the rules in ten lines, the two stoves, the two bots), a short English dev section (scripts, ports, `?debug`, `npm run sim`);
- screenshots of every screen at 360x640 are in `docs/screens/`;
- `npm run typecheck`, `npm test`, `npm run build` pass.

## 16. Decisions that are closed

- Two players only. No spectators, no accounts, no sound, no chat, no timer. Nothing leaves the LAN.
- The numbers of section 2 are the classic two-player ones and are not tuned. The stove layout is ours (2.9).
- No ready step: the game starts when the second player sits down. The first opener is a coin from the seed; in a rematch the loser.
- The stove variant is chosen by whoever creates the game and cannot change inside a room.
- A pick is tap, tap, confirm. No drag and drop. No undo after confirm.
- The trays' tile groups are 32 px tap targets at 360 px (the stated exception to 44 px).
- The free stove resolves the two players' choices independently, not in turn order.
- On the free stove a shelf with one legal column is set without asking; the UI warns but does not forbid collecting a kind that will have no column.
- The free stove's stuck ending (2.7) is our own safety rule.
- The tiling playback shows my board first; it is skippable and never replays.
- Hints are on by default, once each per device, and one toggle switches them all.
- The bots decide from the view and run in the browser only; there is no bot seat on the hub.
- The player is addressed neutrally in the copy («ти», «суперник»); the past tense is avoided where it would need a gender.

## 17. For the owner to decide (none blocks the build)

1. **The name.** «Кахлі». Alternatives: «Піч», «Кахлярі».
2. **The rooster with a full row of shards.** The classic rulebook does not say what happens when a player takes the first-move marker with all seven penalty slots taken. We chose: the player still opens the next round, the marker takes no slot and costs nothing. The other reading (the marker pushes nothing and the player does not become the opener) seemed worse.
3. **The stuck ending on the free stove** (2.7): ours, needed so that a game can always end. It should never be seen in real play.
4. **Tray tap targets** of 32 px at 360 px wide. The alternative is two rows of trays (3 + 2) with 38 px targets, which costs 44 px of height and squeezes the board rows from 44 to 36 px.
