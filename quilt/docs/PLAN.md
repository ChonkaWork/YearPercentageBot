# «Шито-крито» — build plan

A competitive patch-stitching game for two phones and one laptop hub. Two witches sew a quilt each from a shared circle of scraps before the third rooster crows. About 20-30 minutes.

The genre is the time-track tile-buying puzzle. The mechanics are the genre's; **everything else is our own**: name, theme, look, the 30 patches, their prices, the track and every number. Builders must not "fix" the content towards any published game.

Already in the repo (written and tested with this plan, treat as given):

| File | What |
|---|---|
| `src/shared/types.ts` | the contract: content types, `GameState`, `Intent`, `GameView`, `Result` |
| `src/shared/wire.ts`, `src/shared/session.ts`, `src/shared/constants.ts` | wire frames, the `Session` interface, ports and storage keys |
| `src/content/pieces.ts` | `RULES` (track, numbers) and `PIECES` (30 patches). Balanced; see `docs/BALANCE.md` |
| `src/content/uk.ts` | every UI string, `fmt`, `plural`, `errorText`, hub banner lines |
| `src/engine/geometry.ts` | orientations, fitting, the placement helpers `firstSpot`, `magnet`, `reorient` |
| `src/engine/engine.ts` | `newGame`, `applyIntent`, `offersOf`, `passGain`, `scoreOf`, `resultOf` |
| `src/engine/view.ts`, `src/engine/preview.ts` | `viewFor`, `previewMove` |
| `src/ai/bot.ts` | `chooseIntent(content, state, seat, level)`: the greedy and the strong bot |
| `src/engine/engine.test.ts` | reference tests (extend, do not delete) |
| `scripts/balance.ts`, `scripts/duel.ts`, `scripts/trace.ts` | the balance sim and two helpers |
| `package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.ts`, `.gitignore` | project setup with the right ports |
| `index.html`, `src/main.tsx` | placeholders so the build passes; WS2 replaces them |

**Builders do not change rules, numbers or copy.** `pieces.ts` and `uk.ts` are final. If something looks wrong, write it into `docs/DEVIATIONS.md` and tell the owner instead of rewording or retuning. A bug in the given engine or bot may be fixed, with a test and a line in `DEVIATIONS.md`.

`detective/` is the reference for everything technical (hub, rooms, persistence, reconnect, lobby, code 1111, debug API, tests). `express/` is the reference for a bot seat in a local session and for Playwright. Copy and adapt files; never import across packages and never modify the other games.

---

## 1. Pillars

1. **One tense decision per turn.** Three patches for sale, or spin thread. Every option shows its full price (thread, time, what it does to the turn order) before you commit.
2. **Sewing must feel good on a phone.** Pick, slide, turn, flip, see at once whether it fits, confirm with a big button. Nothing is sent until you confirm; cancelling costs nothing.
3. **Everything is open.** Both players see the circle, the track and both quilts. No hidden information, no dice after the shuffle.
4. **Cosy-eerie, with a wink.** Stitched patches, spiders that spin your thread, a moth that eats the holes at the end, a cat that picks the better quilt.
5. **Short.** About 38 actions per game for both players together. The laptop is only a hub; the phones do the rest.
6. **Server-authoritative.** The hub runs the pure engine and sends each seat its view. The same engine runs in the browser for the bot and one-device modes.

## 2. Rules (exact)

All numbers come from `RULES` and `PIECES` in `src/content/pieces.ts`. The engine is the source of truth; this section describes it.

### 2.1 Things
- **Quilt (ковдра):** a grid of 8x8 cells for each player, empty at the start.
- **Thread (мотки ниток):** the currency. Each player starts with 8.
- **Night track (стежка ночі):** spaces 0..40. Both tokens start on 0. Space 40 is «треті півні», the end.
- **Bells (дзвони):** on spaces 5, 11, 17, 23, 28, 33, 38.
- **Bonus patches (латки):** one 1x1 patch on each of the spaces 7, 15, 22, 30, 36.
- **Patches (клапті):** 30, listed in 2.8. Each has cells, a cost in thread, a time in steps and 0-3 spiders (павучки, the income symbol).
- **The circle and the moth (Міль):** the 30 patches lie in a circle in a seeded random order. The moth marks a gap in the circle. At the start the moth sits right after «Нитка» (the 2-cell patch), so «Нитка» is the last patch in line.
- **The cat (кіт Смалець):** one, goes to the first player with a fully covered 6x6 square.

### 2.2 Whose turn
- The player whose token is **behind** on the track moves. A player far behind moves several times in a row.
- Both tokens on the same space: the player who **arrived there last** moves. (At the start: the first player, see 2.7.)
- A token on space 40 never moves again. The other player keeps moving until it is there too.

### 2.3 A turn: one of two actions
**A. Sew a patch (`buy`).**
1. Choose one of the **three patches right after the moth** (clockwise). Fewer than three left: all of them.
2. You must have at least its cost in thread, and you must place it: any rotation (4) and mirror (2), fully inside your quilt, not overlapping anything. The patch stays where you put it for the rest of the game.
3. Pay the cost. The spiders of the patch count as yours from now on.
4. The moth moves to the place of the bought patch. (So the patches it flew over are now the last in line.)
5. Your token moves forward by the patch's time, but not past 40.

**B. Spin thread (`pass`).**
Move your token to the space **one ahead of the opponent's token** (not past 40) and take 1 thread per step moved. This is always possible.

### 2.4 While the token moves
For a move from space `a` to space `b` (both actions):
- **Bells:** for every bell `x` with `a < x <= b` you receive `2 + your spiders` thread. A patch bought this turn already counts.
- **Bonus patches:** every bonus patch `x` with `a < x <= b` that is still on the track is yours. You must sew each one at once on any empty cell (`patch` intent) before anything else happens. A full quilt takes none. The opponent can no longer get those patches.

### 2.5 The cat
After every sewn patch (bought or bonus): if nobody has the cat and the quilt of the player who just sewed contains a fully covered 6x6 square, that player gets the cat. It is worth 6 points and never moves.

### 2.6 End and score
The game ends when both tokens are on space 40 and no bonus patch is waiting.

`score = thread left + 6 if you have the cat - 2 x empty cells of your quilt`

Higher score wins. Equal scores: **the player who moved second in this game wins** (`RULES.tieTo`). There are no draws.

### 2.7 Start and rematch
- The hub picks a random 32-bit seed. The seed shuffles the circle and flips the coin for who moves first.
- Rematch («Ще одну ковдру», both players agree): new seed, new circle, **the loser moves first**.

### 2.8 The patches
`cells` are drawn here; the data is in `pieces.ts`. Cost / time / spiders.

