# «Відьмині мочарі» — build plan

A tile-drafting territory game for two phones and one laptop hub. Two neighbours on one swamp: each builds a land of two-cell tiles around a hut and lures will-o'-the-wisps. About 15-20 minutes.

Already in the repo (written with this plan, treat as given):

| File | What |
|---|---|
| `src/shared/types.ts` | the contract: tiles, `GameState`, `Intent`, `GameView`, `Result` |
| `src/shared/wire.ts`, `session.ts`, `constants.ts`, `rng.ts` | wire frames, the `Session` interface, ports, storage keys, `RULES`, the seeded generator |
| `src/content/tiles.json`, `tiles.ts` | the balanced tile set (40 tiles) and its typed loader |
| `src/content/uk.ts` | every UI string, the how-to-play text, `fmt`, `errorText`, hub banner lines |
| `src/engine/land.ts` | land geometry, placement legality, regions, scoring. Tested by the sim; WS1 adds unit tests |
| `src/ai/bots.ts` | both bots (`chooseMove`) and their tuned weights |
| `scripts/balance.ts`, `scripts/make-tiles.mjs` | the balance sim and the tile-set generator |
| `docs/BALANCE.md` | the numbers behind the rules |

**Builders do not change the rules, the tile set, the bot weights or the UI copy.** If something in the given files looks wrong, report it instead of rewording or retuning. `land.ts` and `bots.ts` may get bug fixes with a test, nothing else.

`detective/` is the template for everything technical (hub, rooms, store, sockets, sessions, tests). Copy and adapt its files; never import from it and never modify it. `express/` is the reference for the e2e setup (`playwright.config.ts`, `e2e/helpers.ts`) and for the staged reveal (`express/src/game2/reveal*.ts`).

---

## 1. Pillars

1. **Two decisions every turn.** Which tile, and where. The tile you take also sets when you pick next round, so the best tile is never free.
2. **Open table.** Everything is public except the order of the bag. No hidden hands, no redaction puzzles: both phones show the same table, each from its own side.
3. **You can plan one round ahead.** The next row lies open under the current one. This is the twist of this game: you see what you are fighting for when you give up a good tile for an early pick.
4. **Forgiving land.** A land is 6x6 and holds 33 of 36 cells at most, so a drowned tile is a mistake, not fate.
5. **Phone-first touch.** Tap a tile, tap a glowing cell, rotate, confirm. Nothing is committed before «Покласти».
6. **A finale worth watching.** Regions light up one by one on both phones, the lead changes hands, the biggest region comes last.
7. **Eerie, not grim.** Fog, moss, lantern light, a toad for a neighbour. Humour in the copy, no gore.
8. **Server-authoritative.** The hub owns the state. A phone sends intents and renders views.

## 2. Rules (exact)

All numbers are in `RULES` (`src/shared/constants.ts`) and in `tiles.json`. Sources: `docs/BALANCE.md`.

### 2.1 Components
- 40 tiles, each of two cells. A cell has one of six terrains and 0, 1 or 2 wisps («вогники»). Each tile has a unique `value` 1..40.
- Terrains: `bog` Трясовина, `wood` Грибний ліс, `moor` Вересовище, `lake` Туманне озеро, `grave` Цвинтар, `garden` Відьмин город.
- Each player has a hut («хатка») at cell (0, 0) of their own land.

### 2.2 Setup
- Two seats. `newGame` deals at once: `ids = shuffled(all 40 tile ids, rng(seed))`; the first `rounds * rowSize = 32` are in the game, 8 stay unseen. `row` = ids 0..3 sorted by value ascending, `nextRow` = ids 4..7 sorted, `deck` = ids 8..31 in deal order.
- `first` (who has the first pick of round 1): game 1 of a room: `rng(seed ^ 0x5bd1e995)() < 0.5 ? 0 : 1`. On a rematch: the other seat.
- Phase `setup`: either player may switch the bonuses on or off (`options`, clears both ready flags; default on). When both are `ready`: phase `play`, `round = 1`, `pick = 0`, `startedAt = now`.
- Round 1 order: `[first, other, other, first]`. The seat `first` also gets the head start (2.5).

### 2.3 A pick
In phase `play` the seat `order[pick]` is on turn. It takes one free tile of the row and at once either places it or drowns it.

**Placing** (`place`). With half `a` at (x, y) and half `b` at (x + dx, y + dy) for `dir` (0 east, 1 south, 2 west, 3 north; y grows downwards), the spot is legal when all hold:
1. both cells are empty (the hut cell is never empty);
2. after placing, the land fits a 6x6 square: `maxX - minX < 6` and `maxY - minY < 6` over all filled cells, the hut included;
3. at least one half touches by a side (not the side shared with its own other half) either the hut or a cell of its own terrain. The hut matches every terrain. Wisps do not matter for matching.

This is `spotProblem(grid, tile, placement, size) === null` in `land.ts`. The hut does not have to be in the middle.

**Drowning** (`drown`). Allowed only when the tile has no legal spot in my land (`legalPlacements(...).length === 0`), otherwise `can_place`. The tile is gone, scores nothing, and still claims its slot.

A player may take any free tile, placeable or not. A placeable tile must be placed.

### 2.4 Rounds and pick order
- A round is 4 picks. Each seat appears exactly twice in `order`.
- When the 4th pick of a round is done: `order` of the next round = the owners of the row slots from left to right (lowest value first). So the cheaper your tile, the earlier you pick. One player may hold two picks in a row.
- Then `round += 1`, `row` = the old `nextRow`, `nextRow` = the next 4 ids of `deck` sorted by value (empty when the deck is empty), `pick = 0`.
- After round 8 the game is over: phase `done`, `finishedAt = now`.
- 8 rounds x 2 picks = 16 tiles per player = 32 cells + the hut = 33 of 36.

