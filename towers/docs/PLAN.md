# «Лиса гора» — build plan

An abstract tower-building duel for two phones and one laptop hub, with a 3D board you can turn in your hand. Two witches' crews raise towers on Bald Mountain at night; the first witch to step onto a third floor flies off to the sabbath. About 10-20 minutes.

The mechanics are those of the classic "move, then build" tower duel on a 5x5 board (the owner named the reference). **Everything else is our own**: the name, the theme, the look, the pumpkin instead of a dome, the ten charms and every piece of copy. Builders must not "fix" names, art or charms towards any published game.

Already in the repo (written and tested with this plan, treat as given):

| File | What |
|---|---|
| `src/shared/types.ts` | the contract: `GameState`, `Step`, `Intent`, `GameView`, `Result`, content types |
| `src/shared/wire.ts`, `src/shared/session.ts`, `src/shared/constants.ts` | wire frames, the `Session` interface, ports and storage keys |
| `src/scene/api.ts` | the contract between the game UI and the board renderers (3D and flat) |
| `src/content/powers.ts` | `RULES` and the ten charms (`POWERS`) with their final Ukrainian text |
| `src/content/uk.ts` | every other UI string, `fmt`, `plural`, `cellName`, `errorText`, hub banner lines |
| `src/engine/core.ts` | the move rules as a mutable position: `genTurns`, `play`, `undo`, `RULE_PARAMS` |
| `src/engine/engine.ts` | `newGame`, `applyIntent`, `legalTurns`, `turnOptions`, `afterSteps`, `viewFor`, `resultOf` |
| `src/ai/search.ts`, `src/ai/bot.ts` | evaluation, alpha-beta, `chooseIntent(state, seat, level)` |
| `src/engine/engine.test.ts` | reference tests (extend, do not delete) |
| `scripts/balance.ts`, `scripts/duel.ts` | the balance sim (`npm run sim`) and a bot-vs-bot duel |
| `package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.ts`, `.gitignore` | project setup with the right ports, three.js pinned |
| `index.html`, `src/main.tsx`, `public/*` | placeholders so the build passes; WS1 replaces `main.tsx` |

**Builders do not change rules, numbers or copy.** `powers.ts`, `uk.ts`, `types.ts`, `core.ts` are final. If something looks wrong, write it into `docs/DEVIATIONS.md` and tell the owner instead of rewording or retuning. A bug in the given engine or bot may be fixed, with a test and a line in `DEVIATIONS.md`.

`quilt/` is the reference for everything technical (hub, rooms, persistence, reconnect, lobby, code 1111, local session with a bot seat and hot seat, debug API, Playwright helpers); `swamp/` is the second example of the same structure. Copy and adapt files; never import across packages and never modify the other games.

---

## 1. Pillars

1. **Two decisions per turn, both visible.** Step, then build. The whole game is on the table; there is no hidden information and no dice.
2. **A board you want to touch.** A small stone mountain in real 3D: turn it with one finger, pinch to look closer, tap a witch and a cell. Heights must read at a glance from any angle, and from straight above.
3. **Nothing is sent until «Готово».** A turn is composed on the phone: pick a witch, step, build, look at it, undo freely, confirm. The opponent sees only confirmed turns.
4. **Eerie and funny, not Greek.** Night, basalt, fog, a witch fire, pointed hats. A finished tower is closed with a jack-o'-lantern (and «піднести гарбуза» is how Ukrainians say "turn someone down").
5. **Three ways to play, all first-class.** Two phones over the hub, one phone against a bot (two levels), one phone passed between two people.
6. **Charms are optional and small.** Off by default. Each charm breaks one rule **once per game**. Balanced by simulation so that no charm decides the game by itself.
7. **Server-authoritative.** The hub runs the pure engine and sends each seat its view. The same engine runs in the browser for the bot and one-phone modes.

## 2. Rules (exact)

The engine (`core.ts`, `engine.ts`) is the source of truth; this section describes it.

### 2.1 Things
- **The mountain (гора):** 5x5 cells, empty at the start. A cell is named by column and row, `А1`..`Д5`: column letter `АБВГД[x]`, row `y + 1`; cell index `c = x + 5y`. Row 1 is nearest to seat 0.
- **Witches (відьми):** each player has 2. Seat 0 is gold, seat 1 is lilac. The two witches of a player are equal.
- **Floors (поверхи):** a cell holds 0-3 floors. A cell with 3 floors may get a **pumpkin (гарбуз)**: the tower is closed.
- **Pieces are unlimited.** The classic box limits (22/18/14/18) were measured and would bind in about 1 game in 30; they add a rule and a losing condition nobody expects, so they are not used (see `BALANCE.md` 5). A game still always ends: every turn adds a floor or a pumpkin, so there are at most 100 builds.

### 2.2 Setup
- Who is **first**: a coin from the seed in the first game of a room, the loser of the previous game in a rematch.
- The players place one witch at a time on any free cell, alternately, the first player first: first, second, first, second (`RULES.setupOrder`).
- Then the first player makes the first turn.

### 2.3 A turn
Always in this order, with **one** witch: **step, then build**. Both are mandatory.
- **Step (крок):** to one of the up to 8 neighbouring cells (diagonals included). The cell must be free (no witch) and without a pumpkin. Up: at most one floor higher than the cell she stands on. Down: any number of floors.
- **Build (будова):** after the step, the same witch adds one floor to a neighbouring cell that is free and has no pumpkin: 0 → 1 → 2 → 3. On a cell with 3 floors she places the pumpkin instead. A pumpkin goes only onto 3 floors. Nobody can step on or build on a pumpkin.

### 2.4 Winning and losing
- A witch that **steps up onto a third floor** (from a lower cell) wins at once; no build follows.
- A player who has no legal complete turn (step and build) at the start of the turn loses (`stuck`).
- A player may resign at any time in the play phase (`resign`).
- There are no draws.

### 2.5 Rematch
«Ще раз на гору», both players agree: a new game in the same room, `game + 1`, the loser is first. On the result screen either player may flip the switch «Наступна партія з чарами»; flipping it clears both votes.

## 3. Charms (optional mode, off by default)

Chosen when the room (or the local game) is created; shown in the open-rooms list and the lobby.

### 3.1 Picking
- `RULES.pickOffer` = 3 charms from the seed lie open. **The second player picks first**, then the first player picks one of the remaining two; the third is not used. Then setup starts.
- Each player has exactly one charm for the game. Both are open.

### 3.2 Common rules
- **A charm works once per game** (`RULE_PARAMS.uses`, all 1). It is optional: a turn without it is always a normal turn. A turn uses the charm at most once.
- A charm never lets a witch climb more than one floor and never lets anyone enter or build on a pumpkin.
- Only a normal step up onto a third floor wins. Being butted onto a third floor does not.
- A spent charm stays visible as spent.

### 3.3 The ten charms
`id`, name, and the exact rule as the engine implements it. The player-facing text is in `powers.ts`.