| id | Name | Shape | Cells | Cost | Time | Spiders |
|---|---|---|---|---|---|---|
| nytka | Нитка | `##` | 2 | 1 | 1 | 0 |
| svichka | Свічка | `###` | 3 | 2 | 1 | 0 |
| kihot | Кіготь | `#.` / `##` | 3 | 1 | 2 | 0 |
| mitla | Мітла | `####` | 4 | 2 | 2 | 0 |
| skrynia | Скриня | `##` / `##` | 4 | 5 | 2 | 1 |
| kliuka | Клюка | `#..` / `###` | 4 | 3 | 1 | 0 |
| mukhomor | Мухомор | `###` / `.#.` | 4 | 4 | 2 | 1 |
| blyskavka | Блискавка | `.##` / `##.` | 4 | 1 | 2 | 0 |
| vereteno | Веретено | `#####` | 5 | 5 | 1 | 0 |
| kocherga | Кочерга | `#...` / `####` | 5 | 4 | 3 | 1 |
| kazan | Казан | `#.#` / `###` | 5 | 2 | 3 | 0 |
| zirka | Зірка | `.#.` / `###` / `.#.` | 5 | 3 | 3 | 1 |
| kapeliukh | Капелюх | `.#.` / `.#.` / `###` | 5 | 5 | 2 | 1 |
| kazhan | Кажан | `#..` / `##.` / `.##` | 5 | 1 | 3 | 0 |
| harbuz | Гарбуз | `.#` / `##` / `##` | 5 | 7 | 3 | 2 |
| hadiuka | Гадюка | `##..` / `.###` | 5 | 3 | 2 | 0 |
| serp | Серп | `#..` / `#..` / `###` | 5 | 6 | 4 | 2 |
| kliuch | Ключ | `.#..` / `####` | 5 | 4 | 2 | 0 |
| korin | Корінь | `##.` / `.#.` / `.##` | 5 | 0 | 4 | 0 |
| zhaba | Жаба | `.##` / `##.` / `.#.` | 5 | 4 | 3 | 1 |
| pavutyna | Павутина | `###` / `###` | 6 | 9 | 4 | 3 |
| pomelo | Помело | `...#` / `####` / `...#` | 6 | 6 | 4 | 2 |
| skhody | Сходи | `#..` / `##.` / `.##` / `..#` | 6 | 1 | 4 | 0 |
| chobit | Чобіт | `#..` / `##.` / `###` | 6 | 5 | 3 | 1 |
| opudalo | Опудало | `.#.` / `###` / `.#.` / `.#.` | 6 | 4 | 4 | 1 |
| sova | Сова | `#.#` / `###` / `.#.` | 6 | 4 | 3 | 1 |
| vuzh | Вуж | `###..` / `..###` | 6 | 3 | 3 | 0 |
| kistka | Кістка | `#.#` / `###` / `#.#` | 7 | 3 | 5 | 1 |
| vyla | Вила | `#.#` / `###` / `.#.` / `.#.` | 7 | 7 | 4 | 2 |
| brama | Брама | `###` / `#.#` / `#.#` | 7 | 4 | 4 | 1 |

151 cells in total for 128 quilt cells; 22 spiders; about 8 patches are left in the circle at the end.

### 2.9 Why these numbers (short; details in `docs/BALANCE.md`)
- 8x8 and a 40-step track make time the scarce thing: a strong bot covers about 56 of 64 cells and spins about 6 times a game.
- Every bell pays a flat 2 thread on top of the spiders. This keeps the early game from stalling without making the spider snowball bigger.
- The first mover's edge is about half a point; the tie rule (2.6) cancels it.

## 3. Screens and flows

Portrait only, 360x640 minimum, designed so that the game screen fits in 360x560 (Chrome with the address bar). No page scroll on the game screen; `100dvh`. All touch targets at least 44x44 px, the main action buttons 56 px high. Routing is by state: no session → Title; seated alone → Lobby; `view.phase === 'play'` → Game; `'done'` → Result.

### 3.1 Title (`data-testid="title-screen"`)
```
+----------------------------------+
|          (moth, moon)            |
|          ШИТО-КРИТО              |
|     Відьомська ковдра на двох    |
|  Дві відьми, одне коло клаптів…  |
|  Твоє ім'я                       |
|  [ Оля_________________ ]        |
|  [    Нова гра на двох      ]    |
|  Ігри в цій мережі               |
|  [ Гра 1111 · Андрій чекає   > ] |
|  Код гри [ 1111 ] [Приєднатися]  |
|  Гра з ботом                     |
|  [ Тітка Мотря · шиє просто   ]  |
|  [ Кума Солоха · шиє хитро    ]  |
|  [Як грати]  (Один пристрій)     |  <- hot seat only with ?debug or ?solo
+----------------------------------+
```
- The socket opens when the screen mounts; the open-rooms list comes from `rooms` frames. Without a hub (plain `npm run dev`, or a file served elsewhere) the online part shows `UK.offline` and the bot buttons still work.
- A saved online session (`quilt.session`) is rejoined automatically; a rejected rejoin (`no_room`, `bad_token`) drops it and shows the Title. A saved local game (`quilt.local`) shows «Повернутися до шиття» above the bot buttons.
- Name: max 16 characters, saved in `quilt.name`, default `UK.defaultName`. `?room=1111` prefills the code.
- «Як грати» opens the how-to sheet (3.5). It opens by itself once, before the first game on a device (`quilt.howto`).

### 3.2 Lobby (`lobby-screen`)
Seated, the second seat empty: the code in big digits, `UK.lobbyWaiting`, «Вийти з гри». When the second player sits down the hub creates the game and both phones go straight to the Game screen (no ready step).

### 3.3 Game (`game-screen`), my turn, nothing picked
```
+------------------------------------+ y
| Оля  (spool)12 (spider)4 | ТВІЙ ХІД |  0   header 44: me left, turn chip centre,
|            Андрій (spool)9 (sp)3 [▦]|      opponent right with a 36px mini quilt
|------------------------------------|
| ▲   🔔    ▲🔔        🔔      🔔  🐓 | 44   night track 52: stitched line, 41 ticks,
| ·-·-·-▫-·-·-·-·-▫-·-·-·-·-▫-·-·-·-·|      bells above, bonus patches (▫) on the line,
|   ▼              До дзвону 3 · До латки 5  |  my hat ▲ above, the opponent's ▼ below
|------------------------------------|
|  +--+--+--+--+--+--+--+--+         | 96
|  |  |  |▓▓|▓▓|  |  |  |  |         |      my quilt: 8x8, cell 33..46 px
|  +--+--+--+--+--+--+--+--+         |      (272 px square at 360x560,
|  |  |  |▓▓|░░|░░|  |  |  |         |       336 px at 360x640)
|  |        ...                      |
|  +--+--+--+--+--+--+--+--+         |
|------------------------------------|
| 🦋 [Кажан ] [Зірка ] [Брама ] |Сов… | 380  circle strip 104: the moth, 3 big cards
|    [ ▚▚   ] [ ▞▞   ] [ ▙▟   ] | ▚.. |      (for sale), then the rest, smaller and
|    [1 ⧖3  ] [3 ⧖3 🕷] [4 ⧖4 🕷] |     |      dimmed; scrolls sideways
|------------------------------------|
| [      Прясти · +2         ]  [ ? ] | 490  action bar 60
+------------------------------------+ 550
```
Exact vertical budget: header 44, track 52, quilt `8*cell + 8`, circle 104, action bar 60, four gaps of 6. `cell = clamp(30, floor(min((W - 24) / 8, (H - 292) / 8)), 46)`, where `W`, `H` are the visual viewport. At 360x560 the cell is 33, at 360x640 it is 42 (width-bound), on a Pixel 7 it is 46.