### 2.5 The head start («Світлячок»)
In round 1 the seat `first` gets the first pick and the leftover tile, the other seat gets the two middle picks. Measured, that costs the first seat about 5 points of win rate between equal players (BALANCE.md). So the seat `first` starts with `RULES.headStart = 1` point: a firefly on its hut. It is always on, with or without bonuses, and it is part of `totals`, not of the live score.

### 2.6 Scoring
- A **region** is a maximal set of cells of one terrain connected by sides. The hut belongs to no region and does not connect regions.
- A region scores `size * wisps`. No wisps, no points.
- Bonuses (when `options.bonuses`):
  - `cosy` «Затишна хатка»: all 8 cells around the hut are filled: +5;
  - `frugal` «Ощадна господиня»: the player drowned no tile: +5.
- `total = regionPoints + bonuses + headStart` (`headStart` is 1 for the seat `first`, 0 for the other).
- Winner: higher total. Tie: the larger largest region (by size, any terrain, wisps or not). Still tied: more wisps in the land. Still tied: a draw (`winner: null`). `decidedBy` records which step decided.
- The live score in the header (`view.scores`) is region points only.

### 2.7 The staged reveal (`Result.steps`)
Computed by the engine so both phones show the same sequence:
1. One `head` step for the seat `first` (the head start).
2. For each seat take its regions with `points > 0`, sorted by points ascending; ties by terrain order (`TERRAINS`), then by the smallest cell (y, then x).
3. Start with the seat that has fewer `regionPoints` (tie: seat `first`). Take one region from each seat in turn; when one list is empty, the rest of the other follows.
4. Then bonuses, same starting seat first: for each seat `cosy`, then `frugal`, only the earned ones.
5. `running` in every step = both totals after this step. The last step's `running` equals `totals`.

### 2.8 Rematch
In `done` both may vote `again`. When both are on: `newGame({ seed: newSeed, game: game + 1, first: 1 - first, options })`, phase `setup`.

### 2.9 Why this is 15-20 minutes
32 picks. A pick with placement takes 15-30 s on a phone, so 8-16 minutes of play, plus a minute of setup and half a minute of reveal.

## 3. Screens and flows

One portrait layout, 360x640 minimum, up to Pixel 7 (412x915). No horizontal scroll. Touch targets at least 44x44 px (board cells are the one exception, see 4.1). Body text 16 px minimum. Routing is by state: no session → Title; in a room without a game → Lobby; `view.phase` → Setup / Game / Result.

Seat colours: seat 0 `--seat-0` (pumpkin amber), seat 1 `--seat-1` (witch violet). A seat is never shown by colour alone: a chip always carries the first letter of the name.

### 3.1 Title (`data-testid="title-screen"`)
```
+----------------------------------+
|      (hut on a stilt, lantern)   |
|        ВІДЬМИНІ МОЧАРІ           |
|    Дві хатки на одному болоті    |
|  Болото велике, а доброї…        |
|                                  |
|  Твоє ім'я  [ Оля___________ ]   |
|                                  |
|  Удвох, кожен зі свого телефона  |
|  [       Створити гру        ]   |
|  Ігри в цій мережі               |
|  [ Гра 1111 · Андрій чекає   > ] |
|  Код гри [ 1111 ] [Приєднатися]  |
|                                  |
|  Проти сусідки з болота          |
|  [ Кума Жаба (легко)          ]  |
|  [ Стара Мокрина (складно)    ]  |
|                                  |
|  [ Удвох на одному телефоні   ]  |
|  [ Як грати ]                    |
+----------------------------------+
```
- The socket opens when the screen mounts; the open-rooms list comes from `rooms` frames. Without a hub (plain `npm run dev`, no proxy target) the LAN block shows `UK.offline` and the local modes still work.
- A saved online session (`swamp.session`) rejoins automatically. A saved local game (`swamp.local`) shows `UK.btnResume` above the mode buttons.
- Name: max 16 characters, saved to `swamp.name`, default `UK.defaultName`. `?room=1111` prefills the code.
- «Як грати» opens the how-to sheet (3.6). It is also in the game menu.

### 3.2 Lobby and setup (`lobby-screen`, `setup-screen`)
Lobby = seated, partner not yet: the code in big digits, `UK.lobbyWaiting`, Leave.
Setup = phase `setup`:
```
+----------------------------------+
| <  Перед грою          Код 1111  |
|----------------------------------|
|  (О) Оля · ти                    |
|  (А) Андрій                      |
|----------------------------------|
|  Першим обираєш ти               |
|  У першому колі черга така…      |
|----------------------------------|
|  Бонуси наприкінці   [увімкнено] |   toggle, either player
|  «Затишна хатка» і «Ощадна…»     |
|----------------------------------|
|  [ Як грати ]                    |
|                                  |
|  [         На болото!         ]  |   sticky bottom
|  Андрій вже напоготові.          |
+----------------------------------+
```
In bot mode the bot is always ready; in hotseat mode one tap on the button readies both seats (the local session sends `ready` for both).