| id | Name | Once per game... |
|---|---|---|
| `mitla` | Мітла (Broom) | ...instead of a normal step, a witch **jumps over a neighbouring witch** (her own or the opponent's) to the cell directly behind it. The landing cell must be free, without a pumpkin and **not higher** than the cell she leaves. Then she builds as usual. |
| `kit` | Чорний кіт (Black cat) | ...after her step, **instead of building**, a witch takes a **second step**: level or down only, and not back to the cell she started the turn on. |
| `zhaba` | Жаба (Toad) | ...a witch who stands on the ground after her step builds the **first floor under herself** instead of a normal build, and rises with it. |
| `tsap` | Цап (Goat) | ...after her step, **instead of building**, a witch butts a neighbouring enemy witch one cell straight away. Only along a row or a column, not diagonally. The cell behind the victim must be on the board, free and without a pumpkin; its height does not matter. A witch butted onto a third floor does not win. |
| `pavuk` | Павук (Spider) | ...after her step, **instead of building**, a witch covers a neighbouring free cell with 0-2 floors with a **web**. During the opponent's next turn no witch of theirs may step onto that cell (building on it is allowed). Then the web is gone. |
| `voron` | Ворон (Raven) | ...instead of a normal build, the build goes onto **any free cell of the mountain** that is not next to the witch who stepped. It may produce only a first or a second floor. |
| `chort` | Чортеня (Imp) | ...a witch takes her turn **inside out**: first she builds next to herself, then she steps, level or down only (never up, so never a win). |
| `krit` | Кріт (Mole) | ...after her step, **instead of building**, a witch removes the top floor of a neighbouring free cell with 1-3 floors. Never a pumpkin, never the tower under one. |
| `kvochka` | Квочка (Brood hen) | ...a witch **does not step** and just builds next to herself. (This is also a legal turn for a player who could not step at all.) |
| `kocherha` | Кочерга (Poker) | ...a witch builds **two cells away** in a straight line (row, column or diagonal) instead of next to herself, whatever stands in between. Floors only: it cannot place a pumpkin. |

The numbers behind the choices are in `BALANCE.md` 3. In short: a charm that works all game long wins 78-98% against a player without one, and even a single free use wins 60-75%. So every charm is single-use, and most of them cost something (the build of that turn, or height).

### 3.4 How a charm appears in a turn
A turn is a list of at most three steps (`Step[]`, `types.ts`):

| Turn | Steps |
|---|---|
| normal | `move`, `build` |
| winning step | `move` |
| *with the charm:* | |
| Мітла | `move` (to the cell two away), `build` |
| Чорний кіт | `move`, `move` |
| Жаба | `move`, `build` on her own cell |
| Цап | `move`, `butt` (`c` = the victim's cell) |
| Павук | `move`, `web` |
| Ворон | `move`, `build` on a cell that is not a neighbour |
| Чортеня | `build`, `move` |
| Кріт | `move`, `raze` |
| Квочка | `build` |
| Кочерга | `move`, `build` on a cell two away |

`core.genTurns` enumerates every legal complete turn (36 on the empty board, about 60 mid-game, up to a few hundred with an unspent charm); `applyIntent` accepts a turn only if its steps equal one of them. `turnOptions(turns, prefix)` gives the UI the legal next steps after the steps taken so far, each flagged `charm` if it is the step that spends the charm, plus `canEnd` and `wins`.

## 4. Screens and flows

Portrait only, 360x640 minimum, designed so that the game screen fits in 360x560 (Chrome with the address bar). No page scroll on the game screen; `100dvh`. All touch targets at least 44x44 px, the main action buttons 56 px high. Routing is by state: no session → Title; seated alone → Lobby; `view.phase === 'pick'` → Pick; `'setup' | 'play' | 'done'` → Game (the result is a sheet over the game screen, so the final position stays visible).

### 4.1 Title (`data-testid="title-screen"`)
```
+----------------------------------+
|        (moon, hill, pumpkin)     |
|           ЛИСА ГОРА              |
|      Три поверхи й гарбуз        |
|  Шабаш от-от почнеться, а …      |
|  Твоє ім'я                       |
|  [ Оля_________________ ]        |
|  ( ) З чарами                    |  <- switch, off by default, saved in towers.charms
|  [    Нова гра на двох      ]    |
|  Ігри в цій мережі               |
|  [ Гра 1111 · Андрій чекає   > ] |  (+ «з чарами» when the room has them)
|  Код гри [ 1111 ] [Приєднатися]  |
|  Гра з ботом                     |
|  [ Кума Химка · мурує, як бачить]|
|  [ Баба Явдоха · рахує наперед ] |
|  Удвох на одному телефоні        |
|  [      Грати по черзі        ]  |
|  [Як грати]                      |
+----------------------------------+
```
- This screen scrolls if it must (it is taller than 560 px with open rooms); everything else does not.
- The switch «З чарами» applies to all three ways of starting a game from this screen. `charmsSwitchHint` under it.
- The socket opens when the screen mounts; the open-rooms list comes from `rooms` frames. Without a hub (plain `npm run dev`) the online part shows `UK.offline`; bot and hot-seat still work.
- A saved online session (`towers.session`) is rejoined automatically; a rejected rejoin drops it and shows the Title. A saved local game (`towers.local`) shows «Повернутися на гору» above the bot buttons.
- Name: max 16 characters, saved in `towers.name`, default `UK.defaultName`. `?room=1111` prefills the code.
- «Як грати» opens the how-to sheet. It opens by itself once, before the first game on a device (`towers.howto`).
- Test ids: `btn-create`, `btn-join`, `btn-bot-greedy`, `btn-bot-strong`, `btn-hotseat`, `btn-howto`, `switch-charms`, `room-<code>`, `input-name`, `input-code`.

### 4.2 Lobby (`lobby-screen`)
Seated, the second seat empty: the code in big digits, `lobbyCharmsOn` / `lobbyCharmsOff`, `UK.lobbyWaiting`, «Вийти з гри». When the second player sits down the hub creates the game and both phones go straight on (no ready step).

### 4.3 Pick (`pick-screen`), only with charms
```
+------------------------------------+
|          Чари на цю ніч            |
|  Обери собі чари   /  Оля обирає…  |
|  +------------------------------+  |
|  | (icon)  МІТЛА                |  |   card: icon, name, `short`;
|  | Перелітає через сусідню…     |  |   a tap opens the card: `rule`, `hint`
|  |                      [Беру]  |  |   and the button; `card-<id>`, `btn-pick-<id>`
|  +------------------------------+  |
|  +------------------------------+  |
|  | (icon)  ЦАП                  |  |
|  +------------------------------+  |
|  +------------------------------+  |
|  | (icon)  КРІТ     бере Оля    |  |   a taken card is dimmed and marked
|  +------------------------------+  |
|  Спершу обирає той, хто ходитиме   |
|  другим. Чари спрацьовують раз…    |
+------------------------------------+
```
One tap expands a card, «Беру» sends `{ t: 'pick' }`. While the other player picks, the cards can be opened and read but the button is hidden. After the second pick both phones go to the Game screen.

### 4.4 Game (`game-screen`): setup, play, done
```
+------------------------------------+ y
| ● Оля         ТВІЙ ХІД    Андрій ● |  0   header 56: name with the seat colour dot,
| [Мітла ●]                 [Цап ○]  |      turn chip in the middle; second row: charm chips
|------------------------------------| 56   (● ready, ○ spent; hidden without charms)
|                               [⟲] |
|                               [▦] |      the board: everything between the header and the
|          (the mountain)       [☰] |      bottom block. Round 44 px buttons float on the
|                               [⋯] |      right edge: reset view, top view, turn log, menu
|                                    |
|                                    |
| 12. Андрій: Б2 → В3 ↑, другий п…   |      ticker 24: the last log line; a tap opens the log
|------------------------------------| H-108
| Куди ступити? Угору лише на один…  |      hint 28
| [ Назад ] [ Чари: Мітла ] [Готово] |      action bar 56 (+ 8 px gaps, + safe area)
+------------------------------------+ H
```
Vertical budget: header 56, bottom block 108 (hint 28, buttons 56, paddings 24) plus `env(safe-area-inset-bottom)`; the board gets the rest: 396 px at 360x560, 476 px at 360x640. The board canvas is always the full width.

- **Header.** Left: me (in hot-seat: seat 0), right: the opponent. Colour dot `--gold` / `--lilac`. Turn chip: `turnYours` / `turnTheirs` / `turnBot` (while `botThinking`) / in setup `setupYours` / `setupTheirs`; in hot-seat `hotseatBanner` with the name of the seat to move. With charms, a chip under each name: the charm's name and a dot (filled = ready, hollow = spent, aria `charmReady` / `charmSpent`); a tap opens the charm sheet (`chip-charm-0`, `chip-charm-1`).
- **Board.** `data-testid="board"`, `data-play-area`, `data-board-kind="3d" | "flat"`. Section 5.
- **Floating buttons.** `btn-view-reset` (`btnResetView`), `btn-view-top` (toggles `btnTopView` / `btnSideView`; the last choice is kept in `towers.view`), `btn-log`, `btn-menu`. 44x44, `--bg-2` at 80% with a 1 px border; icons from `Icons.tsx`.
- **Ticker.** The newest line of the log (`logText`, 9.4), one line, ellipsis. It flashes once when a new line arrives.
- **Hint line.** One sentence from the composer state (4.5).
- **Action bar.** `btn-undo` (`btnUndo`), `btn-charm` (only with an unspent charm, 4.6), `btn-confirm` (`btnConfirm` / `btnConfirmPlace` / `btnConfirmWin`). When it is not my turn the bar shows only the hint (`hintTheirs` or the setup line) and the buttons are hidden; the board can still be turned.

### 4.5 Composing a turn (exact)
`src/game/composer.ts` is a pure reducer; the screen renders from it. State:

```ts
interface Composer {
  seq: number;                 // the view.seq this composer belongs to; a new seq resets it
  turns: number[];             // legalTurns(view) when it is my turn in 'play', else []
  steps: Step[];               // taken so far (0..3)
  witch: WitchIx | null;       // selected before the first step
  charmOn: boolean;            // the charm switch
  place: Cell | null;          // setup: the chosen cell
}
type ComposerEvent = { e: 'tap'; cell: Cell } | { e: 'undo' } | { e: 'charm'; on: boolean } | { e: 'reset'; view: GameView };
// compose(c, event, view) -> { next: Composer; send?: Intent; toast?: string }
// confirm(c, view) -> Intent | null
```
`opts = turnOptions(turns, steps)`; `active = opts.next.filter((s) => s.charm === charmOn)` and, before the first step, only the steps of the selected witch.

**Setup, my turn.** Free cells carry `place` marks. A tap on a free cell sets `place` (a translucent witch appears there, `Ghost.kind 'witch'`); another free cell moves it. `btn-confirm` («Ставлю») sends `{ t: 'place', c }`. `btn-undo` clears it. Hint: `hintSetup`, for the second witch `hintSetupSecond`.

**Play, my turn.**
1. *No witch selected* (`steps = []`, `witch = null`): my witches that have at least one turn carry a `witch` mark. Tap one of them → `witch = w`. If only one witch can act it is selected automatically. Hint `hintPickWitch`.
2. *Witch selected, no step yet:* marks from `active` for this witch: `move` on the cells of `move` steps (with the charm switch on: `charm` on whatever the charm offers as a first step). Tap a marked cell → push the step. Tap my other witch → select her instead. Tap the selected witch → deselect. Hint `hintMove`.
3. *After the first step:* marks from `active`: `build` for `build` steps, `move` for a normal `move` (only the Imp's turn has one here), `charm` for the charm's steps while the switch is on. Tap a marked cell → push the step. Hint `hintBuild` (`hintMove` when the next step is a move).
4. *`opts.canEnd`:* `btn-confirm` is enabled («Готово», or «Злітаю!» with `opts.wins`). If `opts.next` still has steps (a charm step may follow), they stay marked and the hint is `hintExtra`; otherwise `hintConfirm` (or `hintWin`).
5. `btn-confirm` → `{ t: 'turn', steps }`. The composer locks until the next view arrives; a `rejected` frame unlocks it, clears the steps and shows the error toast.
6. `btn-undo`: removes the last step; with no steps, deselects the witch. Always enabled when there is something to undo. It costs nothing: nothing was sent.

A tap that resolves to an unmarked cell does nothing but explain: `toastTooHigh` (a neighbour two or more floors up), `toastPumpkin`, `toastOccupied`, `toastWeb`, else `toastCantGo`; at most one such toast per second. A tap when it is not my turn: `toastNotYourTurn` only if it hit a witch of mine.

The board shows the composed turn at once (section 5.8): the witch hops to the chosen cell; a chosen build appears as a translucent block (`Ghost`), a raze as a translucent red top floor, a web as a translucent web. Confirmed floors come only with the hub's answer.

### 4.6 The charm button
`btn-charm` is shown while I hold an unspent charm and it is my turn in `play`. It is a two-state switch: off = `btnCharmOn` text («Чари: Мітла»), on = highlighted, text `btnCharmOff` («Без чарів»). It is **enabled** only when `opts.next` contains a step with `charm: true`.
- Off (default): only normal steps are marked and accepted.
- On: only the charm steps are marked (kind `charm`, lilac) and accepted; the hint is `hintCharm` with the charm's `short`.
- Taking a step switches it off again. Undo restores nothing special: the switch is simply off after any change.
- Special case: when every legal turn needs the charm (a witch that can only be saved by it), `turnOptions` reports those steps as normal, so the game never dead-ends behind the switch.
This one rule covers all ten charms without per-charm UI: the Broom's landing cells, the Cat's second step, the Toad's own cell, the Goat's victim, the Spider's cells, the Raven's far cells, the Mole's floors, the Poker's far cells, and, before the first step, the build cells of the Imp and the Brood hen (after such a build the Imp's turn asks for a step and the Brood hen's turn can end; `turnOptions` tells them apart).

### 4.7 Sheets (bottom sheets, `Sheet.tsx` from quilt)
- **Log** (`log-sheet`): every line of `view.log`, newest at the bottom, scrolled to the end; setup placements included. Format in 9.4. The last line of each seat is tinted with the seat colour.
- **Charm** (`charm-sheet`): name, `rule`, `hint`, `charmSheetOnce`, state (ready / spent); title `charmSheetYours` / `charmSheetTheirs`.
- **How to play** (`howto-sheet`): `UK.how` (the charms paragraph only when the game has charms or from the Title), `howTip`.
- **Menu** (`menu-sheet`): «Як грати», «Здатися» (`btn-resign`, with `resignConfirm`), «Вийти з гри» (`btn-leave`, `leaveConfirm` / `leaveConfirmLocal`).

### 4.8 The end (`result-sheet`)
When `phase` becomes `done` the last turn is animated first (the winning witch flies off, 5.8), then the result sheet slides up over the lower 60% of the screen:
```
|          (the final mountain)      |
|------------------------------------|
|            Перемога!               |   resultWinYou / resultLoseYou / resultWinner (hot-seat)
|  Третій поверх! Мітла бере розгін… |   the end line, see below
|  34 ходи · 41 поверх · 5 гарбузів  |   resultStats with plural(); resultMinutes
|  ( ) Наступна партія з чарами      |   switch-next-charms -> { t: 'mode' }
|  [        Ще раз на гору        ]  |   btn-again; then btnAgainWait; againPartner; againNote
|  [Глянути на гору]   [На головну]  |   btn-show-board collapses the sheet to a 56 px strip
+------------------------------------+
```
End line by `result.reason` and who looks: the winner sees `endClimbYou` / `endStuckYou` / `endResignYou` (`{loser}`); the loser sees `endClimb` / `endStuck` / `endResign` (`{name}` = the winner); hot-seat shows `endClimb` / `endStuckOther` / `endResignOther`. In bot mode the bot votes `again` as soon as the human does. In hot-seat one tap on `btn-again` restarts.

### 4.9 Connection states
As quilt: `ConnectionBanner` over the header for `reconnecting` / `offline`, `partnerAway` / `partnerBack` toasts. A turn being composed survives a reconnect (it lives in the client; it is reset only when `view.seq` changes).

## 5. The 3D board (`src/scene/**`)

three.js `0.170.0` from npm, bundled by Vite, imported by name (`import { Scene, ... } from 'three'`) so tree-shaking works. No CDN, no model files, no image files, no post-processing, no `OrbitControls` (the gestures below are 150 lines of our own and behave exactly as specified). `Board3D.tsx` is loaded with `React.lazy`, so the Title does not pay for three.js.

### 5.1 World
Units: one cell = 1.0. Y is up. The board is centred on the origin. Cell `(x, y)` has its centre at world `(x - 2, 0, 2 - y)`: row 1 is at `z = +2`, towards seat 0's default camera. Ground level is `y = 0`.

| Thing | Geometry | Size | Top at y |
|---|---|---|---|
| floor 1 | box, slightly tapered (4-sided `CylinderGeometry` turned 45°, `radiusTop 0.62, radiusBottom 0.66`) | 0.88 wide, 0.42 high | 0.42 |
| floor 2 | same, `0.54 / 0.58` | 0.78 wide, 0.36 high | 0.78 |
| floor 3 | same, `0.44 / 0.50` | 0.66 wide, 0.30 high | 1.08 |
| pumpkin | `SphereGeometry(0.30, 10, 6)` scaled `y 0.78`, plus a stem `CylinderGeometry(0.03, 0.045, 0.1, 5)` | 0.60 wide, 0.47 high | 1.55 |
| witch | merged: robe `ConeGeometry(0.19, 0.44, 8)`, head `SphereGeometry(0.10, 8, 6)`, hat brim `CylinderGeometry(0.19, 0.19, 0.02, 10)`, hat `ConeGeometry(0.11, 0.26, 8)` bent with a 12° tilt | 0.38 wide, 0.80 high | stands on the cell top |

`TOP = [0, 0.42, 0.78, 1.08]` (exported from `scene/layout.ts`, used by drawing, picking and animation alike).

### 5.2 Objects
- **The hill.** A low cone frustum under the board: `CylinderGeometry(4.3, 5.6, 1.6, 9)`, flat-shaded, top at `y = -0.06`, vertices jittered by ±0.12 from a fixed seed so it looks hewn. Colour `#23263a`. A few rocks (5 `DodecahedronGeometry(0.3..0.6, 0)` merged) and three dead-tree silhouettes (merged thin cylinders) stand on its slope outside the board; one **witch fire** stands at the corner behind `Д5`: three crossed logs and a 5-sided cone flame with an emissive orange material.
- **The board plate.** `BoxGeometry(5.24, 0.12, 5.24)`, top at `y = 0`. Its top face carries a 1024x1024 canvas texture: 25 stone slabs (each a slightly different grey-violet from a seeded hash, 2 px dark joints, a few cracks and moss dots), a darker border, and the coordinates on the border: `А Б В Г Д` along the rows-1 and rows-5 edges, `1..5` along both side edges, each drawn twice so that they read from both players' sides.
- **Floors.** One `InstancedMesh` per floor level (capacity 25 each), three geometries, one shared `MeshLambertMaterial` per level with a 128x128 canvas texture (stacked stone courses; floor 2 has a dark arrow-slit, floor 3 a band of faintly glowing runes). Levels differ clearly in brightness so that height reads even from above: floor 1 `#3f4358`, floor 2 `#666c88`, floor 3 `#9da3c2`.
- **Pumpkins.** One `InstancedMesh` (capacity 25): body `#e07b1a` with a 128x128 canvas texture (ribs, a carved face); the face is also the `emissiveMap` (`emissive #ffb347`, intensity 0.9), so it glows without a light. Stems are a second `InstancedMesh`, `#5c7a3a`.
- **Witches.** Four meshes (one merged `BufferGeometry` with vertex colours, cloned): robe and hat in the seat colour (seat 0 gold `#e0b84a`, seat 1 lilac `#a884f0`), head `#f0e6d6`, hat band in the other tone. A dark blob (`CircleGeometry(0.26, 16)`, black at 35%) lies under each witch on her cell top: it is the contact shadow when shadow maps are off. Witches face the centre of the board.
- **Marks.** A pool of 25 flat discs (`RingGeometry(0.22, 0.36, 24)` for `move` and `place`, `CircleGeometry(0.30, 24)` for `build`, a ring plus a centre dot for `charm`, a small `RingGeometry(0.30, 0.34)` for `last`) lying 0.012 above the cell top, `MeshBasicMaterial`, transparent, `depthWrite: false`, `renderOrder 2`. Colours: `move` and `place` `#7fd1a3`, `build` `#f3d27a`, `charm` `#c9a8ff`, `witch` a `#ffffff` ring around the witch's feet, `last` `#ffffff` at 35%. Marks do not pulse (the scene must be able to idle); they fade in over 150 ms.
- **Selection.** The selected witch is lifted by 0.08 and gets the `witch` ring in her seat colour at full opacity.
- **Ghosts.** `build`: the block of the next level (or the pumpkin) at 45% opacity in `#f3d27a`; `raze`: the top block of the cell tinted `#ff6b57` at 60%; `web`: the web disc at 60%; `witch` (setup): a witch at 55% opacity.
- **Web.** A `CircleGeometry(0.44, 8)` with a 128x128 canvas web texture on the cell top, for every cell in `model.web` that is not -1.
- **Level numbers (top view only).** A small sprite with the digit `1`, `2`, `3` on each built cell without a pumpkin, at the cell top + 0.02, 64x64 canvas textures, `--text` on a `--bg-0` 70% circle.
- **Sky and fog.** An inverted `SphereGeometry(40, 16, 10)` (`MeshBasicMaterial`, `fog: false`, `side: BackSide`) with a 1024x512 canvas texture: a vertical gradient `#05060f → #141a3a → #2a2148` at the horizon, 140 seeded stars, and a large pale moon with craters, placed so that it hangs behind the board in seat 0's default view (and is simply behind the player for seat 1, who sees the fire side). `scene.fog = new FogExp2(0x141a3a, 0.028)`. Six static fog billboards (planes with a radial-gradient canvas texture, opacity 0.10-0.16, `depthWrite: false`) hang around the foot of the hill.

### 5.3 Materials and light
- All opaque things: `MeshLambertMaterial` (per-vertex lighting, cheap). The hill and rocks use `flatShading`.
- **Lights:** `HemisphereLight(0x8a96e0, 0x1a1422, 1.0)`; one `DirectionalLight(0xdfe6ff, 1.25)` from `(-5, 9, 4)`, the moon, the **only shadow caster**; one `PointLight(0xff8a3a, 1.2, 9, 2)` at the witch fire, no shadow, static.
- **Shadows:** `PCFSoftShadowMap`, map 1024x1024, orthographic shadow camera fitted to the board (`±3.4`, near 2, far 22), `bias -0.0015`. Floors, pumpkins and witches cast; the board plate, floors and the hill receive. Shadows start **on**. The scene measures its first 12 rendered frames (after the first two): if their median is above 22 ms it turns shadow maps off for the session (the blob shadows remain) and, if the median is above 30 ms, also sets the pixel ratio to 1. The decision is stored in `sessionStorage['towers.gfx']`. `?gfx=low` forces the low setting, `?gfx=high` forces shadows.
- **Renderer:** `WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })`, `setPixelRatio(min(devicePixelRatio, 2))`, `outputColorSpace = SRGBColorSpace`, no tone mapping. If the context cannot be created, or `webglcontextlost` fires and is not restored within 2 s, `Board3D` reports the failure and `BoardHost` shows `Board2D` with the toast `noWebgl`.

### 5.4 Camera
`PerspectiveCamera(fov 36, near 0.5, far 120)`, always looking at the target `(0, 0.45, 0)`. Its position is spherical: azimuth `θ` (around Y; 0 = looking from `+z` towards `-z`), polar `φ` (from the vertical: 0° = straight above), distance `r`.

- `fit(aspect)`: the distance at which a sphere of radius 3.75 around the target fills the narrower viewport dimension: `3.75 / sin(min(vfov, hfov) / 2)`, where `hfov = 2 atan(tan(vfov / 2) * aspect)`. At 360x396 this is about 13.4.
- **Limits:** `φ ∈ [6°, 74°]` (never level with or under the board); `r ∈ [0.55 fit, 1.15 fit]`; `θ` is free and wraps.
- **Default view** (`resetView`): `θ = 0` for viewer 0, `180°` for viewer 1 (each player sees their own row nearest); `φ = 50°`; `r = fit`. In hot-seat the viewer is always seat 0 and the camera does not turn between turns: both people look at the same phone.
- **Top view** (`camera: 'top'`): `φ = 0.5°`, `θ` = the default for the viewer, `r = fit`; the level numbers appear; one-finger drag does nothing, pinch still zooms. Switching between the modes animates the camera for 350 ms (ease in-out); leaving top view returns to the last orbit angles.
- A resize (address bar, rotation) recomputes `fit` and keeps `r / fit`.

### 5.5 Gestures
Pointer Events on the canvas, `touch-action: none`, `setPointerCapture`. `platform/viewport.ts` (from quilt) already blocks page zoom and pull-to-refresh on `[data-play-area]`.

| Gesture | Effect |
|---|---|
| one finger, moved more than 10 px (mouse: 4 px) | **orbit**: `θ -= dx * 0.0085`, `φ -= dy * 0.0065` (radians per CSS px), clamped. Once a drag started, this pointer can no longer become a tap. |
| release after an orbit | inertia: the last velocity (averaged over 80 ms) decays by `0.90` per frame, stops below 0.0005 rad/frame or after 500 ms |
| two fingers | **pinch**: `r = r0 * d0 / d`, clamped. No pan, no twist. The first finger's orbit stops when the second lands. |
| one finger down and up within 350 ms, moved less than 10 px, no second finger | **tap** → picking (5.6) → `onTap(cell, exact)` |
| mouse | left drag = orbit, wheel = zoom (`r *= 1 + deltaY * 0.001`), click = tap |

While a cue is playing (5.8) the camera still works; taps are ignored by the game screen (`onBusy`).

### 5.6 Picking: from a tap to a cell
No `Raycaster` against meshes: a far cell at a low angle is a sliver of a few pixels, and a tapered tower is smaller than its cell. Picking is pure math in `scene/pick.ts` (unit-tested without WebGL):

1. **Ray.** From the camera through the tap point (`unproject` with the canvas rect).
2. **Column hit.** Every cell is a **pick column**: an axis-aligned box over the whole cell, `1.0 x 1.0`, from `y = -0.06` up to `TOP[min(level, 3)]` `+ 0.47` if it has a pumpkin, `+ 0.80` if a witch (or a witch ghost) stands on it, and at least `0.10` high. Intersect the ray with all 25 boxes (slab method); the nearest hit wins. This is the *exact* candidate. A witch is picked by her whole column, so tapping her hat picks her cell and not the cell behind it.
3. **Ground fallback.** No column hit: intersect the ray with the plane `y = 0`. If the point lies within the board grown by 0.4 on every side, take the cell under it (clamped to 0..4). This catches taps just beside the mountain.
4. **Actionable assist.** `actionable` = the cells that carry a tappable mark right now (everything but `last`), plus my witches when one can be selected. If the candidate is not actionable (or there is none), project the top centre of every actionable cell (`(x - 2, TOP + 0.02, 2 - y)`) to the screen and take the nearest one within **30 CSS px** of the tap; this result has `exact: false`. So every legal target has an effective hit circle of at least 60 px, however small it is drawn.
5. **Occlusion rule.** If the exact candidate is actionable it always wins. If it is not, and step 4 found a cell, the found cell wins only if its projected centre is nearer to the tap than the projected top centre of the exact candidate; otherwise the tap means the exact cell (and the composer explains why that cell is not possible).

`pick(x, y, cam, model) -> { cell, exact } | null`. The game screen passes `exact` on; the composer treats both alike.

### 5.7 Rendering on demand
There is no permanent `requestAnimationFrame` loop. `scene/loop.ts` holds a `dirty` flag and a set of active tweens:
- `invalidate()` marks the scene dirty and schedules one rAF if none is pending;
- in the frame: step the tweens and the inertia, render once, and schedule the next frame only if a tween or inertia is still running;
- sources of `invalidate()`: a model or camera-mode change, a pointer move that changes the camera, a resize, a cue, `visibilitychange` to visible.
Idle means zero frames: `stats().idle === true` and `stats().frames` stands still (tested). Nothing in the scene animates by itself: the fire and the fog are static; the fire light and one flame-scale wobble are animated only while some other tween runs.

### 5.8 Animation
`scene/tween.ts`: a 40-line tween manager (`tween(ms, ease, onUpdate, onDone)`), no library. With `reducedMotion` every duration is 0 except the camera (150 ms).

| Event | Animation |
|---|---|
| step | 320 ms. Horizontal position eased in-out; height `lerp(y0, y1) + 4h t(1 - t)` with `h = 0.35 + 0.15 * |Δlevel|`; on landing a squash `scaleY 0.85 → 1` over 90 ms. The blob shadow travels on the surface. |
| Broom jump | 460 ms, `h = 0.95`, the witch leans forward 20°. |
| build | 280 ms. The block starts with `scaleY 0.05` at the top of the floor below and grows to its place with `easeOutBack`; the witch who built leans towards it for the first 120 ms. |
| pumpkin | 380 ms. Drops from 1.2 above with a bounce (`easeOutBounce`), the face fades from dark to glowing. |
| Toad (build under herself) | the block grows and the witch rides up with it. |
| Goat's butt | the butting witch lunges 0.22 towards the victim and back (160 ms); the victim hops to the far cell as a step (300 ms). |
| Mole's raze | the top block shrinks to `scaleY 0.05` and is removed (260 ms). |
| web | fades in over 220 ms; when it expires it fades out over 220 ms. |
| winning step | the step, then the witch rises 4 units with two full turns over 1300 ms (ease-in) and disappears (`model.winner`). Then `onBusy(false)` and the result sheet. |
| setup placement | the witch drops in from 0.8 above (240 ms). |

- **Cues.** When `view.seq` changes and `view.last` is a new log entry, the game screen passes `cue = { id: seq, seat, steps: last.steps }` together with the new model. The scene plays the steps in order with 110 ms between them and then shows the model. For my own turn the witch has usually already moved in the preview, so the scene **diffs before it animates**: a step whose result is already displayed is skipped (the build ghosts turn solid over 150 ms instead of rising). If `seq` jumped by more than one (reconnect) or there is no cue, the scene snaps to the model.
- A cue takes at most about 1.6 s. Taps are ignored while it plays; the camera is not.

### 5.9 The component contract (`src/scene/api.ts`, given)
`Board3D` and `Board2D` take the same `BoardProps`: `model` (what to draw), `cue` (what to animate), `camera` (`'orbit' | 'top'`), `reducedMotion`, `onTap`, `onHandle`, `onBusy`. `BoardHandle` gives the debug API and the tests `cellPoint`, `pick`, `camera`, `setCamera`, `resetView`, `stats`. The board knows no rules: marks, ghosts and witch positions are computed by the game screen from the view and the composer (`src/game/boardModel.ts`, pure, tested).

- `model.board` is always the confirmed board. `model.witches` are the confirmed positions with my unconfirmed `move` (and `butt`) steps applied (`afterSteps`). Unconfirmed `build` / `raze` / `web` steps are `ghosts`.
- `marks`: from the composer (4.5), plus two `last` marks for the opponent's last turn (the cell they moved to and the cell they built on) while I have not started composing.

### 5.10 `Board2D`: the flat fallback
A DOM grid of 25 buttons (`cell-<c>`), each showing the level as stacked bars and a digit, the pumpkin, a witch token in the seat colour, the mark as a coloured ring, ghosts at 50% opacity, the web as a pattern. Rows are ordered so that the viewer's row is at the bottom. It is used when WebGL is not available, with `?flat` (tests, very old phones), and it is what WS1 builds the game against before the 3D scene exists. Its `BoardHandle` has `kind: 'flat'`; `cellPoint` returns the button centre.

In 3D mode the same 25 buttons exist as a visually hidden list (`aria-label` from `cellAria`) so that a screen reader and the keyboard can play; they call the same `onTap`.

### 5.11 Performance budget
Target: 60 fps while orbiting on a mid-range Android (Pixel 4a class), never below 30.
- at most **4,500 triangles** and **45 draw calls** on a full board (measured through `renderer.info`, shown by `stats()`; a unit test builds the scene objects without a renderer and counts triangles);
- shadow map 1024, one caster light. three.js redraws the shadow map with every rendered frame; with rendering on demand that is fine, so `shadowMap.autoUpdate` stays true;
- textures: all from canvas, created once, total at most 2.5 MB of pixels (one 1024x1024, one 1024x512, the rest 128 or 64); `generateMipmaps` on, `anisotropy` 4 for the board plate;
- no per-frame allocation in the frame loop or in `pick` (reuse `Vector3` / `Matrix4` scratch objects);
- instance matrices are rewritten only when the model changes;
- the JS chunk with three.js must stay under 200 kB gzip (tree-shaken named imports; check in the build output);
- everything is disposed on unmount (geometries, materials, textures, renderer) and the canvas is removed: going back to the Title and into a new game ten times must not grow the number of WebGL contexts.

## 6. State model and engine

Types in `src/shared/types.ts` (given). The essentials:

- `GameState`: `phase: 'pick' | 'setup' | 'play' | 'done'`, `opts.powers`, `board[25]` (0..3, 4 = pumpkin), `witches[seat][i]` (cell or -1), `powers[seat]`, `charges[seat]`, `web[seat]`, `offer`, `first`, `turn`, `turnNo`, `log: TurnRecord[]`, `seq`, `winner`, `endReason`, `again`, `nextPowers`, timestamps.
- `Intent`: `pick`, `place`, `turn { steps }`, `resign`, `again`, `mode`.
- `applyIntent(state, seat, intent, now) -> { ok, state } | { ok: false, error }`, never mutates. Checks in this order:
  1. `again` / `mode`: `bad_phase` unless `done`. Two `again` votes start the next game (`newGame` with a seed derived from the old one, `first` = the loser, `powers` = `nextPowers`).
  2. `resign`: `bad_phase` unless `play`. Either seat, any time.
  3. anything else in `done`: `bad_phase`; then `not_your_turn`.
  4. `pick`: `bad_phase` unless `pick`; `not_on_offer`.
  5. `place`: `bad_phase` unless `setup`; `bad_cell`.
  6. `turn`: `bad_phase` unless `play`; `illegal_turn` if the steps are malformed or not one of `genTurns`.
  After a turn: a winning turn ends the game (`climb`); otherwise the turn passes and, if the next player has no legal turn, the game ends (`stuck`, the mover wins).
- `TurnRecord { n, seat, steps: StepDone[], win, charm }`: one log line; `StepDone` carries cells and levels for the log text and the animation (`place`, `move` with `fromLevel` / `toLevel` / `jump`, `build` with the new `level` and `self` / `far`, `butt`, `raze`, `web`).
- `viewFor(state, seat)`: nothing is hidden, so the view is the state plus `you`, `yourTurn`, `last` (the newest log entry) and `result`. The client rebuilds everything else with the same pure engine: `legalTurns(view)`, `turnOptions`, `afterSteps` all accept a `GameView`.
- `core.ts` is the single home of the move rules. It works on a mutable `Pos` with `play` / `undo` and encodes a turn as one integer (three 9-bit steps, a win bit, a charm bit), which is what makes the search fast. Never re-implement a rule in the UI: ask `turnOptions`.

## 7. Wire protocol, hub, persistence

`src/shared/wire.ts` (given). JSON text frames over WebSocket at `/ws`. Identical to quilt except: `app: 'towers-hub'`; `create` carries `powers: boolean`; `rooms` entries and `RoomView` carry `powers`.

Room rules: exactly quilt's (`server/rooms.ts`), with these points:
- `create`: new room with its `powers` flag, the creator takes seat 0. The first free room gets the home code `1111` (`--code` to change, `--code off` to disable); others get a random 4-letter code.
- `join`: takes the empty seat; if both are taken, takes over a seat whose socket is disconnected (lowest index, new token); both connected → `room_full`.
- The game is created the first time both seats are filled: `newGame(seed, { powers: room.powers, now })` with `seed = randomBytes(4).readUInt32LE(0)` (injectable for tests). It is never recreated by a later join. A rematch happens inside `applyIntent`.
- `intent`: strict `parseIntent` first (exact keys per intent type; `power` one of the ten ids; `c` an integer 0..24; `steps` an array of 1..3 objects with exactly `k`, `w`, `c`; `on` / `powers` booleans; anything else → `bad_frame`), then `applyIntent(game, seat, intent, now)`. On success both seats get a `state` frame with their own `viewFor`.
- `leave`, ping/pong, rate limit, idle expiry (24 h), max 20 rooms: as quilt.

Hub: copy quilt's `server/hub.ts`, `rooms.ts`, `parse.ts`, `store.ts`, `static.ts`, `lanInfo.ts`, `qrcode-terminal.d.ts`, `testkit.ts` and their tests, and adapt.
- Default port **5241** (`HUB_PORT`); `PORT` env and `--port`; the same flags: `--port --host --dist --data --no-static --no-qr --no-save --code`.
- Persistence: `.rooms/<CODE>.json`, atomic write, debounced 200 ms, flushed on close: `{ v: 1, code, powers, seats, game: GameState | null, savedAt }`. On start every valid, fresh file is restored. `plausibleGame`: `v === 1`; a known phase; `board` is 25 integers 0..4; `witches` is 2x2 integers -1..24, the placed ones distinct; `powers` are known ids or null; `charges` and `web` are pairs of integers; `log` is an array; `viewFor` does not throw for either seat, and in `play` `legalTurns` does not throw. Anything else is skipped, never fatal.
- Reconnect: `{ code, token }` in `localStorage` `towers.session`; backoff and `rejoin` as quilt. A hub restart is the same path.
- The hub has no bot.

## 8. Bots (`src/ai/search.ts`, `src/ai/bot.ts`, given)

`chooseIntent(state, seat, level, { rnd?, params?, rules? })` returns one legal intent for the seat to move in `pick`, `setup` or `play`. Deterministic: the default `rnd` is seeded from `state.seed`, `state.seq` and the seat.

- **Search.** Negamax with alpha-beta over whole turns, iterative deepening from depth 2 to `depth` plies, stopped by a node budget (the last finished depth counts). Children are ordered by the static value after the turn; the last ply evaluates its children statically. A position where the side to move can step onto a third floor is scored as a near-win at the leaves, so threats are seen one ply deeper than the nominal depth.
- **Evaluation** (for one side, the difference is the score): height of each witch (0 / 40 / 110), mobility (5 per reachable neighbour, -150 for a witch that cannot step), a reachable higher neighbour (8 x its level; 70 if it is a third floor), closeness to the centre (3 per ring), +25 for an unspent charm, +15 for the move.
- **greedy («Кума Химка»):** depth 1: takes a win, otherwise the turn with the best static value, which already avoids handing over an immediate climb. Root noise 12 points: among turns that close to the best it picks at random, so it is beatable and varied.
- **strong («Баба Явдоха»):** depth 5 with a budget of 300,000 positions (`BOT.strong`), root noise 3 points so that it does not repeat itself. On the dev machine a turn takes 30-40 ms on average and 0.2 s at worst; expect four times that on a phone, which is why it runs in a worker.
- **Setup:** both prefer the centre; the strong one keeps its witches apart and near the opponent's. **Pick:** greedy at random, strong by `PowerDef.rating`.
- Strength and cost: `BALANCE.md` 2 and 6.

**Where it runs.** Only in the browser (`LocalSession`, mode `bot`). `src/ai/botWorker.ts` (WS1) is a module worker: it receives `{ id, state, seat, level }` and posts `{ id, intent }`. `LocalSession` creates it with `new Worker(new URL('../ai/botWorker.ts', import.meta.url), { type: 'module' })`; if `Worker` is missing or throws (tests, old browsers) it calls `chooseIntent` directly after a `setTimeout(0)`. The bot's answer is shown no sooner than 700 ms after its turn started (so the opponent's turn animation can finish) and `Snapshot.botThinking` is true meanwhile.

## 9. Client

React 18 + zustand, structure as quilt:

```
src/main.tsx, src/App.tsx
src/shared/      types.ts, wire.ts, session.ts, constants.ts            (given)
src/content/     powers.ts, uk.ts                                        (given)
src/engine/      core.ts, engine.ts (+ test)                             (given; WS1 adds tests)
src/ai/          search.ts, bot.ts (given), botWorker.ts                 WS1
src/scene/       api.ts (given); Board3D.tsx, world.ts, layout.ts, textures.ts, witches.ts,
                 marks.ts, camera.ts, gestures.ts, pick.ts, loop.ts, tween.ts, animate.ts (+ tests)   WS2
src/session/     socket.ts, onlineSession.ts, fakeSocket.ts, localSession.ts (+ tests)   WS1
src/state/       store.ts, profile.ts                                    WS1
src/game/        sessionHost.ts, composer.ts, boardModel.ts, debugApi.ts (+ tests)       WS1
                 logText.ts, lastTurn.ts (+ tests)                       WS3
src/platform/    wakeLock.ts, viewport.ts, haptics.ts                    WS1 (copied)
src/ui/screens/  TitleScreen, LobbyScreen, GameScreen, PickScreen (minimal)   WS1, then WS3
src/ui/components/ BoardHost, Board2D, Header, ActionBar, Sheet, Toasts, ConnectionBanner, Icons   WS1
                 ResultSheet (minimal)                                   WS1, then WS3
                 CharmChip, CharmCard, CharmSheet, LogSheet, Ticker, HowToSheet, MenuSheet, FloatButtons   WS3
src/styles/      tokens.css, base.css, game.css (WS1); sheets.css, pick.css (WS3)
server/          hub.ts, rooms.ts, parse.ts, store.ts, static.ts, lanInfo.ts, testkit.ts (+ tests)   WS1
e2e/             helpers.ts, flat.spec.ts (WS1); scene.spec.ts (WS2); the rest (WS3)
```

### 9.1 Session (`src/shared/session.ts`, given)
`Snapshot` carries `mode`, `botLevel`, `botThinking`, `seat`, `names`, `connected`, `powers`, `rooms`, `view`, `lastError`. The UI talks only to `Session`.
- **`onlineSession.ts`:** quilt's, adapted: `create(name, powers)`, saved `{ code, token }` in `towers.session`, `debugCut`.
- **`localSession.ts`:** `createLocalSession({ mode: 'bot' | 'hotseat', level?, powers?, seed?, first?, storage?, now?, botDelay?, think? })`.
  - Runs the engine in the browser. `create(name, powers)` starts `newGame(seed ?? random, { powers })` or resumes the saved one. Saved after every accepted intent in `localStorage` `towers.local`: `{ v: 1, mode, level, name, state }`; a save with another `v` or one that fails `plausibleGame` (shared helper in `src/engine/plausible.ts`, written by WS1 and used by the hub store too) is dropped.
  - `mode: 'bot'`: the human is seat 0, the bot seat 1; `names = [name, UK.botNameGreedy | UK.botNameStrong]`. Whenever `phase` is `pick`, `setup` or `play` and `turn === 1`, it asks `think(state, 1, level)` (the worker, 8) and applies the answer. In `done` the bot votes `again` as soon as the human does and never touches `mode`.
  - `mode: 'hotseat'`: `names = UK.hotseatNames`; after every accepted intent `seat = state.turn` in `pick`, `setup` and `play`, so the view always belongs to the player to move; `setSeat` exists for the debug API. In `done` one `again` restarts.
  - `leave()` keeps the save; starting a new local game from the Title overwrites it.

### 9.2 Debug API (`?debug`, `window.__towers`)
```ts
interface TowersDebug {
  state(): Snapshot;
  view(): GameView | null;
  send(intent: Intent): Promise<void>;             // resolves on the next snapshot of this client (state or rejection), 3 s timeout
  auto(level?: BotLevel): Promise<Intent | null>;  // if it is my turn: plays one bot intent for my seat (default 'greedy') and returns it
  autoPlay(level?: BotLevel): Promise<number>;     // repeats auto() while it is my turn or the game is local, until 'done'; returns the count
  turn: {
    state(): Composer; options(): TurnOptions;
    tap(cell: Cell): void; undo(): void; charm(on: boolean): void; confirm(): void;
  };
  scene: {
    kind(): '3d' | 'flat' | null; busy(): boolean;
    cellPoint(cell: Cell): { x: number; y: number } | null;
    pick(x: number, y: number): { cell: Cell; exact: boolean } | null;
    camera(): CameraState; setCamera(c: Partial<CameraState>): void; resetView(): void;
    stats(): SceneStats;
  };
  local: {
    start(mode: 'bot' | 'hotseat', o?: { level?: BotLevel; seed?: number; powers?: boolean; first?: Seat }): Promise<void>;
    load(state: GameState): Promise<void>;         // replaces the local game's state (tests build positions with it)
    seat(seat: Seat): void;
  };
  net: { cut(ms: number): void };
}
```
`auto` uses `chooseIntent` on a state rebuilt from the view (`GameView` → `GameState` is a field copy; `stateFromView` in `debugApi.ts`). URL shortcuts as quilt: `?bot=greedy|strong`, `?hotseat`, plus `&charms=1`, `&seed=N`, `?flat`, `?gfx=low|high`.

### 9.3 Toasts from `view.last` (`src/game/lastTurn.ts`, pure, tested)
When `next.seq !== prev.seq`:
- the other seat's turn used a charm: `toastCharmUsed`;
- it became my turn (it was not before): `toastYourTurn` and `navigator.vibrate(30)`;
- after the opponent's turn the opponent could step onto a third floor next turn (`canClimbNow(posOf(view), opponent)` from `search.ts`, evaluated as if they were to move): `toastThreat`. Online and bot mode only, not in hot-seat.
One toast at a time, over the header (as quilt's final version).

### 9.4 Log text (`src/game/logText.ts`, pure, tested)
`logText(record, names) -> string`: `fmt(UK.logLine, { n, name, what })`, where `what` joins the steps with `logSep`:
- `place` → `logPlace`;
- `move` → `logJump` if `jump`, else `logMoveUp` / `logMoveDown` / `logMove` by level change;
- `build` → `logPumpkin` if `level === 4`, `logFloorSelf` if `self`, else `logFloor` with `logLevels[level - 1]`;
- `butt` → `logButt`; `raze` → `logRaze`; `web` → `logWeb`;
- `win` → `logWin` appended after a space.
Cells through `cellName`. Example: `12. Андрій: Б2 → В3 ↑, другий поверх на Г4`.

### 9.5 Look
Night, basalt, fog, witch fire: the same dark family as `swamp/` and `quilt/`, colder and stonier. CSS and inline SVG only for the 2D UI, no image files, no CDN. Fonts through `@fontsource`: **Amatic SC 700** for display (title, charm names, the turn chip) and **Alegreya 400/700** for text; import only the `cyrillic` and `latin` subsets.

```css
:root {
  --bg-0: #0d0f1c; --bg-1: #151a2e; --bg-2: #20263f;      /* night, panels, raised */
  --line: #333b5c;
  --text: #ece7d8; --text-soft: #aab0cc;                  /* 14.6:1 and 8.1:1 on --bg-1 */
  --gold: #f3d27a;                                        /* seat 0, confirm, build marks */
  --lilac: #b79cf5;                                       /* seat 1, charms */
  --ok: #7fd1a3; --bad: #ff6b57;                          /* move marks, errors */
  --pumpkin: #e07b1a; --fire: #ff8a3a;
  --stone-1: #3f4358; --stone-2: #666c88; --stone-3: #9da3c2;
  --font-display: 'Amatic SC', cursive; --font-body: 'Alegreya', serif;
  --safe-t: env(safe-area-inset-top, 0px); --safe-b: env(safe-area-inset-bottom, 0px);
  --ease: cubic-bezier(.2, .8, .2, 1);
}
```
- **Title art** (inline SVG): the bald hill in silhouette, a three-floor tower with a glowing pumpkin, a witch on a broom across a big moon, fog bands (CSS gradients).
- **Panels:** `--bg-2`, 12 px radius, 1 px `--line`. The header and the bottom block are solid `--bg-1` so the 3D canvas has clean edges.
- **Icons** (inline SVG, `Icons.tsx`): reset view, top view, side view, log, menu, undo, check, hat (witch), pumpkin, and one per charm: broom, cat, toad, goat, spider, raven, imp, mole, hen, poker. No emoji in the UI.
- **Motion:** sheets 200 ms, toasts 150 ms; everything off under `prefers-reduced-motion` except state changes (and `reducedMotion` is passed to the board).
- **Haptics:** `vibrate(8)` on an accepted tap of the composer, `vibrate(30)` on my turn, `[40, 60, 40]` on a win (guarded, as quilt).
- **Viewport:** copy `platform/viewport.ts` and `wakeLock.ts` from quilt (no page zoom, no pull-to-refresh on `[data-play-area]`, screen stays on during a game).

## 10. Project setup

- `package.json` (given): scripts `dev`, `build`, `preview`, `typecheck`, `test`, `test:e2e`, `sim`, `hub`, `lan`. Every script is a plain command chain with `&&` only, so it works from PowerShell. No env-var prefixes, no shell globs, no `rm`.
- Ports: hub **5241**, vite dev **5243** (proxy `/ws` → `ws://localhost:5241`), preview **4243**, e2e **4245** (`E2E_PORT`).
- Dependencies (given, locked): quilt's set plus `three@0.170.0` and `@types/three@0.170.0`. Do not add dependencies without a line in `DEVIATIONS.md`.
- `vite.config.ts` (given): `worker.format: 'es'` for the bot worker.
- `playwright.config.ts` (WS1): quilt's file; `E2E_PORT` default 4245; data dir `.rooms-e2e`; projects `desktop` (1280x800, not `@small`), `small` (360x640, mobile, touch, `@small` only), `portrait` (Pixel 7, `@portrait` only); `webServer.command`: `node -e "require('fs').rmSync('.rooms-e2e',{recursive:true,force:true})" && npx vite build && npx tsx server/hub.ts --port ${PORT} --host 127.0.0.1 --no-qr --data .rooms-e2e`. Chromium launch args `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist` so that WebGL works headless.
- `package-lock.json` is committed; the owner runs `npm ci`.
- Launcher (WS3): add `{ id: 'towers', dir: 'towers', name: 'Лиса гора', port: 5241, kind: 'hub' }` to `GAMES` in `hub/launch.mjs`.
- Windows run: `cd $HOME\YearPercentageBot`, `git pull`, `cd towers`, `npm ci`, `npm run lan`; phones open `http://<laptop-ip>:5241/`.

## 11. Test plan

### 11.1 Unit (vitest, `src/**/*.test.ts`, node environment)
- `engine.test.ts` (given, WS1 extends): setup order and errors; the step rules (one up, any down, no pumpkin, no witch); the build rules; the pumpkin on three floors; win by a step up, not by being butted up; `stuck`; resign; rematch (loser first, `game + 1`, `nextPowers`); `mode` clears the votes; every error code in the order of section 6; the input is never mutated; `turnOptions` along a turn; `play` / `undo` round trips for every charm.
- `charms.test.ts` (WS1): one block per charm with a hand-built position: what it allows, what it does not (table 3.3 line by line: the Broom needs a witch to jump and a free landing cell no higher than her own; the Cat's second step replaces the build and is not up and not back; the Toad works only from the ground; the Goat butts only along a row or a column, its victim needs a free cell behind, the butt replaces the build, and a witch butted onto a third floor does not win; the web replaces the build, never covers a third floor, blocks the step but not a build, and lasts one turn; the Raven's far build makes at most a second floor; the Imp builds first and then steps level or down; the Mole never takes a pumpkin or a floor under a witch; the Brood hen builds without stepping, also when she could not step; the Poker reaches exactly two cells in a straight line and never places a pumpkin); the charm is spent once; `charm` flags in `turnOptions`.
- `bot.test.ts` (WS1): both levels return only legal intents along 30 seeded games with and without charms; deterministic; take a win; block a climb; strong beats greedy in at least 85 of 100 seeded base games at `depth 3` (the sim says 99%); `chooseIntent` works on a state rebuilt from a view.
- `composer.test.ts`, `boardModel.test.ts` (WS1): the flows of 4.5 and 4.6 as event scripts: select, reselect, step, build, undo at every stage, auto-select of the only witch, confirm intents, the charm switch for four charms (Cat, Spider, Imp, Brood hen), reset on a new `seq`, the explaining toasts; the board model's witches, marks and ghosts for each stage.
- `localSession.test.ts` (WS1): bot mode plays to `done` with `botDelay: 0` and a synchronous `think`; pick and setup by the bot; hot seat follows the turn through pick, setup and play; save and resume; a damaged save is dropped.
- `scene/*.test.ts` (WS2, no WebGL): `pick.ts` (a ray straight down hits the cell under it for all 25 cells; at `φ = 74°` a tap on a witch's hat picks her cell, not the one behind; the ground fallback; the 30 px assist picks the nearest actionable cell; the occlusion rule); `camera.ts` (clamps, `fit` for 360x396 and 412x700, default azimuth per viewer, top view); `layout.ts` (`TOP`, cell ↔ world); `tween.ts`; `animate.ts` (the diff: steps already displayed are skipped; a seq jump snaps); a triangle count of the full-board scene under the budget.
- `logText.test.ts`, `lastTurn.test.ts` (WS3): every step kind and the example of 9.4; the toast rules of 9.3.
- `uk.test.ts` (WS3): `plural` for 0, 1, 2, 5, 11, 12, 21, 22, 25, 101; `cellName` for 0, 7, 24; every `IntentError` and `RoomError` has a text; every charm has a name, `short`, `rule`, `hint`.

### 11.2 Hub (vitest, `server/*.test.ts`, fake sockets; WS1)
Adapted from quilt: create/join/rejoin/leave, home code 1111, the `powers` flag in `rooms` and `RoomView`, `room_full`, takeover of a disconnected seat, each seat gets its own `you`, strict `parseFrame` / `parseIntent` (a fourth step, a float cell, an unknown charm, extra keys → `bad_frame`), rate limit; `store` / `restore`: save, atomic write, a game restored mid-way has identical views, corrupt and implausible files are skipped; `static`, `lanInfo`. One test plays a whole game with charms over a real hub (`startHub({ port: 0 })`) with two sockets driven by `chooseIntent`, kills the hub half-way, restarts it on the same data dir and finishes the game.

### 11.3 End-to-end (Playwright)
`e2e/helpers.ts` (WS1): `openPhone(browser, name, query?)`, `dbg(page, fn)`, `seatTwo()`, `tapCell(page, c)` (uses `__towers.scene.cellPoint` and a real `page.touchscreen.tap` / `mouse.click`, so it works for both board kinds).
- `flat.spec.ts` (WS1): `/?debug&flat`: a hot-seat game from the Title by taps: both setups, three full turns each with undo once, then `local.load` a position one step from a win and win it by taps; the result sheet shows.
- `happy.spec.ts` (WS3): two contexts, 3D board; create with charms + join through the room list; both pick by taps; setup by taps; the first two turns each by real taps on the canvas (`tapCell`); the rest with `__towers.auto()` on whichever page has the turn; both pages show the same winner; the log sheet has as many lines as `view.log`; `again` on both starts game 1 with the loser first.
- `scene.spec.ts` (WS2) `@small`: the board is `3d`; `stats().idle` becomes true and `frames` stands still for 1 s; a one-finger drag of 120 px changes the azimuth and nothing is tapped; a vertical drag cannot push `polar` outside 6°..74°; a pinch (CDP `Input.dispatchTouchEvent` with two points) changes `distance` within its limits; `btn-view-top` goes to top view and back; `btn-view-reset` restores the default; with the camera at `polar 74°` and at five azimuths, `pick(cellPoint(c))` returns `c` for all 25 cells; a tap 20 px beside a marked far cell still selects it; `drawCalls <= 45`, `triangles <= 4500`; after a build the scene goes idle again.
- `charm.spec.ts` (WS3): `local.load` positions for the Cat (step, switch on, second step), the Spider (step, switch on, web, confirm; then the other seat cannot step there) and the Brood hen (switch on, build without a step); the chip turns to spent.
- `bot.spec.ts` (WS3): `/?debug`, start a bot game from the Title by tap, play two turns by taps, `autoPlay()` to the result; the page stays responsive while the bot thinks (`botThinking` flips, the canvas answers a drag).
- `reconnect.spec.ts` (WS3): mid-game `net.cut(3000)` → banner → same state; page reload → same seat and state; a half-composed turn survives the cut.
- `layout.spec.ts` (WS3) `@small` and `@portrait`: Title, Lobby, Pick, Game (idle, composing, their turn, log, charm sheet, how-to, menu, result): `scrollWidth <= innerWidth`; at 360x560 the game screen has no vertical scroll, `btn-confirm` is fully visible and the board is at least 360x380; every visible `button`, `[role=button]`, `input` is at least 44x44.
Do not run `playwright install`. If the browsers are missing, say so and rely on unit and hub tests plus a manual two-window run.

## 12. Workstreams

Three streams. **WS1 lands first** (the scaffold: everything except the 3D scene and the secondary screens, playable on the flat board). **WS2 and WS3 then run in parallel** on disjoint files. Nobody edits the given files (`powers.ts`, `uk.ts`, `types.ts`, `wire.ts`, `session.ts`, `api.ts`, `core.ts`); see the note at the top.

### WS1. Scaffold: hub, sessions, composer, flat board
Owns: `server/**`; `src/session/**`; `src/ui/screens/PickScreen.tsx` and `src/ui/components/ResultSheet.tsx` (minimal versions); `src/state/**`; `src/platform/**`; `src/ai/botWorker.ts`, `src/ai/bot.test.ts`; `src/engine/plausible.ts`, `src/engine/charms.test.ts` and additions to `engine.test.ts`; `src/game/sessionHost.ts`, `composer.ts`, `boardModel.ts`, `debugApi.ts` and their tests; `src/main.tsx`, `src/App.tsx`; `src/ui/screens/TitleScreen.tsx`, `LobbyScreen.tsx`, `GameScreen.tsx`; `src/ui/components/BoardHost.tsx`, `Board2D.tsx`, `Header.tsx`, `ActionBar.tsx`, `Sheet.tsx`, `Toasts.tsx`, `ConnectionBanner.tsx`, `Icons.tsx`; `src/styles/tokens.css`, `base.css`, `game.css`; `src/scene/Board3D.tsx` as a three-line stub that renders `Board2D` (WS2 replaces it); `playwright.config.ts`, `e2e/helpers.ts`, `e2e/flat.spec.ts`.
In this stream the Pick phase is a plain list of three buttons (`src/ui/screens/PickScreen.tsx`, minimal) and the result a plain panel with `btn-again` and `btn-title` (`ResultSheet.tsx`, minimal); the two view buttons (`btn-view-reset`, `btn-view-top`) and a bare `btn-leave` sit on the game screen; log, charm, how-to and menu sheets are not needed yet. `store.ts` keeps the UI state the later streams need: `cameraMode`, `boardHandle`, `boardBusy`, `sheet`, `toasts`, `composer`.
Done when:
- `npm ci`, `npm run typecheck`, `npm test`, `npm run build` pass; the tests of 11.1 owned by WS1 and all of 11.2 exist and pass;
- `npm run hub` starts on 5241 and prints the banner with the code 1111; the two-socket whole-game test with a hub restart passes;
- with `npm run lan`, two browser windows play a whole game on the flat board, with and without charms: Title → Lobby → Pick → setup → turns with undo and confirm → result → rematch;
- a bot game (both levels, the bot in a worker) and a hot-seat game are playable from the Title;
- `BoardHost` lazy-loads `scene/Board3D` and falls back to `Board2D` on an error, on `?flat`, and when the board reports that WebGL is gone;
- `window.__towers` works except `scene.*` beyond what `Board2D`'s handle gives; `e2e/flat.spec.ts` passes or is reported as not runnable for lack of browsers;
- test ids of 4.1, 4.2, 4.4 exist; every string comes from `uk.ts` or `powers.ts`.

### WS2. The 3D board
Owns: `src/scene/**` except `api.ts`; `e2e/scene.spec.ts`; `docs/screens/scene-*.png`. Touches nothing else (it may add one line to `DEVIATIONS.md`). Develops against `/?debug&hotseat` and `local.load`.
Done when:
- `Board3D` implements `BoardProps` and `BoardHandle` exactly as section 5: objects, materials, lights, the camera limits, the gestures, picking, rendering on demand, every animation of 5.8, the quality fallback, the WebGL-failure report, disposal;
- the unit tests of 11.1 for the scene exist and pass; `scene.spec.ts` passes (or is reported as not runnable for lack of browsers, with the same checks done by hand through `__towers.scene` and written down);
- at 360x640 with touch emulation: orbit, pinch, reset, top view; every cell can be tapped from the default view, from `polar 74°` and from the top view; a full board (25 towers, 4 witches, marks) stays within 4,500 triangles and 45 draw calls;
- measured on a real phone if one is at hand, otherwise with Chrome's 4x CPU throttle: orbiting stays at 30 fps or better and the scene idles at 0 fps; the numbers are written into `DEVIATIONS.md`;
- the three.js chunk is under 200 kB gzip; `npm run typecheck`, `npm test`, `npm run build` pass.

### WS3. Screens, sheets, e2e, launcher, README
Owns (new files): `src/ui/components/CharmChip.tsx`, `CharmCard.tsx`, `CharmSheet.tsx`, `LogSheet.tsx`, `Ticker.tsx`, `HowToSheet.tsx`, `MenuSheet.tsx`, `FloatButtons.tsx`; `src/game/logText.ts`, `lastTurn.ts` and their tests; `src/content/uk.test.ts`; `src/styles/sheets.css`, `pick.css`; the title art; `e2e/**` except `helpers.ts`, `flat.spec.ts`, `scene.spec.ts`; `README.md`; `docs/DEVIATIONS.md`; `docs/screens/**` except `scene-*`; the one-line change in `hub/launch.mjs`. From the moment WS1 is merged, WS3 also owns everything in `src/ui/**` except `BoardHost.tsx` and `Board2D.tsx` (it rewrites the minimal `PickScreen.tsx` and `ResultSheet.tsx`, wires its components into `GameScreen.tsx`, polishes `Header`, `ActionBar`, `TitleScreen`, `Icons`) and `src/styles/**`, and may fix bugs anywhere in `towers/` outside `src/scene/**`.
Done when:
- every screen and sheet of section 4 exists with its test ids (`pick-screen`, `card-<id>`, `btn-pick-<id>`, `chip-charm-<seat>`, `btn-view-reset`, `btn-view-top`, `btn-log`, `btn-menu`, `log-sheet`, `charm-sheet`, `howto-sheet`, `menu-sheet`, `btn-resign`, `btn-leave`, `result-sheet`, `switch-next-charms`, `btn-again`, `btn-show-board`, `btn-title`, `ticker`, `toast`);
- toasts, haptics, the ticker and the log follow 9.3 and 9.4; the look follows 9.5; no horizontal scroll anywhere and no vertical scroll on the game screen at 360x560;
- after WS2 is merged: `npm run test:e2e` passes, or is reported as not runnable for lack of browsers together with a written manual two-window check on the 3D board;
- `npm run lan` serves the game on 5241 and two browser windows finish a game with charms, including one hub restart and one page reload in the middle;
- `node hub/launch.mjs --only towers` (from the repo root) starts it and the picker lists «Лиса гора»;
- `README.md`: Ukrainian part first (how to start on Windows, how to join, the rules in ten lines, the charms, the two bots, how to turn the mountain), a short English dev section (scripts, ports, `?debug`, `?flat`, `?gfx`, `npm run sim`);
- screenshots of every screen at 360x640 are in `docs/screens/`;
- `npm run typecheck`, `npm test`, `npm run build` pass.

## 13. Decisions that are closed

- Two players only. No spectators, no accounts, no sound, no chat, no timer. Nothing leaves the LAN.
- No ready step: the game starts when the second player sits down.
- Pieces are unlimited (2.1). Setup alternates one witch at a time, the first player first (2.2).
- A turn is one intent, sent only after «Готово». The opponent does not see a turn in progress. There is no take-back after «Готово».
- Charms: off by default; three on the table, the second player picks first; each works once per game; the ten in 3.3 with exactly those limits.
- The pumpkin replaces the dome; the witches wear pointed hats; nothing in the look is Greek, white-and-blue or classical.
- The 3D board is the default; the flat board is a fallback and a test tool, not a setting on the Title. Top view is a camera mode of the 3D board.
- No `OrbitControls`, no physics, no model or image files, no post-processing.
- The camera never moves by itself during play (no auto-rotate, no follow, no flip in hot-seat).
- The bot runs in the browser only, in a worker; there is no bot seat on the hub.
- In a rematch the loser moves first.
- The player is addressed neutrally in the copy («суперник», «той, хто»); the fiction calls the pieces witches.