- **Header.** Left: my name, thread (spool icon + number), spiders (spider icon + number). Right: the same for the opponent plus a mini quilt (8x8 at 4.5 px, filled cells only) that opens the «Чужа ковдра» sheet: the opponent's quilt at full size, read-only, with their holes and `scoreNow`. Centre chip: `turnYours` / `turnTheirs` / `turnAgain` (when I just moved and move again) / `turnBot`. A small cat icon sits next to the name of the cat's owner; before that it sits in the centre under the chip, greyed (`catFree`), and a tap shows `catHint` as a toast.
- **Track.** One SVG, full width. 41 ticks; bells drawn above the line at their spaces; bonus patches as small squares on the line (gone once taken); a rooster at 40. My token is a hat above the line, the opponent's a hat below, in the two player colours. Tokens slide with a 400 ms transition. The line of text under it: `trackNextBell` + ` · ` + `trackNextLatka`, counted from **my** token (`trackNoBells`, `trackNoLatky` when none is left). While a move is previewed (3.4) a ghost hat shows where my token would land and the crossed bells and bonus patches pulse.
- **Quilt.** `data-testid="quilt"`. Empty cells are dark cloth with a faint cross-stitch; sewn patches are drawn as in 9.4. The 6x6 cat square is not drawn; the cat icon and the hint explain it.
- **Circle strip.** `data-testid="market"`. Horizontal scroller. First the moth, then every patch of `view.circle` in order. The first three (`view.offers`) are cards 100x96: the name (display font, 18 px), the shape (12 px cells, its fabric), and a chip row: spool + cost, hourglass + time, one spider icon per spider. The rest are 72x96 and 60% opacity, same content at 8 px cells. A card that cannot be taken shows a tag over the shape: `tagNoThread` (with the missing amount) or `tagNoFit`; such a card can still be tapped and answers with a shake and the toast `toastNoThread` / `toastNoFit`. Test ids: `card-<pieceId>`.
- **Action bar.** My turn: `btnPass` with the gain (`data-testid="btn-pass"`), and a 56x56 «?» button for the how-to. Pass is two taps: the first turns the button into `btnPassConfirm` for 3 s and shows the pass preview on the track; the second sends `{ t: 'pass' }`. Opponent's turn: the bar shows `turnTheirs` and `waitTheirTurn`; the cards stay scrollable and inspectable but do not start a placement.

### 3.4 Game, placing a patch
Tapping a takeable card enters placing mode (section 4). The circle strip is replaced by the preview panel and the action bar by the placing buttons:
```
|  +--+--+--+--+--+--+--+--+         |
|  |  |  |▓▓|▓▓|  |  |  |  |         |
|  |  |  |▓▓|░░|░░|╔═╗|  |  |        |   the picked patch floats on the quilt
|  |  |  |  |  |╔═╝ ║|  |  |         |   with a moving moon-thread outline
|  |  |  |  |  |╚═══╝|  |  |         |
|------------------------------------|
| [Зірка ]  Нитки: 12 → 9            |   preview panel 104 (data-testid="preview")
| [ ▞▞   ]  Ніч: 14 → 17 · Дзвін: +5 |   up to four lines from previewMove()
| [3 ⧖3 🕷]  Після цього ходить Андрій |
|------------------------------------|
| [ ↻ ] [ ⇋ ] [ ✕ ] [ Пришити · 3  ] |   action bar: rotate, flip, cancel 56x56 each,
+------------------------------------+   confirm fills the rest (about 150 px)
```
Buttons: `btn-rotate`, `btn-flip`, `btn-cancel`, `btn-sew`. Each icon button has its label in 11 px under the icon (`btnRotate`, `btnFlip`, `btnCancel`).

Bonus patch (`view.pending > 0` and my turn): the same layout without rotate, flip and cancel; the hint `placeHintLatka`; the confirm button says `btnSewLatka`. See 4.7.

### 3.5 Sheets
- **How to play** (`howto-sheet`): `UK.how` as eight short cards and `UK.howTip`, one scroller, «Закрити».
- **Their quilt** (`their-quilt-sheet`): see the header above.
- **Leave** confirm: `leaveConfirm` (online) or `leaveConfirmLocal`.
Sheets slide up over the game (200 ms) and close on the button, on the backdrop and on the Android back gesture.

### 3.6 Result (`result-screen`), phase `done`
The staged reveal of section 10, then:
```
+----------------------------------+
|          Перемагає Оля!          |
|  +--------+        +--------+    |   both quilts, cell 18 px (144 px each)
|  | quilt  |        | quilt  |    |
|  +--------+        +--------+    |
|   Оля 🐈            Андрій        |
|   Гордість шабашу   Ковдра з…    |   quilt title by score band
|   Мотки      21      18          |
|   Дірки 4×−2 −8      6×−2 −12    |
|   Кіт        +6      —           |
|   Разом      19       6          |
|  14 клаптів · 6 павучків · …     |
|  [     Ще одну ковдру       ]    |
|  [        На головну        ]    |
+----------------------------------+
```
`btn-again`, `btn-title`. After my «Ще одну ковдру» the button shows `btnAgainWait`; the other phone shows `againPartner`. In bot and hot-seat modes one tap restarts.

### 3.7 Connection states
As in detective: `connecting` on the Title; a thin banner `reconnecting` over the game while the socket is down (the screen stays, input is disabled); `offline` after 15 s with no hub; `partnerAway` / `partnerBack` toasts when the other seat drops and returns. A placement in progress survives a reconnect: it is local UI state and is only dropped if the picked patch is no longer in `view.offers` or it is no longer my turn.

## 4. Placing a patch on a touch screen (exact)

All of this is local UI state in the store (`placing`), built on the helpers of `src/engine/geometry.ts`. Nothing reaches the session before «Пришити».