### 3.3 Game (`game-screen`), phase `play`
Vertical budget at 360x640 with the browser bar (about 560 px usable): header 44, rows 118, turn strip 32, board flexible (min 280), action bar 56.
```
+----------------------------------+
| Коло 3 з 8   (О)23  (А)19   [≡]  |  header: round, live scores, menu
|----------------------------------|
| Зараз на вибір                   |
| [ 7 ][ 15 ][ 22 ][ 36 ]          |  current row: 4 tiles, 76x38 each,
| [bg|lk][bg|gr*][wd*|bg][mr|gd**] |  value tag on the corner
|  1-й   (А)    3-й    4-й         |  under a free slot: place in the next
| Наступне коло                    |  round's order; under a taken one:
|  [4][11][27][38]  (small, 44x22) |  the owner's chip
|----------------------------------|
| Твій хід: обери плитку  (О)(А)(А)(О)|  turn strip + this round's order
|----------------------------------|
|                                  |
|        (board, square,           |
|     my land or the partner's)    |
|                                  |
|----------------------------------|
| [мої] [Андрій: mini]   [↻] [✓] [✕]|  action bar
+----------------------------------+
```
- **Header.** `UK.roundLine` (in round 8: `UK.lastRound`), two score chips (seat colour, first letter, `view.scores`), menu button (how to play, leave).
- **Rows.** The current row shows each slot's tile with its value on a small tag. A taken slot is dimmed and shows the owner's chip; the tile itself stays visible until the round ends. Under a free slot: `UK.slotOrder` (`1-й у черзі` … for slot index 0..3), not shown in round 8. The next row is drawn at 58% size, not tappable for picking; tapping a tile there shows a tooltip with its two terrain names. In round 8 the next row is replaced by `UK.rowNextNone`.
- **Turn strip.** `UK.turnYou` / `UK.turnYouSecond` (when I also made the previous pick of this round) / `UK.turnPartner` / `UK.turnBot`. To the right: four chips = `view.order`, the done picks dimmed, the current one ringed.
- **Board.** Shows one land: mine by default. The two buttons at the left of the action bar switch between my land and the partner's; the partner's button is a live 44 px thumbnail of their land and pulses once when they place a tile. While I look at the partner's land a strip says `UK.viewingTheirs`.
- **Action bar.** Rotate, Confirm (`UK.btnConfirm`), Undo. Details in section 4.
- **Toasts** (top, 3 s, tap to dismiss), derived by diffing consecutive views:
  - `last.seq` changed and `last.seat !== me`: `UK.toastPartnerPlaced` (terrain names of the two halves) or `UK.toastPartnerDrowned`;
  - my own drown: `UK.toastYouDrowned`;
  - `round` grew: `UK.toastNewRound` / `toastNewRoundYou`; when it becomes 8: `UK.toastLastRound` instead;
  - my land became cosy and bonuses are on: `UK.toastCosy`.
- When the partner places a tile and I am looking at my own land, nothing moves on my board; the thumbnail pulse and the toast are the signal.
- A newly placed tile (mine or theirs, when its land is on screen) settles with a 220 ms scale-and-fade; its wisps flare once.

### 3.4 Result (`result-screen`), phase `done`
The reveal plays when the client sees the phase change from `play` to `done`. A client that arrives in `done` (reload, rejoin) shows the final table at once, with `UK.btnReplayReveal`.
```
+----------------------------------+
|        Рахуємо вогники           |
|   (О) Оля          (А) Андрій    |
|      31                 27       |  running totals, count up
| +---------------+ +-------------+|
| |               | |             ||  both lands, 6x6 window each,
| |  land 0       | |  land 1     ||  164 px wide, 27 px cells
| |               | |             ||
| +---------------+ +-------------+|
|   Цвинтар: 4 × 3 = 12            |  caption of the current step
|   [ Одразу до підсумку ]         |
+----------------------------------+
```
Per `region` step (1100 ms): the other cells of both lands dim to 35%; the region gets a seat-colour outline and its wisps pulse (0-300 ms); the caption `UK.revealRegion` appears and the owner's counter counts up to `running[seat]` (300-800 ms); hold (800-1100 ms). Per `bonus` step (900 ms): the hut (cosy) or the whole land outline (frugal) glows, caption `UK.revealBonus`. The `head` step (700 ms): a firefly lands on the hut of the first seat, caption `UK.revealHead`. After the last step (600 ms later): the winner banner (`UK.resultWinYou` / `resultWinPartner` / `resultWinHotseat` / `resultDraw`), `UK.decidedBy[...]` when it was not `score`, then the breakdown slides in:
```
|  Болото твоє!           58 : 51  |
|  Ділянки            Оля  Андрій  |
|  Цвинтар · 4 × 3      12         |
|  Туманне озеро · 6×2        12   |
|  …                               |
|  Бонуси                          |
|  Затишна хатка        +5    +5   |
|  Світлячок            +1         |
|  Ощадна господиня     +5         |
|  Разом                58    51   |
|  Грали 17 хв                     |
|  [ Ще раз (першим обирає інший) ]|
|  [ На головну ]                  |
```
- `UK.btnSkip` jumps to the end state. With `prefers-reduced-motion` the reveal is skipped and the final table is shown.
- Tapping a region line highlights that region on its land.
- The reveal is driven by a pure function `revealFrame(steps, elapsedMs)` (WS3, unit-tested) and one `requestAnimationFrame` loop.

### 3.5 Connection states
- A thin banner under the header: `UK.reconnecting` while the socket is down; `UK.partnerAway` while the partner's seat is disconnected. The game waits for the partner's pick; nothing else is blocked (looking at lands, trying tiles on).
- Screen wake lock while in a game (copy `detective/src/platform/wakeLock.ts`).

### 3.6 How to play (sheet)
`UK.how` (9 short blocks; placeholders `{head}`, `{cosy}`, `{frugal}`, `{size}`, `{rounds}`, `{row}` from `RULES`, `{tiles}` = 16), then `UK.howTerrains`: six rows, each a 38 px sample cell, the terrain name and `UK.terrainNotes`, then `UK.howTip`. The sample cells are the real cell renderer, so the sheet doubles as the legend.

## 4. Placing a tile on touch

### 4.1 The board
- One SVG, cell unit 100. `viewBox` shows a **window** of the land (`src/ui/board/window.ts`, pure, unit-tested):
  - `allowed` = the cells a tile may still reach: x in `[maxX - 5, minX + 5]`, y in `[maxY - 5, minY + 5]`;
  - `want` = the bounding box of the land grown by 2 cells on each side;
  - `window` = `want ∩ allowed`, then padded to a square of at least 6x6 cells (extra cells split evenly, the odd one to the right/bottom).
  - The window is at most 8x8, so a cell is at least 41 px on a 328 px board and 56 px on a 6x6 one.
- The `viewBox` change is animated (250 ms) when the window changes.
- Cells of the window outside `allowed` are drawn as thick fog and are not tappable: the 6x6 limit is visible, not explained.
- Empty reachable cells: faint peat grid. The hut: a crooked hut on a chicken leg with a lit window (the lantern colour).
- Board cells are 41-56 px; this is the one place where a target may be under 44 px (the 8x8 window only).

### 4.2 The flow
State lives in `src/ui/board/placing.ts` (pure reducer, unit-tested):
```ts
interface Placing {
  tile: TileId;
  anchor: { x: number; y: number } | null;   // the cell the player tapped
  options: Placement[];                      // legal placements that cover the anchor, see below
  index: number;                             // which option the ghost shows
}
```
1. **Pick.** Tap a free tile in the current row. It lifts (scale 1.08, lantern outline). Every empty cell covered by at least one legal placement of this tile glows softly («підсвічені клітинки»). Hint line: `UK.placePickSpot`. Tapping the selected tile again deselects it; tapping another free tile switches to it.
2. **Aim.** Tap a glowing cell. `options` = all legal placements covering that cell, in this order: half `a` on the cell with `dir` 0, 1, 2, 3; then half `b` on the cell with `dir` 0, 1, 2, 3; physical duplicates (same two cells with the same terrain and wisps on each) removed. The ghost tile appears at `options[0]` at 85% opacity with a lantern outline. Hint: `UK.placeAdjust`. A chip near the ghost shows `UK.previewGain` (`scoreGrid(after) - scoreGrid(before)`) or `UK.previewGainZero`.
3. **Rotate.** The Rotate button, or a tap on the ghost, moves to the next option (wraps). So rotating never produces an illegal ghost. With one option the button is disabled. The ghost turns with a 150 ms rotation around the anchor cell.
4. **Move.** Tapping another glowing cell moves the anchor there. The new index is the option whose other half lies in the same direction from the anchor as before, if there is one; otherwise 0.
5. **Confirm.** `UK.btnConfirm` sends `place`. The buttons are disabled until the next state arrives; on `rejected` the ghost stays and a toast shows `errorText`.
6. **Undo.** `UK.btnUndo` removes the ghost (back to step 1 with the tile still selected); a second tap deselects the tile. Nothing was sent, so there is nothing to undo on the hub. There is no undo after Confirm.
- Tapping a cell that does not glow: the cell shakes and a toast names the reason: filled → `spotProblems.occupied`; outside `allowed` → `too_wide`; otherwise `no_match`.
- **A tile with no legal spot** (step 1): no cells glow; a sheet shows `UK.noSpotTitle`, `UK.noSpotText` and, on my turn, `UK.btnDrown` (confirm dialog `UK.drownConfirm`) → sends `drown`.
- **Trying on.** When it is not my turn, steps 1-4 work the same on my own land (strip `UK.tryOn`); Confirm is disabled. The selection is kept when my turn comes, if the tile is still free.
- If the selected tile is taken by the partner, the selection is dropped.
- Placing is only possible while my own land is shown; selecting a tile switches the board to my land.
- No drag is needed anywhere. (A drag of the ghost may be added later; not in this plan.)

## 5. State model and engine

Types: `src/shared/types.ts` (given). The engine is pure: no I/O, no clock, no `Math.random`.

```ts
// src/engine/engine.ts (WS1)
export interface NewGameOpts { seed: number; game?: number; first?: Seat; options?: Options }
export function newGame(o: NewGameOpts): GameState;                                   // phase 'setup', dealt (2.2)
export function applyIntent(s: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome;
export function turnOf(s: GameState): Seat | null;
// src/engine/view.ts
export function viewFor(s: GameState, seat: Seat): GameView;
// src/engine/result.ts
export function resultOf(s: GameState): Result;                                       // only meaningful in 'done'
// src/engine/sight.ts
export function sightOf(v: GameView, seat: Seat): Sight;                              // what a bot sees; grids built with gridOf
// src/engine/land.ts (given): newGrid, gridOf, spotProblem, canPlace, legalPlacements, hasLegalPlacement,
//                             putTile, regionsOf, scoreGrid, regionScores, isCosy
```

`applyIntent` never mutates its input. Anything outside the table: `bad_phase`.

| Intent | Phase | Checks, in order | Effect |
|---|---|---|---|
| `options` | setup | | sets `options.bonuses`, `ready = [false, false]` |
| `ready` | setup | | sets my flag; both on → start (2.2) |
| `place` | play | `turnOf(s) === seat` else `not_your_turn`; the tile is in `row` and free else `no_tile`; `x`, `y` integers in -6..6 and `dir` in 0..3 and `canPlace` else `illegal_spot` | appends `{ tile, x, y, dir, round }` to `lands[seat]`, then *take* |
| `drown` | play | `not_your_turn`; `no_tile`; a legal spot exists → `can_place` | appends the id to `drowned[seat]`, then *take* |
| `again` | done | | sets my vote; both on → 2.8 |