```ts
type Placing =
  | { kind: 'piece'; piece: PieceId; spot: Spot; legal: boolean }      // Spot = { o: Orient; x; y }
  | { kind: 'latka'; x: number | null; y: number | null };
```

### 4.1 Pick
- Tap a card of `view.offers` on my turn with `affordable && fits`: `placing = { piece, spot: firstSpot(myRows, piece, 8), legal: true }`. `firstSpot` puts the patch, in its base orientation, on the legal position nearest to the middle of the quilt (or in the first orientation that fits at all). So a patch that can be sewn always appears in a legal place: a player in a hurry can press «Пришити» straight away.
- Tapping another takeable card while placing switches to that patch (new `firstSpot`). Tapping the same card again does nothing.
- A card that is not takeable: shake (300 ms) and the toast; placing mode is not entered.

### 4.2 Move: drag anywhere, or tap a cell
The quilt element has `touch-action: none` and `data-play-area` and handles pointer events itself (use `setPointerCapture`).
- **Drag (relative).** `pointerdown` anywhere on the quilt remembers the pointer position and the current `spot`. On `pointermove` the patch moves by whole cells: `x = clamp(x0 + round(dx / cell))`, same for `y`; it can never leave the quilt (`clampSpot`). The drag does not have to start on the patch, so the finger does not have to cover it: start beside the patch and it stays visible. Starting on the patch feels like dragging it directly.
- **Tap.** A pointer that moved less than 10 px and was down for less than 350 ms is a tap: the patch jumps so that the middle of its bounding box lands on the tapped cell: `x = clamp(tapX - floor((w - 1) / 2))`, `y = clamp(tapY - floor((h - 1) / 2))`.
- **Snap.** The patch is always drawn on whole cells. Its position changes with a 90 ms ease, so it clicks from cell to cell instead of gliding.
- **Magnet.** When a drag ends or after a tap, if the position is illegal: `magnet(rows, o, x, y, 8)` looks for the nearest legal position at most one cell away (diagonals included). If there is one, the patch slides there (120 ms) and the phone ticks (`navigator.vibrate(8)`, guarded). If there is none, the patch stays where it is and is shown as illegal. During a drag there is no magnet: the player sees the real overlap.

### 4.3 Rotate and flip
- `btn-rotate`: the next orientation is `orient(cells, (rot + 1) % 4, flip)`. `btn-flip`: `orient(cells, rot, !flip)`. Then `spot = reorient(rows, spot, next, 8)`: the middle of the bounding box stays, the patch is clamped into the quilt and pulled by the magnet.
- The patch turns with a 150 ms rotate/scale animation around its middle (visual only; the state changes at once).
- For a symmetric patch a turn may produce the same cells; that is fine, nothing special happens.
- No gestures for rotation (no double tap, no two fingers): they misfire on a small grid. Big buttons only.

### 4.4 Legal and illegal, at a glance
`legal = fitsAt(rows, spot.o, spot.x, spot.y, 8)` is recomputed after every change.
- **Legal:** the patch is drawn in its full fabric, lifted (drop shadow), with a dashed moon-gold outline whose dashes crawl (`stroke-dashoffset` animation, 1.2 s loop). `btn-sew` is gold and reads `btnSewCost`.
- **Illegal:** the fabric drops to 55% opacity, the outline turns to `--bad` and stops crawling, and every patch cell that lies on a covered cell gets a diagonal hatch in `--bad`. `btn-sew` is disabled and reads `btnSewBad`. Colour is never the only signal: the hatch and the button text say the same.
- The first time a player enters placing mode in a session, `placeHint` is shown as a toast for 4 s.

### 4.5 Preview before you pay
The preview panel shows, from `previewMove(RULES, view, pieceDef)`:
- `previewPay` (thread from → to; `to` already includes the bell income);
- `previewMove` (track from → to) and, if `bells > 0`, `previewBell` with the income; if `latky > 0`, `previewLatka`;
- `previewTurnStays` or `previewTurnPasses` (`next`).
The track shows the ghost hat at `to`. The same preview (panel hidden, track ghost only) is shown while the pass button waits for its second tap.

### 4.6 Confirm, cancel
- `btn-sew` (legal only): send `{ t: 'buy', piece, rot: spot.o.rot, flip: spot.o.flip, x: spot.x, y: spot.y }`, leave placing mode at once and show the patch as sewn optimistically; the next `state` frame confirms it. On `rejected` the optimistic patch is removed and the error toast is shown.
- `btn-cancel`: leave placing mode; the patch is back in the circle. This is the undo: any number of picks, moves, turns and cancels before the one confirm. There is no undo after the confirm.
- Android back gesture while placing: same as cancel.

### 4.7 Bonus patch
When `view.pending > 0` and it is my turn, the UI enters `placing.kind = 'latka'` by itself (after the toast `toastLatkaYours`). All empty cells of my quilt glow softly. A tap on an empty cell puts the 1x1 ghost there (a tap on a covered cell shakes the quilt); dragging moves it cell by cell like a patch. `btn-sew` (`btnSewLatka`) is enabled once a cell is chosen and sends `{ t: 'patch', x, y }`. There is no cancel: the patch must be sewn. With `pending === 2` (one move crossed two) the mode repeats.

### 4.8 Sizes
At a 33 px cell every quilt cell is smaller than a finger, which is why the patch is moved by relative drag and tap, never by precise aiming at a handle. The four placing buttons are 56 px high; rotate, flip and cancel are 56 px wide with 8 px gaps; the confirm button takes the remaining width.

## 5. State model and engine

Types: `src/shared/types.ts` (given). The engine is pure; `applyIntent` never mutates its input.

```ts
// src/engine/engine.ts (given)
export const CONTENT: Content;                                       // { rules: RULES, pieces: PIECES }
export function newGame(c: Content, seed: number, opts?: { first?: Seat; game?: number; now?: number }): GameState;
export function applyIntent(c: Content, s: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome;
export function offersOf(c: Content, s: GameState): Offer[];
export function passGain(c: Content, s: GameState): number;
export function scoreOf(c: Content, s: GameState, seat: Seat): SeatScore;
export function resultOf(c: Content, s: GameState): Result;
// src/engine/view.ts (given)
export function viewFor(c: Content, s: GameState, seat: Seat): GameView;
// src/engine/preview.ts (given)
export function previewMove(rules: Rules, view: GameView, what: PieceDef | 'pass'): MovePreview;
```