*take*: `row[slot].by = seat`; `last = { seq: s.seq + 1, seat, tile, slot, placed }`; `pick += 1`; when `pick === rowSize`: next round or the end (2.4).

Every accepted intent increments `seq`. `again` needs a new seed, which the engine cannot make: `applyIntent` returns the state with both `again` flags on, and the **caller** (hub room, local session) replaces it with `newGame(...)` when it sees `phase === 'done' && again[0] && again[1]`. A helper `rematchOf(s, seed)` in `engine.ts` builds it.

`viewFor` copies the state except: no `deck` (only `deckLeft = deck.length`), no `seed`; adds `seat`, `rules: RULES`, `turn`, `scores` (region points of each land) and `result` (`resultOf` in `done`, else `null`). `nextRow` is public by design.

## 6. Wire protocol, hub, persistence

`src/shared/wire.ts` (given). JSON text frames over WebSocket at `/ws`. Same frames as detective minus `wrong`; `welcome.app` is `'swamp-hub'`.

Copy from detective and adapt: `server/hub.ts`, `rooms.ts`, `parse.ts`, `store.ts`, `static.ts`, `lanInfo.ts`, `qrcode-terminal.d.ts`, `testkit.ts` and their tests.

- Default port **5201** (`HUB_PORT`); `PORT` env and `--port` as in detective. CLI flags: `--port --host --dist --data --no-static --no-qr --no-save --code` and **new** `--seed N` (the first game of every room uses seed `N`, a rematch `N + game - 1`; without the flag a seed is `crypto.randomInt(2 ** 31)`). The flag exists for e2e.
- Room rules are detective's: `create` takes seat 0 and the first room gets the home code `1111`; `join` takes the empty seat or takes over a disconnected one; `rejoin` by token; `leave`; `rooms` list; ping/pong, rate limit, idle expiry, max 20 rooms.
- The game is created (`newGame({ seed })`, phase `setup`) the first time both seats are filled. After an accepted `again` that completes the vote, the room replaces the game with `rematchOf`.
- `parseIntent` is strict: unknown `t`, unknown or missing fields, wrong types → `bad_frame`. `tile` is a string of at most 8 characters; `x`, `y`, `dir` are integers.
- Both seats get the same `state` frame content except `game.seat`.
- `/healthz` → `ok`. Static files from `dist/`.
- Persistence: `.rooms/<CODE>.json`, atomic write, debounced 200 ms, flushed on close, exactly as detective. On start a file is skipped when `game.v !== 1` or `game.setId !== TILE_SET.id`. Corrupt files are skipped, never fatal.
- Reconnect: the client keeps `{ code, token }` in `localStorage` key `swamp.session`, reconnects with backoff and sends `rejoin`. A hub restart is the same path.
- Banner: `BANNER_TITLE`, urls, QR, `BANNER_HELP`, `BANNER_CODE`, `BANNER_RESTORED` from `uk.ts`.
- **Launcher:** add `{ id: 'swamp', dir: 'swamp', name: 'Відьмині мочарі', port: 5201, kind: 'hub' }` to `GAMES` in `hub/launch.mjs` and a row to the table in `hub/README.md` («Відьмині мочарі | 5201 | на двох, кімната 1111, або проти бота»).

## 7. Bots and local play

`src/ai/bots.ts` (given): `chooseMove(kind, sight, rnd): Move`.
- `toad` «Кума Жаба»: for every free tile, the spot with the most points right now; takes the best. Ignores the pick order and the other land.
- `crone` «Стара Мокрина»: one-step lookahead. Values a land by points plus potential (room to grow next to wisps, wispless regions waiting for a wisp, dead holes, progress to the cosy bonus), adds what her slot is worth in the visible next row, and what the tile is worth to the other player if they still pick this round.
- Measured: the crone beats the toad in about 3 games of 4 (BALANCE.md). A crone move takes about 1 ms on the laptop (measured in the sim), so no worker or spinner is needed on a phone.

`src/session/localSession.ts` (WS1) implements `Session` for two modes, the engine running in the browser:
```ts
export interface LocalOptions {
  mode: 'bot' | 'hotseat'; bot?: BotKind; seed?: number;       // seed default: Date.now() & 0x7fffffff
  botDelayMs?: number;                                         // default BOT_DELAY_MS; tests pass 0
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  now?: () => number; timers?: { set(fn: () => void, ms: number): unknown; clear(h: unknown): void };
}
export function createLocalSession(o: LocalOptions): Session;
```
- **bot:** the human is seat 0, the bot seat 1, `names = [name, UK.bots[kind]]`. The bot is always `ready` and always votes `again`. Whenever `turnOf(state) === 1`, after `botDelayMs` the session applies `chooseMove(kind, sightOf(viewFor(state, 1), 1), rnd)`; `rnd = rng(seed + seq)`. `snapshot.seat` stays 0.
- **hotseat:** `names = UK.hotseatNames`; `snapshot.seat` follows `turnOf(state)` (in `setup` and `done` it is 0); `ready` and `again` sent once apply to both seats. A strip above the board shows `UK.hotseatBanner`. `setSeat` exists for the debug API.
- State is saved to `localStorage` key `swamp.local` (`{ v: 1, mode, bot, state }`) after every change and resumed by `create` when the mode matches; dropped on `leave` and when `setId` or `v` differ.
- `link` is `'local'`; `connected = [true, true]`; no hub is needed, so both modes work under `npm run dev`.

## 8. Client

```
src/main.tsx, src/App.tsx
src/shared/      types.ts, wire.ts, session.ts, constants.ts, rng.ts          (given)
src/content/     tiles.json, tiles.ts, uk.ts                                   (given)
src/engine/      land.ts (given), engine.ts, view.ts, result.ts, sight.ts      (+ tests)
src/ai/          bots.ts (given)                                               (+ test)
src/session/     socket.ts, onlineSession.ts, fakeSocket.ts, localSession.ts   (+ tests)
src/state/       store.ts (zustand: snapshot, ui state), profile.ts
src/game/        sessionHost.ts, debugApi.ts, diff.ts (toasts from view diffs)
src/platform/    wakeLock.ts, viewport.ts
src/ui/screens/  TitleScreen, LobbyScreen, SetupScreen, GameScreen, ResultScreen
src/ui/board/    Board.tsx, Cell.tsx, Hut.tsx, Wisp.tsx, TileView.tsx, sprites.tsx, window.ts, placing.ts, decor.ts
src/ui/components/ Rows, TurnStrip, ActionBar, LandThumb, HowTo, Reveal, Toasts, Confirm, ConnectionBanner, Icons
src/ui/reveal/   revealFrame.ts (+ test)
src/styles/      tokens.css, base.css, game.css, board.css, reveal.css
server/          hub.ts, rooms.ts, parse.ts, store.ts, static.ts, lanInfo.ts   (+ tests)
e2e/             helpers.ts, *.spec.ts
scripts/         balance.ts, make-tiles.mjs                                     (given)
```

### 8.1 Debug API (`?debug`, `window.__swamp`)
```ts
interface SwampDebug {
  state(): Snapshot;
  view(): GameView | null;
  send(intent: Intent): Promise<void>;                 // resolves on the next snapshot of this client, or after 3 s
  legal(tile: TileId): Placement[];                    // legal spots of a tile in my land
  auto(kind?: BotKind): Promise<Intent | null>;        // if it is my turn: one bot move for my seat (default 'toad'); else null
  autoAll(kind?: BotKind): Promise<number>;            // keeps calling auto while it is my turn; local hotseat: until 'done'. Returns the count
  local: { start(mode: 'bot' | 'hotseat', o?: { bot?: BotKind; seed?: number; botDelayMs?: number }): Promise<void>; seat(seat: 0 | 1): void };
  reveal: { skip(): void; replay(): void; step(): number };   // step = index of the reveal step on screen, -1 before, steps.length when finished
  net: { cut(ms: number): void };                      // closes the socket and blocks reconnecting for ms
}
```
`?debug` also shows a small «Перемкнути місце» button in hotseat mode (`UK.debugSwitch`). URL shortcuts: `?bot=toad|crone` and `?hotseat` start that mode at once; `?seed=N` fixes the local seed.

### 8.2 Look
Phone-first, SVG and CSS only, no images, no CDN. Fonts from npm: `@fontsource/amatic-sc` (700, display: titles, numbers on tile tags, counters) and `@fontsource/alegreya-sans` (400, 700, body). Import the `cyrillic-*.css` and `latin-*.css` files only.

```css
:root {
  --night-0: #0b100f; --night-1: #121a18; --night-2: #1b2723;      /* background, panels */
  --peat: #33261c; --peat-light: #58422f; --peat-edge: #7a5d42;    /* tile bases, tags, buttons */
  --moss: #6d8f3c; --moss-dark: #3f5524;
  --fog: #c8d5cd; --fog-dim: rgba(200, 213, 205, .14);
  --bone: #ece6d2; --bone-soft: #a9b5aa;                           /* text, secondary text */
  --lantern: #e3ef6b; --lantern-glow: rgba(227, 239, 107, .55);    /* wisps, selection, the hut window */
  --seat-0: #f2a24a; --seat-1: #b295ff;                            /* pumpkin amber, witch violet */
  --danger: #e0705a; --ok: #8fd07a;
  --t-bog: #47552a; --t-wood: #1d3b2a; --t-moor: #65465a; --t-lake: #1f4654; --t-grave: #3d424a; --t-garden: #6a4526;
  --font-display: 'Amatic SC', cursive; --font-body: 'Alegreya Sans', sans-serif;
  --safe-t: env(safe-area-inset-top, 0px); --safe-b: env(safe-area-inset-bottom, 0px);
  --ease: cubic-bezier(.2, .8, .2, 1);
}
```
- Background: `--night-0` to `--night-2` vertical gradient, two slow fog bands (CSS, 40 s drift, off under `prefers-reduced-motion`), a few faint wisps on the Title only.
- Panels: `--night-2` with a 1 px `--peat-edge` border, 12 px radius. Buttons: peat with bone text; the primary one has a lantern border. Text on `--night-*` is `--bone` (contrast above 12:1); secondary `--bone-soft` (above 6:1).
- **Cells are procedural.** Each cell = base colour + 3-5 decor glyphs placed by `decor(tileId, half)` (`src/ui/board/decor.ts`: positions, scale 0.8-1.2 and flip from `rng(hash(tileId + half))`, so a tile looks the same on both phones and after a reload). Glyphs are `<symbol>`s in one sprite (`sprites.tsx`), each at most 6 path nodes:

| Terrain | Base | Glyphs | Extra |
|---|---|---|---|
| bog | `--t-bog` | dark puddle (ellipse `#2b3619`), cattails (2 strokes + brown head), a bubble | one bubble pulses slowly |
| wood | `--t-wood` | mushroom (red-brown cap `#b4533b` with 2 pale dots, pale stem), stump, fern | caps have a faint glow |
| moor | `--t-moor` | heather sprig (3 `#c59ad8` dots on a stem), grass tuft, a stone | |
| lake | `--t-lake` | ripple (2 arcs `#6ba0ad`), lily pad, a fog wisp (blurred white ellipse, 25%) | ripples breathe |
| grave | `--t-grave` | rounded gravestone `#a2aaae`, leaning cross, a small crow | |
| garden | `--t-garden` | furrows (3 lines `#4c3019`), pumpkin `#d9822b`, sprout, a tiny scarecrow | |