| Intent | Phase | Checks, in order | Effect |
|---|---|---|---|
| `buy` | play | `turn === seat` else `not_your_turn`; `pending === 0` else `patch_first`; the piece is one of `circle[0..2]` else `not_for_sale`; `thread >= cost` else `no_thread`; `rot` 0..3, `flip` boolean, the placement fits else `no_fit` | 2.3 A, 2.4, 2.5 |
| `pass` | play | `not_your_turn`; `patch_first` | 2.3 B, 2.4 |
| `patch` | play | `not_your_turn`; `pending > 0` else `no_patch`; the cell is inside and empty else `no_fit` | sews a 1x1, `pending--`, 2.5 |
| `again` | done | | sets my vote; both on → `newGame` with a derived seed, `game + 1`, the loser first |

Any intent in the wrong phase: `bad_phase`. Every accepted intent increments `seq` and (in play) sets `last` (`LastAction`), which the UI uses for toasts and animation.

`GameState.circle` always starts right after the moth, so the patches for sale are `circle[0..2]` and buying `circle[i]` makes the new circle `circle[i+1..] + circle[0..i-1]`.

`viewFor` hides nothing (the game has no secrets) but keeps the per-seat shape: `you`, `yourTurn`, `offers` and `passGain` for the player to move, live `holes` and `score` per player, `result` in `done`.

## 6. Wire protocol

`src/shared/wire.ts` (given). JSON text frames over WebSocket at `/ws`. Identical to detective except: `app: 'quilt-hub'`, no `wrong` frame.

```ts
export type C2S = { t: 'hello'; v: 1 } | { t: 'create'; name: string } | { t: 'join'; code: string; name: string }
  | { t: 'rejoin'; code: string; token: string } | { t: 'intent'; intent: Intent } | { t: 'leave' } | { t: 'pong' };
export type S2C = { t: 'welcome'; app: 'quilt-hub'; v: 1 } | { t: 'rooms'; open: { code: string; name: string }[] }
  | { t: 'seated'; code: string; seat: Seat; token: string } | { t: 'state'; room: RoomView }
  | { t: 'rejected'; error: IntentError | RoomError } | { t: 'ping' };
```

Room rules: exactly detective's (`server/rooms.ts`), with these points:
- `create`: new room, the creator takes seat 0. The first free room gets the home code `1111` (`--code` to change, `--code off` to disable); others get a random 4-letter code.
- `join`: takes the empty seat; if both are taken, takes over a seat whose socket is disconnected (lowest index, new token); both connected → `room_full`.
- The game is created the first time both seats are filled: `newGame(CONTENT, seed, { now })` with `seed = randomBytes(4).readUInt32LE(0)` (injectable `random` for tests). It is never recreated by a later join. A rematch happens inside `applyIntent`.
- `intent`: strict `parseIntent` (exact keys per intent type; `rot` in 0..3, `flip` boolean, `x`, `y` integers 0..7, `piece` a string of at most 24 chars; anything else → `bad_frame`), then `applyIntent(CONTENT, game, seat, intent, now)`. On success both seats get a `state` frame with their own `viewFor`.
- `leave`: frees the seat. A room with both seats free is deleted. Ping/pong, rate limit, idle expiry (24 h), max 20 rooms: as detective.

## 7. Bots (`src/ai/bot.ts`, given)

`chooseIntent(c, state, seat, level, params?)` returns one legal intent for the seat to move (a `patch` intent when a bonus patch is waiting). Deterministic.
- **Placement (both):** try every orientation and position, keep the one with the most edges touching the quilt border or other patches. The strong bot re-ranks the best six by a penalty for sealed pockets of 1-4 cells and by progress towards the cat's square.
- **greedy («Тітка Мотря»):** takes the action with the best immediate value: `2 x cells + spiders x bells still ahead - cost - time`; a pass is worth 0. One ply, no look at the opponent.
- **strong («Кума Солоха»):** a 4-action look-ahead (minimax with alpha-beta over buy/buy/buy/pass, turn order as in the rules); every leaf is scored by playing the game to the end with the greedy rule for both sides and taking the real score difference (ties resolved by `tieTo`).
- Strength (BALANCE.md): strong beats greedy 78.5% of the time at the shipped depth; greedy beats random 91%.
- Cost: about 12 ms per move on average on a laptop at depth 4 (476 ms for a whole bot-vs-bot game), so well under half a second on a phone. Run it on the main thread inside the bot's "thinking" timeout; no worker.

The bot lives only in the browser (`LocalSession`, mode `bot`). The hub has no bot.

## 8. Client

React 18 + zustand, structure as detective:

```
src/main.tsx, src/App.tsx
src/shared/      types.ts, wire.ts, session.ts, constants.ts          (given)
src/content/     pieces.ts, uk.ts                                      (given)
src/engine/      geometry.ts, engine.ts, view.ts, preview.ts (+ tests) (given; WS1 adds tests)
src/ai/          bot.ts (+ test)                                       (given; WS2 adds the test)
src/session/     socket.ts, onlineSession.ts, fakeSocket.ts (+ tests)  WS1
                 localSession.ts (+ test)                              WS2
src/state/       store.ts (snapshot + ui state incl. `placing`), profile.ts
src/game/        sessionHost.ts, debugApi.ts, lastAction.ts (toasts from view.last), reveal.ts (script, pure)
src/platform/    wakeLock.ts, viewport.ts, haptics.ts
src/ui/screens/  TitleScreen, LobbyScreen, GameScreen, ResultScreen
src/ui/components/ Header, Track, Quilt, Patch, FabricDefs, Market, PieceCard, PreviewPanel, ActionBar,
                 TheirQuiltSheet, HowToSheet, Confirm, Toasts, ConnectionBanner, Icons, Reveal
src/styles/      tokens.css, base.css, game.css, reveal.css
server/          hub.ts, rooms.ts, parse.ts, store.ts, static.ts, lanInfo.ts, testkit.ts (+ tests)
e2e/             helpers.ts, *.spec.ts
```

### 8.1 Session (`src/shared/session.ts`, given)
`Snapshot` carries `mode: 'online' | 'bot' | 'hotseat'`, `botLevel`, `seat`, `names`, `connected`, `rooms`, `view`, `lastError`. The UI talks only to `Session`.