- Terrains differ by base colour **and** by glyph silhouette; the pairs closest in colour (bog/garden, wood/lake) have the most different glyphs. Check on a real phone at arm's length.
- A tile: its two cells share one rounded outline (radius 10/100, 2.5/100 dark seam around the tile, a hairline between the halves) so both the domino and the region read well. Regions of one terrain merge visually because the seam is thin and the base colour is the same.
- **Wisp:** a small orb (radius 9/100) in `--lantern` with a blurred halo, top-right of the cell; two wisps sit side by side. It bobs 2 px and flickers (CSS, random delay from `decor`). A wisp is always drawn over the decor. Wisps are the only lantern-coloured things on a land besides the hut window.
- **Value tag** on row tiles: a peat tag at the top-left with the number in Amatic SC. `rarity` only styles the tag: `common` plain, `uncommon` with a moss edge, `rare` with a lantern edge.
- **Hut:** crooked roof, one lit window, a chicken leg, a thin smoke curl. On the Title it is larger and the leg scratches once every 10 s.
- Motion: tile settle 220 ms, ghost rotate 150 ms, viewBox 250 ms, sheet 200 ms, reveal as in 3.4. All decorative motion is off under `prefers-reduced-motion`.
- Icons: inline SVG (rotate, check, cross, menu, back, question). No emoji in the UI.
- `index.html`: `lang="uk"`, `theme-color` `#0b100f`, `viewport-fit=cover`, `user-scalable=no`. `public/`: `favicon.svg`, `icon.svg` (the hut), `manifest.webmanifest` as in detective.

## 9. Project setup

`swamp/package.json` (versions pinned to what detective uses):
```json
{
  "name": "vidmyni-mochari",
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
    "sim": "tsx scripts/balance.ts --games 2000",
    "tiles": "node scripts/make-tiles.mjs",
    "hub": "tsx server/hub.ts --no-static",
    "lan": "npm run build && tsx server/hub.ts"
  },
  "dependencies": {
    "@fontsource/alegreya-sans": "5.3.0", "@fontsource/amatic-sc": "5.3.0", "qrcode-terminal": "0.12.0",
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
- `tsconfig*.json`, `index.html`, `.gitignore`: copy from detective (`resolveJsonModule` is already on there). The node tsconfig includes `server` and `scripts/*.ts`.
- `vite.config.ts`: as detective; dev port **5203**, proxy `/ws` → `ws://localhost:5201`, preview port **4203**, vitest `include: ['src/**/*.test.ts', 'server/**/*.test.ts']`.
- `playwright.config.ts`: as express; `E2E_PORT` default **4205**; data dir `.rooms-e2e`; projects `desktop` (1280x800, not `@small`/`@portrait`), `small` (360x640, mobile, touch, `@small` only), `portrait` (Pixel 7, `@portrait` only); `webServer.command`: `node -e "require('fs').rmSync('.rooms-e2e',{recursive:true,force:true})" && npx vite build && npx tsx server/hub.ts --port ${PORT} --host 127.0.0.1 --no-qr --data .rooms-e2e --seed 7`.
- `package-lock.json` is committed (the owner runs `npm ci`). Do not run `playwright install`; if no browser is present, e2e specs are written and type-checked but reported as not run.
- Windows run: `cd $HOME\YearPercentageBot`, `git pull`, `npm run lan` (all games) or `cd swamp`, `npm ci`, `npm run lan`; phones open `http://<laptop-ip>:5201/`.
- `swamp/README.md` (Ukrainian, short): what the game is, how to start it, the three modes, the rules in ten lines.

## 10. Test plan

### 10.1 Unit (vitest)
- `src/content/tiles.test.ts`: 40 tiles; ids unique; values are exactly 1..40; cells per terrain bog 20, wood 18, moor 15, lake 13, grave 8, garden 6; wisps per terrain as in BALANCE.md; `rarity` follows the wisp count (0 common, 1 uncommon, 2+ rare); `node scripts/make-tiles.mjs` output equals the committed file.
- `src/content/uk.test.ts`: no empty string; every placeholder used in the UI code exists; a name for every terrain, bonus, bot and error code.
- `src/engine/land.test.ts`: the hut matches everything; matching by either half; the side shared with the own half does not count; diagonal contact is not enough; the 6x6 limit in both axes with the hut off-centre; `legalPlacements` equals a brute-force scan with `spotProblem` (300 random lands); identical halves are not listed twice; regions do not join through the hut or diagonally; `scoreGrid` on three hand-made lands; `isCosy`.
- `src/engine/engine.test.ts`: deal (32 in play, rows sorted, 8 unseen), `first` and the round-1 order, every row of the checks table, the next order from the slots (including one seat holding two picks in a row), `drown` refused when a spot exists and accepted when none, the last round has an empty `nextRow`, the game ends after pick 32, the input state is never mutated, `rematchOf` flips `first` and keeps `options`.
- `src/engine/view.test.ts`: no `deck` and no `seed` key in the view JSON at any step of a full game; `deckLeft` matches; `scores` equal `scoreGrid`.
- `src/engine/result.test.ts`: totals = regions + bonuses + head start; bonuses off → zero; each tie-break step with hand-made lands; a draw; `steps` follow 2.7 (head first, ascending per seat, alternating, bonuses last) and the last `running` equals `totals`.
- `src/ai/bots.test.ts`: over 200 seeded games both bots only return moves the engine accepts; the crone wins at least 60% of 200 games against the toad (fixed seeds; the measured value is about 74%).
- `src/session/localSession.test.ts`: bot mode plays to `done` with fake timers; hotseat seat follows the turn; save and resume; `again` starts game 2 with the other first seat.
- `src/ui/board/window.test.ts`, `placing.test.ts`, `src/ui/reveal/revealFrame.test.ts`: the pure UI logic of 4.1, 4.2, 3.4.

### 10.2 Hub (vitest, fake sockets as in detective `testkit.ts`)
- create/join/rejoin/leave, home code 1111, `room_full`, takeover of a disconnected seat, both seats get the state after every accepted intent, strict `parseFrame`/`parseIntent` (including non-integer `x`, `dir: 4`, extra fields), rate limit, `--seed` makes the deal reproducible, a full game played by two bot-driven fake clients ends in `done` with equal `result` on both, rematch creates game 2.
- `store.test.ts`, `restore.test.ts`: save, atomic write, restore mid-game with identical views, stale `setId` skipped, corrupt file skipped.
- `static.test.ts`, `lanInfo.test.ts`: copied and adapted.

### 10.3 End-to-end (Playwright, two browser contexts = two phones)
`e2e/helpers.ts`: `openPhone(browser, name)`, `dbg(page, fn)`, `seatTwo()` as in express.
- `hub-game.spec.ts`: create + join through the room list; both ready; the first three picks of each player by real taps (tile, glowing cell, rotate, confirm), the rest by `__swamp.auto()` in turn order; both pages reach the result, show the same totals and the same winner; rematch vote starts game 2 with the other first seat.
- `placing.spec.ts`: select → glow → ghost → rotate changes the ghost → undo removes it → nothing was sent (`view.last` unchanged); confirm places; a non-glowing cell shows the reason; try-on works off turn with Confirm disabled; a tile with no spot (reach it with a seeded hotseat game through `__swamp`) offers «Взяти і втопити».
- `reconnect.spec.ts`: mid-game `net.cut(3000)` → banner on both → same state after; page reload → same seat and state. Hub restart is covered by `restore.test.ts`.
- `solo.spec.ts`: `/?bot=toad&debug&seed=3` to the result with `autoAll`; `/?hotseat&debug` to the result.
- `reveal.spec.ts`: after the last pick the reveal runs on both pages, `reveal.step()` grows, the final totals equal `view.result.totals`; skip works; a reload in `done` shows the final table without the animation.
- `layout.spec.ts` `@small`: at 360x640 on Title, Setup, Game (idle, tile selected, ghost shown, partner's land, how-to sheet), Result: `document.documentElement.scrollWidth <= 360`; every visible `button`, `[role=button]`, `input` is at least 44x44 (board cells excluded); the board and the action bar are both fully inside the viewport without scrolling.

## 11. Workstreams

Three streams. WS1 lands its **step 0** first (one commit: `package.json`, `package-lock.json`, tsconfigs, `vite.config.ts`, `playwright.config.ts`, `index.html`, `.gitignore`, `public/`); WS2 and WS3 branch from that commit. After step 0 the three run in parallel; the only shared surface is the given contract.

### WS1 — rules, bots, local play
Owns: project scaffold (step 0), `src/engine/engine.ts`, `view.ts`, `result.ts`, `sight.ts` and all `src/engine/*.test.ts`, `src/ai/bots.test.ts`, `src/content/*.test.ts`, `src/session/localSession.ts` (+ test), `swamp/README.md`.
Done when: `npm run typecheck` and `npm test` pass; every item of 10.1 that names these files exists; `npm run sim` runs and its first-pick, crone-vs-toad and terrain numbers are within 2 points of BALANCE.md; a bot game and a hotseat game run to `done` in a unit test.

### WS2 — hub and online session
Owns: `server/**`, `src/session/socket.ts`, `onlineSession.ts`, `fakeSocket.ts` (+ tests), `e2e/helpers.ts`, `e2e/hub-game.spec.ts`, `e2e/reconnect.spec.ts`, and the two lines outside the folder: `hub/launch.mjs` (`GAMES`), `hub/README.md` (table row).
Until WS1 merges the engine, WS2 codes against the signatures in section 5 (a throwaway stub is fine, it must not be committed).
Done when: all of 10.2 passes; `npm run lan` prints the banner with QR on port 5201 and serves `dist/`; two browser tabs can sit in room 1111 and exchange intents; a hub restart mid-game restores the room; `npm run lan` at the repo root lists and starts the game.

### WS3 — screens, board, reveal
Owns: `src/main.tsx`, `src/App.tsx`, `src/state/**`, `src/game/**`, `src/platform/**`, `src/ui/**`, `src/styles/**`, `public/*.svg`, `e2e/placing.spec.ts`, `solo.spec.ts`, `reveal.spec.ts`, `layout.spec.ts`.
Until WS1 and WS2 merge, WS3 renders from fixture `GameView`s (`src/ui/fixtures.ts`: setup, mid-game, last round, done) behind `?fixture=name` with `?debug`; the fixtures stay as the base of the layout spec.
Done when: every screen of section 3 matches its wireframe at 360x640 and on a Pixel 7; the flow of section 4 works by touch only; the reveal runs from a real `Result`; the three pure-logic tests of 10.1 pass; the debug API of 8.1 is complete; `npm run build` has no warnings about missing fonts or assets and the bundle loads nothing from the network except `/ws`.

### Integration (whoever merges last)
Merge order WS1 → WS2 → WS3. Then: `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, the e2e suite if a browser is installed, and one manual game on two phones through `npm run lan` at the repo root. Record anything that differs from this plan in `docs/DEVIATIONS.md`.