- **`onlineSession.ts` (WS1):** detective's, adapted: no `lastWrong`; `mode: 'online'`; saved `{ code, token }` in `quilt.session`; `debugCut`.
- **`localSession.ts` (WS2):** `createLocalSession({ mode: 'bot' | 'hotseat', level?, seed?, storage?, now?, botDelay? })`.
  - Runs the engine in the browser. `create(name)` starts `newGame(CONTENT, seed ?? random)` or resumes the saved one. Saved after every accepted intent in `localStorage` key `quilt.local`: `{ v: 1, mode, level, name, state }`; a saved game with another `v` or an unknown piece id is dropped.
  - `mode: 'bot'`: the human is seat 0, the bot seat 1; `names = [name, UK.botNameGreedy | UK.botNameStrong]`. After every change, if `phase === 'play'` and `turn === 1`, a timer (900-1500 ms, a fixed 0 in tests through `botDelay`) calls `chooseIntent(CONTENT, state, 1, level)` and applies it; this repeats while the bot keeps the turn, bonus patches included. In `done` the bot votes `again` as soon as the human does.
  - `mode: 'hotseat'`: `names = UK.hotseatNames`; after every accepted intent `seat = state.turn` (the view always belongs to the player to move), and `setSeat` lets the tester look from the other side. A strip above the action bar shows `hotseatBanner`. In `done` one `again` restarts.
  - `leave()` keeps the save; starting a new local game from the Title overwrites it.

### 8.2 Debug API (`?debug`, `window.__quilt`)
```ts
interface QuiltDebug {
  state(): Snapshot;
  view(): GameView | null;
  send(intent: Intent): Promise<void>;            // resolves on the next snapshot of this client (state or rejection), 3 s timeout
  auto(level?: BotLevel): Promise<Intent | null>; // if it is my turn: plays one bot move for my seat (default 'greedy') and returns it
  autoPlay(level?: BotLevel): Promise<number>;    // repeats auto() while it is my turn or the game is local, until 'done'; returns the number of moves
  place: { pick(piece: string): void; move(x: number, y: number): void; rotate(): void; flip(): void; state(): unknown };
  local: { start(mode: 'bot' | 'hotseat', level?: BotLevel, seed?: number): Promise<void>; seat(seat: 0 | 1): void };
  reveal: { skip(): void };
  net: { cut(ms: number): void };
}
```
`auto` uses `chooseIntent` on a state rebuilt from the view (the view contains everything: `GameView` → `GameState` is a field copy; put the helper `stateFromView` in `src/game/debugApi.ts`).

### 8.3 Toasts and animation from `view.last`
`src/game/lastAction.ts` (pure, tested): given the previous and the next view and the names, returns the toasts to show. Rules, when `next.last.seq !== prev.last?.seq`:
- the other seat acted: `logBuy` / `logPass` / `logPatch`;
- `last.bells > 0`: `toastBell` (mine) or `toastBellTheirs`;
- `last.latky > 0`: `toastLatkaYours` / `toastLatkaTheirs`;
- `last.cat`: `toastCatYours` / `toastCatTheirs`;
- the actor's token reached 40 and the game goes on: `toastArrived`;
- it became my turn (it was not before): `toastYourTurn` and `navigator.vibrate(30)`.
At most three toasts are visible; older ones drop out. The opponent's bought patch fades in on their mini quilt (300 ms) and the bought card collapses out of the strip (250 ms) while the rest slide left.

### 8.4 Look
Dark, textile, moonlit. SVG and CSS only, no image files, no CDN. Fonts through `@fontsource`: **Amatic SC 700** for display (title, patch names, big numbers; it has Cyrillic) and **Alegreya 400/700** for text. Import only the `cyrillic` and `latin` subsets.

```css
:root {
  --bg-0: #0f0b16; --bg-1: #191225; --bg-2: #261b36;      /* night, panels, raised */
  --cloth: #1f1a2b; --cloth-line: #342b47;                /* empty quilt cell and its stitch */
  --text: #efe6d4; --text-soft: #b7a9c9;                  /* 13.9:1 and 7.6:1 on --bg-1 */
  --moon: #f3d27a;                                        /* thread, confirm, my token */
  --witch: #b18cf0;                                       /* the opponent's token and accents */
  --ok: #7fd1a3; --bad: #ff6b57;                          /* legal hint, illegal */
  --fab-0: #6b4a8c; --fab-1: #a8433f; --fab-2: #3f7a5a;   /* plum, rust, moss */
  --fab-3: #c08a2e; --fab-4: #37688f; --fab-5: #7d7387;   /* ochre, dusk blue, ash */
  --stitch: #efe6d4;
  --font-display: 'Amatic SC', cursive; --font-body: 'Alegreya', serif;
  --safe-t: env(safe-area-inset-top, 0px); --safe-b: env(safe-area-inset-bottom, 0px);
  --ease: cubic-bezier(.2, .8, .2, 1);
}
```
- **Background:** `--bg-0` to `--bg-1` vertical gradient, a faint moon glow (radial gradient) top right, a few static star dots. Panels: `--bg-2`, 12 px radius, 1 px `--cloth-line` border.
- **Patches (procedural):** `Patch.tsx` draws one patch from its cells:
  1. the outline of the cell union as one rounded path (corner radius `cell * 0.18`), filled with `--fab-<hue>` and, on top, the fabric pattern as an SVG `<pattern>` from `FabricDefs.tsx` in a lighter and a darker tint of the same hue: `stripes` (diagonal, 6 px), `dots` (5 px grid), `checks` (gingham, 8 px), `stars` (tiny 4-point stars, sparse), `moons` (small crescents), `webs` (quarter-circle web lines), `herring` (herringbone), `plain` (a faint weave only);
  2. an inner dashed stitch line: the same path inset by 3 px, `stroke: var(--stitch)`, `stroke-dasharray: 4 3`, 70% opacity;
  3. one spider per `spiders`, drawn as a small black spider on a silver thread, on the first cells of the patch (cell order of the base shape); a patch without spiders gets one deterministic decoration from its id hash: a button (two-hole circle), a stitched eye, or nothing;
  4. a 1 px darker edge so neighbours of the same colour stay apart.
  The bonus patch is a `--moon` coloured square with a stitched cross.
  Pattern scale follows the cell size, so the same component draws quilt, cards, mini quilt and result.
- **Empty quilt cells:** `--cloth` with a 1 px `--cloth-line` grid and a tiny cross-stitch mark in the middle. At the end the moth "eats" them (section 10).
- **Icons** (inline SVG, `Icons.tsx`): spool, hourglass, spider, bell, bonus patch, hat (token), moth, cat, rooster, rotate, flip, cross, check, question. No emoji in the UI (the wireframes above use them only as placeholders).
- **Motion:** token slide 400 ms, snap 90 ms, sheet 200 ms, crawling outline; everything off under `prefers-reduced-motion` except state changes.
- **Contrast:** text at least 4.5:1; chips on fabric cards sit on a `--bg-0` 80% pill so numbers stay readable on every fabric.
- **Viewport:** copy `platform/viewport.ts` and `wakeLock.ts` from detective (no zoom, no pull-to-refresh on `[data-play-area]`, screen stays on during a game).

## 9. Hub, persistence, reconnect

Copy from detective and adapt: `server/hub.ts`, `rooms.ts`, `parse.ts`, `store.ts`, `static.ts`, `lanInfo.ts`, `qrcode-terminal.d.ts`, `testkit.ts` and their tests.

- Default port **5211** (`HUB_PORT`); `PORT` env and `--port`; the same CLI flags as detective: `--port --host --dist --data --no-static --no-qr --no-save --code`.
- Banner: `BANNER_TITLE`, urls, QR, `BANNER_HELP`, `BANNER_CODE`. `/healthz` → `ok`. Static files from `dist/`.
- Persistence: `.rooms/<CODE>.json`, atomic write, debounced 200 ms, flushed on close: `{ v: 1, code, seats: [{ name, token } | null, ...], game: GameState | null, savedAt }`. Saved after every accepted change. On start every valid, fresh file is restored. `plausibleGame`: `v === 1`, phase is `play` or `done`, two players with 8 integer `rows` each, every id in `circle` and in `placed` is a known piece (or `'latka'`), and `viewFor` does not throw for either seat. Anything else is skipped, never fatal.
- Reconnect: `{ code, token }` in `localStorage` `quilt.session`; backoff and `rejoin` as detective. A hub restart is the same path.

## 10. End of the game: the staged reveal

`src/game/reveal.ts` exports a pure `revealScript(result, holes)` that returns timed steps; `Reveal.tsx` plays them; a tap anywhere or `btn-skip` (`revealSkip`) jumps to the final table (3.6). It plays once per game and device (`sessionStorage` key `quilt.revealed.<code or 'local'>.<game>`); after a reload the final table shows directly.

| # | At | What |
|---|---|---|
| 1 | 0.0 s | The screen dims. A rooster silhouette rises with the first sun rays, `revealRooster`, `revealRoosterSub`. One long vibration (60 ms). |
| 2 | 1.6 s | Both quilts side by side (18 px cells), names above. `revealThread`: both thread counters roll up from 0 (0.8 s). |
| 3 | 2.8 s | `revealMoth`: the moth flutters in. It eats the holes one at a time, alternating between the quilts: each empty cell gets a ragged bite mark and the owner's running total drops by 2 with a tick. Interval `min(180 ms, 3500 ms / total holes)`. Under each quilt `revealMothLine`. A quilt without holes gets `revealMothNone`. |
| 4 | after 3 | `revealCat`: the cat walks in from the side (0.9 s) and curls up on the quilt of `state.cat`: +6 pops; or sits down between the quilts with `revealCatNobody`. |
| 5 | +1.2 s | `revealTotal`: both totals pop (scale 1.3 → 1). The winner's quilt gets a moon-gold stitched frame; `revealWinnerYou` / `revealWinner` (or `revealTie` when `decidedBy === 'tie'`), each quilt's title from `UK.quiltTitles[result.titles[seat]]`. A double vibration for the winner's phone. |
| 6 | +0.8 s | The table of 3.6 with `resultStats`, `resultMinutes`, `btn-again`, `btn-title`. |

The whole reveal is at most about 10 s. Under `prefers-reduced-motion` only step 6 is shown.

## 11. Project setup

- `package.json` (given): scripts `dev`, `build`, `preview`, `typecheck`, `test`, `test:e2e`, `sim`, `hub`, `lan`. Every script is a plain command chain with `&&` only, so it works from PowerShell. No env-var prefixes, no shell globs, no `rm`.
- Ports: hub **5211**, vite dev **5213** (proxy `/ws` → `ws://localhost:5211`), preview **4213**, e2e **4215** (`E2E_PORT`).
- `playwright.config.ts` (WS3): copy detective's plan / express's file; `E2E_PORT` default 4215; data dir `.rooms-e2e`; projects `desktop` (1280x800, not `@small`), `small` (360x640, mobile, touch, `@small` only), `portrait` (Pixel 7, `@portrait` only); `webServer.command`: `node -e "require('fs').rmSync('.rooms-e2e',{recursive:true,force:true})" && npx vite build && npx tsx server/hub.ts --port ${PORT} --host 127.0.0.1 --no-qr --data .rooms-e2e`.
- `package-lock.json` is committed; the owner runs `npm ci`. Do not add dependencies without a line in `DEVIATIONS.md`.
- `index.html`: as detective (viewport meta, theme colour `#0f0b16`, favicon, manifest); `public/favicon.svg`, `icon.svg` (a moth on a patch), `manifest.webmanifest`.
- Launcher: add `{ id: 'quilt', dir: 'quilt', name: 'Шито-крито', port: 5211, kind: 'hub' }` to `GAMES` in `hub/launch.mjs` (WS3). The launcher starts hubs with `--port <port> --no-qr`, which the copied hub already supports.
- Windows run: `cd $HOME\YearPercentageBot`, `git pull`, `cd quilt`, `npm ci`, `npm run lan`; phones open `http://<laptop-ip>:5211/`.

## 12. Test plan

### 12.1 Unit (vitest, `src/**/*.test.ts`)
- `engine.test.ts` (given, WS1 extends): turn order (behind moves; same space → the later arrival; a token on 40 never moves); pass to 40 when the opponent is there; bells pay `2 + spiders` including the patch just bought, several bells in one move; bonus patches: taken by reaching and by passing over, `pending` blocks buy/pass (`patch_first`), two in one move, none for a full quilt; the cat: first 6x6 only, also by a bonus patch, never moves; every error code of section 5 in the stated order; end only when both are on 40 and `pending === 0`; score and `tieTo`; rematch (new circle, loser first, `game + 1`); the input is never mutated.
- `geometry.test.ts` (WS1): 1-8 orientations per patch and exact counts for a few (`skrynia` 1, `mitla` 2, `kazhan` 4, `zhaba` 8); `orient` matches `orientations`; `fitsAt` bounds and overlap; `hasSquare`; `firstSpot` returns a legal spot or null; `magnet` reach; `reorient` keeps the patch inside.
- `view.test.ts`, `preview.test.ts` (WS1): `viewFor` for both seats along a scripted game; `previewMove` equals what `applyIntent` then does (thread, position, bells, bonus patches, next player) for every legal action along 20 bot games.
- `bot.test.ts` (WS2): both levels return only legal intents along 50 seeded games; deterministic; strong beats greedy in at least 60 of 100 seeded games at depth 2 (the sim's number is 72%).
- `localSession.test.ts` (WS2): bot mode plays to `done` with `botDelay: 0`; the bot handles its own bonus patches and several turns in a row; hot seat follows the turn; save and resume; a damaged save is dropped.
- `lastAction.test.ts`, `reveal.test.ts` (WS2): the toast rules of 8.3; the reveal script: step order, the hole interval cap, the cat branch, the tie line.
- `uk.test.ts` (WS2): `plural` for 0, 1, 2, 5, 11, 12, 21, 22, 25, 101; every `IntentError` and `RoomError` has a text; every `PieceDef` has a name and an accusative.

### 12.2 Hub (vitest, `server/*.test.ts`, fake sockets)
Adapted from detective: create/join/rejoin/leave, home code 1111, `room_full`, takeover of a disconnected seat, each seat gets its own `you`, strict `parseFrame`/`parseIntent` (bad `rot`, float `x`, extra keys → `bad_frame`), rate limit; `store`/`restore`: save, atomic write, a game restored mid-way has identical views, corrupt and implausible files are skipped; `static`, `lanInfo`. One test plays a whole game over a real hub (`startHub({ port: 0 })`) with two sockets driven by `chooseIntent`, kills the hub half-way, restarts it on the same data dir and finishes the game.

### 12.3 End-to-end (Playwright, WS3)
`e2e/helpers.ts`: `openPhone(browser, name)`, `dbg(page, fn)`, `seatTwo()`.
- `happy.spec.ts`: two contexts; create + join through the room list; both see the same circle and track; the first three turns by real taps (tap a card, tap a cell, rotate, sew; one pass with its two taps); the rest with `__quilt.auto()` on whichever page has the turn; both pages reach the result, show the same totals and the same winner; `again` on both starts game 1.
- `place.spec.ts` `@small`: at 360x640 with touch: pick → the ghost is legal; drag by two cells moves it two cells; tap moves it; rotate and flip change the orientation and keep it inside; an illegal position disables `btn-sew` and shows `btnSewBad`; the magnet pulls a one-cell overlap to a legal cell; cancel returns the card; after sew the patch is on the quilt and the thread dropped by the cost.
- `latka.spec.ts`: drive a local game with `__quilt` to a bonus patch; the mode opens by itself; a tap on an empty cell and `btn-sew` sews it.
- `bot.spec.ts`: `/?debug`, start a bot game from the Title by tap, `autoPlay()` to the result, the reveal can be skipped.
- `reconnect.spec.ts`: mid-game `net.cut(3000)` → banner → same state; page reload → same seat and state; a placement in progress survives the cut.
- `layout.spec.ts` `@small` and `@portrait`: Title, Lobby, Game (idle, placing, bonus patch, their-quilt sheet, how-to), Result: `scrollWidth <= innerWidth`; at 360x560 the game screen has no vertical scroll and `btn-pass` is fully visible; every visible `button`, `[role=button]`, `input` is at least 44x44.
Do not run `playwright install`. If the browsers are missing, say so and rely on unit and hub tests plus a manual two-window run.

## 13. Workstreams

Three streams. **WS1 and WS2 start at the same time from this branch** and touch disjoint files; **WS3 starts when both are merged.** Nobody edits the given content files (`pieces.ts`, `uk.ts`, `types.ts`); see the note at the top.

### WS1. Hub and online session
Owns: `server/**`, `src/session/socket.ts`, `src/session/onlineSession.ts`, `src/session/fakeSocket.ts` and their tests, the additions to `src/engine/engine.test.ts`, `src/engine/geometry.test.ts`, `src/engine/view.test.ts`, `src/engine/preview.test.ts`.
Done when:
- `npm ci`, `npm run typecheck`, `npm test` pass; the tests of 12.2 and the engine part of 12.1 exist and pass;
- `npm run hub` starts on 5211 and prints the banner with the code 1111;
- the two-socket whole-game test with a hub restart passes;
- any engine bug found is fixed with a test and listed in `docs/DEVIATIONS.md`.

### WS2. UI, local session, bot seat
Owns: `index.html`, `public/**`, `src/main.tsx`, `src/App.tsx`, `src/state/**`, `src/game/**`, `src/platform/**`, `src/ui/**`, `src/styles/**`, `src/session/localSession.ts` and its test, `src/ai/bot.test.ts`, `src/content/uk.test.ts`.
Develops against `LocalSession`; loads `onlineSession` through a dynamic import in `sessionHost.ts` (as detective) so the build does not wait for WS1; until WS1 is merged the online buttons may fail gracefully.
Done when:
- every screen of section 3 exists with the test ids named there (`title-screen`, `lobby-screen`, `game-screen`, `result-screen`, `quilt`, `market`, `card-<id>`, `preview`, `btn-pass`, `btn-rotate`, `btn-flip`, `btn-cancel`, `btn-sew`, `btn-skip`, `btn-again`, `btn-title`, `howto-sheet`, `their-quilt-sheet`, `track`, `toast`, plus `btn-create`, `btn-join`, `btn-bot-greedy`, `btn-bot-strong`, `btn-hotseat`, `room-<code>`);
- placing works exactly as section 4, checked by hand at 360x640 with touch emulation: pick, drag, tap, rotate, flip, magnet, illegal look, cancel, sew, bonus patch;
- a bot game (both levels) and a hot-seat game are playable from the Title to the result and a rematch, with no horizontal scroll and no vertical scroll on the game screen at 360x560;
- the reveal plays and can be skipped; `window.__quilt` works; every string comes from `uk.ts` or `pieces.ts`;
- `npm run typecheck`, `npm test`, `npm run build` pass; the tests of 12.1 owned by WS2 exist and pass.

### WS3. Integration, e2e, launcher, README
Owns: `e2e/**`, `playwright.config.ts`, `README.md`, `docs/DEVIATIONS.md`, `docs/screens/**`, the one-line change in `hub/launch.mjs`. May fix bugs in any file of `quilt/`.
Done when:
- `npm run typecheck`, `npm test`, `npm run build` pass; `npm run test:e2e` passes, or is reported as not runnable for lack of browsers together with a written manual two-window check;
- `npm run lan` serves the game on 5211 and two browser windows finish a game, including one hub restart and one page reload in the middle;
- `node hub/launch.mjs --only quilt` (from the repo root) starts it and the picker lists «Шито-крито»;
- `README.md`: Ukrainian part first (how to start on Windows, how to join, the rules in ten lines, the two bots), a short English dev section (scripts, ports, `?debug`, `npm run sim`);
- screenshots of every screen at 360x640 are in `docs/screens/`.

## 14. Decisions that are closed

- Two players only. No spectators, no accounts, no sound, no chat, no timer. Nothing leaves the LAN.
- No ready step: the game starts when the second player sits down. Who moves first: a coin from the seed; in a rematch the loser.
- One intent per turn. The opponent does not see a placement in progress, only the result.
- No undo after «Пришити» and after the second tap on «Прясти».
- A patch is picked by a tap on its card, not by dragging it out of the strip.
- Rotation and mirror by buttons only.
- The bot runs in the browser only; there is no bot seat on the hub.
- Ties go to the second mover; there are no draws.
- The player is addressed neutrally in the copy («суперник», «той, хто»); the fiction calls both players witches.
