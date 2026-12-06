# «Тринадцятий удар» — build plan

A co-operative detective across time for two phones and one laptop hub. One handcrafted case, about 30 minutes (40 at most).
The full case (spoilers) is in `docs/CASE.md`; the same content as data is `src/content/case.json`. **Builders do not write or edit case text or UI copy**: `case.json` and `src/content/uk.ts` are final. If something in them looks wrong, report it in `docs/DEVIATIONS.md` instead of rewording.

Already in the repo (written with this plan, treat as given):

| File | What |
|---|---|
| `src/content/case.json` | the case: nodes (cards and documents), the clock, gates, the card index, questions, hints, scoring, epilogue |
| `src/content/uk.ts` | every UI string, `fmt`, `errorText`, `timeText`, hub banner lines |
| `src/shared/types.ts` | the contract: case types, document blocks, `GameState`, `Intent`, `Note`, `GameView`, `ClockView`, `Result` |
| `scripts/check-case.mjs` | reference solver + case validator; `node scripts/check-case.mjs` must print `case OK` |
| `scripts/case-md.mjs` | regenerates sections 6-13 of `docs/CASE.md` from `case.json` |

References, all in this repo. Copy and adapt their files; never import from them and never modify them.

| For | Copy from |
|---|---|
| hub, rooms, persistence, static server, LAN banner, sessions, reconnect, room code 1111, e2e helpers, `playwright.config.ts` | `pysanky/` (newest), `quilt/` |
| the 3D object: render on demand, gestures, tweens, quality fallback, error boundary to a flat fallback, scene tests | `towers/src/scene/**`, `towers/src/ui/components/BoardHost.tsx` |
| per-seat redaction of a case, the solver, the final and result flow, the solo strip | `detective/` |

The mechanic (one player in the past, one in the present) is a genre. Nothing else is taken from any existing game that uses it: the story, the people, the objects, the puzzles and the look are ours. Builders must not "borrow a nice touch" from such a game either.

---

## 1. Pillars

1. **One object, two times.** Both phones show the same mantel clock, ninety years apart. What the past player does to it (moves the hands, hides a bottle in its drawer) shows on the present player's clock a moment later. This is the moment the game exists for; it must be visible, animated and immediate.
2. **Each time has its own powers.** The past can act but cannot know what came later. The present knows what came later but cannot change anything: its hands are rusted, its signs worn off. Every puzzle needs knowledge or action from both.
3. **Look closely.** Documents open full screen and zoom with two fingers; the line that matters is the smallest one. The clock turns, zooms and answers to taps.
4. **Fair deduction.** Who, when, how, from where and why follow from the texts. The checker proves a unique answer and that neither time alone can name the culprit.
5. **Talking is the channel.** Nothing is typed between the phones except through the shared notebook. The phones never show the partner's finds.
6. **Nobody loses.** No timer. Hints, wrong codes and extra analyses cost score, never the game.
7. **Server-authoritative, redacted.** The hub holds the case. A phone receives the text of a node only after its own side opened it, and never anything of the other time.

## 2. Mechanics (exact)

All numbers come from `case.json`; the values below are the current ones.

### 2.1 Setup
- Two seats. Seat 0 starts as `past` («Ніч 1936»), seat 1 as `present` («Архів 2026»). In phase `brief` either player may `swap` (clears both ready flags). When both are `ready`: phase `play`, `startedAt = now`.
- At start the engine opens the two `auto` nodes (`p_intro`, `a_intro`). The clock stands at `clock.start` = 9:45, `synced = false`.

### 2.2 The world and its flags
The shared world is small: the hands, two drawer latches, what lies in the drawer, compartment B, what the laboratory and the card index have answered. Conditions in the case (`Cond`) are written over **flags**, computed from the state by `flagsOf(state)`:

| Flag | Set when |
|---|---|
| `sync` | `state.synced` (the hands have been moved at least once) |
| `drawer.past`, `drawer.present` | drawer A is unlocked on that side's clock |
| `b` | `state.bOpen` |
| `stash:<item>` | that bottle lies in drawer A right now |
| `lab:<item>` | the laboratory has analysed that bottle |
| `idx:<code>` | the card index has given the card for that number |
| `node:<id>` | the node has been opened |

A `Cond` holds when every `all` flag is set, at least one `any` flag is set (if `any` exists) and no `none` flag is set. A missing `Cond` always holds.

### 2.3 Nodes
- A node (`CaseNode`) is a card (30-75 words) or a document. It belongs to one side and sits at a scene hotspot (`at: 'spot:<id>'`), at a part of the clock (`at: 'part:<id>'`) or nowhere (`at: 'intro'`).
- A node is **available** to its side when its `when` holds and it is not opened. `open` moves it to `opened`. Opening is free. Opened nodes stay readable for the rest of the game.
- Before `sync`, each side has exactly two nodes: the briefing card and the dial. Everything else needs `sync`.
- A document may contain conditional blocks (`when` on a block). The hub resolves them for every view, so a document a player has already opened can change when the world changes («папір змінився»). One document does this: the police note gains a different pencil line while the heart drops lie in the drawer.

### 2.4 The five puzzles

| # | Puzzle | Kind | The present gives | The past gives | Engine check |
|---|---|---|---|---|---|
| 0 | Перевірка зв'язку | tutorial | names any time aloud | sets the hands | `hands` differs from the current value → `synced` |
| 1 | Шухляда А | mechanism | the pressing order by motif (tiny note on the blueprint) | which motif is at which place (motifs are worn off in 2026), then the order by place | 4 `rosette` presses equal `clock.order` = places 4, 1, 3, 2 → `drawer[side]`; each side unlocks its own clock |
| 2 | Що доживе до 2026 року | hidden compartment | sends the find to the laboratory, reads the result | chooses which of three bottles to hide in drawer A | `stash` (past), `lab` (present, needs `drawer.present` and a bottle) |
| 3 | Сховок Б | lock | where B is and that «година О. Л.» opens it (underside, door plate) | the hour, 4:10 (tiny line under the portrait), and sets the hands | `hands` equals `clock.target` → `bOpen` (latched for good) |
| 4 | Знаки магістра | cipher | the ciphered numbers (letter from B) and the rule (door plate) | the sign on every hour (the ring survives only in 1936) | `index` with 1408, 2175 or 2693 |
| 5 | Номер на пляшечці (optional) | lock | the card index | the true number from the 1936 prescription book (the label lies) | `index` with 1187 |

Exact rules:
- **Hands** (`hands`, past only): `h` 1..12, `m` a multiple of 5 in 0..55. The same value as now: `same`. Otherwise the hands move, `synced = true`; if they equal the target and `bOpen` is false, `bOpen = true` and the past gets the note `click`.
- **Rosettes** (`rosette`, either side on its own clock, needs `sync`): appends the place 0..3 to `rosettes[side]`. On the fourth press: equal to `clock.order` → `drawer[side] = true`, note `drawer`; otherwise `wrongSeq += 1`, note `seq_wrong`. Either way the buffer is cleared. No feedback before the fourth press. Presses after the drawer is unlocked: `already_done`.
- **Stash** (`stash`, past only, needs `drawer.past`): `item` is one of `items[].id` or `null`. One bottle fits; putting another returns the first to the tray. The same value: `same`. Free, unlimited.
- **Laboratory** (`lab`, present only): needs `drawer.present` (`locked`), a bottle in the drawer (`empty`) and that bottle not analysed yet (`already_done`). Appends to `labs`; the report node becomes available. The first analysis is free, each later one costs 2 points (at most 4 in total).
- **Card index** (`index`, present only, needs `sync`): `code` is exactly 4 digits (`bad_value`). Already in `found` or `tried`: `already_tried`, free. A code in `index.codes`: appended to `found`, note `code_found`. Otherwise appended to `tried`, note `code_wrong`, and it costs 1 point.
- Wrong codes and wrong rosette sequences share one penalty: 1 point each, at most 8 in total.

### 2.5 Notebook (shared)
- Every opened node has one pre-written line (`node.pin`). Its owner may pin or unpin it. Pinned lines of both sides are visible to both. This is the one deliberate leak across the times, and always the player's choice.
- The four suspects are listed for both from the start. Either player may mark a suspect: 0 none, 1 «підозра», 2 «поза підозрою». Marks are shared.
- Hints that were taken are listed for both.

### 2.6 Hints
- Either player may take a hint in phase `play`; it is shown to both.
- Milestones are ordered (`case.milestones`). A milestone is **done** when its `done` condition holds; `done: null` is never done (the final).
- The next hint: the first milestone in order that is not done and has fewer than 3 hints shown; its next level. None left: `no_hints`.
- Costs: level 1 = 3, level 2 = 5, level 3 = 8 points.
- The optional bottle puzzle is the last milestone, after the final one, so nobody pays for it by accident.

### 2.7 Final and score
- In `play` each player may vote `final`. Both votes on: phase `final`. One-way. In `final` only `pin`, `mark`, `answer` and `lock` work; opened nodes stay readable.
- Both phones show the same five questions. `answer` sets the shared answer of one question and clears both locks. `lock on` needs all five answered (`incomplete`). Both locks on: phase `done`, `finishedAt = now`.
- Score, an integer 0..100:
  - `base` = sum of `points` of the questions answered correctly (who 40, why 20, when 15, how 15, source 10);
  - `hintPenalty` = sum of the costs of all hints shown;
  - `wrongPenalty` = `min(8, tried.length + wrongSeq)`;
  - `labPenalty` = `min(4, 2 * max(0, labs.length - 1))`;
  - `score = clamp(base - hintPenalty - wrongPenalty - labPenalty, 0, 100)`.
- Stars: the first entry of `scoring.stars` with `score >= min` (85 → 3, 60 → 2, 35 → 1, else 0). If «who» is wrong, only entries with `stars <= 1` count.
- In `done` both may vote `again`: both on → a new game in `brief` with the sides swapped.

### 2.8 Sizing (why this is 30 minutes)

| Step | Minutes |
|---|---|
| Briefing, sides, the hands test | 3 |
| Looking around both places, first documents (parallel) | 6 |
| Drawer A (blueprint, rosettes, both clocks) | 4 |
| The bottle, the laboratory, the poison cabinet, the draft | 4 |
| Compartment B (underside, plate, portrait, hands) | 4 |
| The signs, the card index, the extracts | 5 |
| Optional: the label number | 0-3 |
| Deduction talk, the final | 4 |
| Result and epilogue | 2 |
| **Total** | **32-35** |

Reading load: 14 nodes and about 950 words in 1936, 21 nodes and about 1 800 words in 2026 (of which three laboratory reports and three extracts repeat one template). The past reads less and handles the clock more.

## 3. Screens and flows

One portrait layout, 360x640 minimum, up to Pixel 7 (412x915). No horizontal scroll. Touch targets at least 44x44 px. Body text 16 px minimum, card text 17 px. Routing is by state: no session → Title; in a room without a game → Lobby; `view.phase` → Brief / Game / Final / Result.

The two sides look different (section 11): 1936 is warm lamp light on dark wood, 2026 is cool museum light on grey. A player always knows which time they are in.

### 3.1 Title (`title-screen`)
```
+----------------------------------+
|      (clock face, hands 9:45)    |
|        Тринадцятий удар          |
|    Детектив крізь час на двох    |
|  Одне з вас у ночі 1936 року…    |
|                                  |
|  Твоє ім'я                       |
|  [ Оля________________ ]         |
|  [      Створити гру       ]     |
|                                  |
|  Ігри в цій мережі               |
|  [ Гра 1111 · Андрій чекає  > ]  |
|  Код гри  [ 1111 ] [Приєднатися] |
|                                  |
|  Двоє гравців, два телефони…     |
|  Справа одна: вдруге розгадка…   |
|  (Один пристрій (перевірка))     |  <- only with ?debug or ?solo
+----------------------------------+
```
As in `pysanky`: the socket opens when the screen mounts; a stored session (`timecase.session`) rejoins by itself; `?room=1111` prefills the code; the name is at most 16 characters (`timecase.name`).

### 3.2 Lobby and briefing (`lobby-screen`, `brief-screen`)
Lobby: the code in big digits, `UK.lobbyWaiting`, Leave.
```
+----------------------------------+
| <  Справа            Код 1111    |
|----------------------------------|
| Стара Бистриця, містечко під…    |   intro[0..2], paper card
|----------------------------------|
| Твій час                         |
| [ НІЧ 1936 · у кабінеті магістра]|   side card in the side's colours
| Ти на нічному чергуванні…        |
| Час напарника: Архів 2026 (Андрій)|
| [    Помінятися часами     ]     |
| Ніч більше робить руками…        |
|----------------------------------|
| Як грати (UK.howTo, 6 lines)     |
|----------------------------------|
| [         До справи!          ]  |   sticky
| Андрій вже напоготові.           |
+----------------------------------+
```

### 3.3 Game (`game-screen`), phase `play`
A fixed header (48 px), the tab content, a fixed bottom tab bar (56 px) with four tabs: `tab-scene` «Місце», `tab-clock` «Годинник», `tab-papers` «Папери», `tab-notebook` «Записник». A dot on a tab when something there changed since it was last open.
```
+----------------------------------+
| НІЧ 1936      Ти: 4 з 14     (?) |  header: side chip, counts, hint button
|               Архів 2026: 6 з 21 |
|----------------------------------|
|                                  |
|        (tab content)             |
|                                  |
|----------------------------------|
| [Місце] [Годинник] [Папери] [Записник]
+----------------------------------+
```
`(?)` (`header-hint`) opens the Notebook tab at the hints.

**Before sync** the Scene tab shows the scene dimmed and, over it, the task card (`sync-card`): `UK.syncTitle` and `UK.syncPast` or `UK.syncPresent`. The Clock tab works. When `view.synced` turns true: toast `UK.syncDone`, the card goes away.

#### Scene tab (`scene`)
```
+----------------------------------+
|  Кабінет магістра. Ніч проти…    |  view.sides[side].scene
| +------------------------------+ |
| |  (illustrated SVG scene,     | |  360 x 420 viewBox, scales to width
| |   hotspots pulse softly      | |
| |   when they hold something   | |
| |   not opened yet)            | |
| +------------------------------+ |
|  Що тут є                        |
|  [Годинник на каміні] [Таця ●]   |  chips: every hotspot by name,
|  [Календар ●] [Шухляда стола]…   |  ● = has an unopened node
+----------------------------------+
```
- Tapping a hotspot (`spot-<id>`) or its chip (`chip-<id>`): the `clock` spot switches to the Clock tab; any other opens the **spot sheet**.
- The spot sheet (`spot-sheet`, bottom sheet, max 85% height) lists the nodes at that spot: available ones first with `UK.btnLook` (card) or `UK.btnRead` (document), then opened ones with `UK.btnReread`. If the spot has exactly one node and nothing else to show, tapping the hotspot opens that node directly.
- Extra content of three spots:
  - `tray` (past, after `p_tray` is opened): `UK.trayTitle`, one row per bottle of `view.tray` with `UK.btnStash` (`stash-<item>`), or `UK.stashedMark` and `UK.btnUnstash` (`btn-unstash`) for the one in the drawer. While `view.canStash` is false the buttons are disabled with `UK.stashNeedDrawer`. Under them `UK.stashOne`.
  - `cabinet` (past): while no node is available or opened there, the sheet shows `UK.spotLockedCabinet`.
  - `lab` (present): `UK.labIntro`; the bottle that lies in the drawer (`view.clock.drawerItem`) or `UK.labNothing` / `UK.labNeedDrawer`; the button `btn-lab` with `UK.btnLab` or `UK.btnLabCost` when `view.lab.nextCost > 0`; then `UK.labReports` and the report nodes.
  - `index` (present): see 3.6.

#### Card (`card-sheet`)
```
+----------------------------------+
| ТАЦЯ З ЛІКАМИ                [x] |
| Таця з ліками · Ніч 1936         |
|----------------------------------|
| На столі біля каламаря таця:     |   paper, 17 px, line-height 1.45
| три однакові аптечні пляшечки…   |
|----------------------------------|
| Перекажи це напарникові вголос.  |
| [  (pin)  До записника        ]  |   btn-pin / btn-unpin
+----------------------------------+
```
Opening an available node sends `open` first and shows the card when the view has it.

#### Clock tab: section 5.  Document viewer: section 4.

#### Papers tab (`papers`)
`UK.papersTitle`, `UK.papersSub`; every opened node of mine grouped by where it was found (`UK.papersIntro`, the spot names, `UK.papersClock` for parts), oldest first; a tap reopens the card or the document. A document whose `rev` changed since I last looked has the badge `UK.docChanged`.

#### Notebook tab (`notebook`)
```
+----------------------------------+
| Спільний записник                |
| Його бачите ви обоє.             |
|----------------------------------|
| Кого перевіряємо                 |
| [Марта Лозинська     (невідомо)] |  suspect-<id>: tap cycles 0 -> 1 -> 2 -> 0
|  Небога магістра, 24 роки…       |
| …                                |
|----------------------------------|
| Записане                         |
| (Ніч) О 20:00 серцевих крапель…  |  own pins have (x) unpin-<id>
| (Архів) Газета: хор «Боян»…      |
|----------------------------------|
| Підказки                         |
| Куди дивитися: Годинникар лишив… |
| [ Підказка · мінус 5 балів ]     |  btn-hint, confirm dialog first
| Втрачено балів: підказки 3, …    |
|----------------------------------|
| Розв'язка                        |
| Коли будете готові…              |
| [  Ми готові відповідати  ]      |  btn-final
+----------------------------------+
```

### 3.4 Final (`final-screen`) and result (`result-screen`)
As in `detective` (PLAN 3.5, 3.6), with our copy: three panes at the top in `final` (`final-pane-answers`, `final-pane-papers`, `final-pane-notebook`); questions with shared radio options (`question-<q>`, `option-<q>-<o>`); sticky `btn-lock`. Result: stars, title, `UK.scoreLine`, `UK.minutesLine`; the epilogue on paper; «Ваші відповіді» with chosen, correct, points and `explain`; the three penalties; «Чого ви не побачили» grouped by side; `btn-again`, `btn-to-title`.

### 3.5 Toasts
Top, 4 s, tap to dismiss, one at a time (latest wins). All are derived in `src/game/toasts.ts` by diffing two consecutive views of one seat, plus the `note` frames:

| Trigger | Text | Side |
|---|---|---|
| `synced` false → true | `syncDone` | both |
| `clock.hands` changed | `toastHandsMoved` (present), `toastHandsSet` (past) | both |
| `clock.drawerItem` null → item / item → null (drawer unlocked) | `toastItemAppeared` / `toastItemGone` | present |
| `clock.bFlap` shut → open | `toastBOpen` | present |
| note `click` | `bClick` | past |
| an opened node's `rev` changed | `toastDocChanged` | either |
| a new id in `available` (not the result of my own `open`) | `toastNewNode` | either |
| `hints` grew | `toastHint` | both |
| partner's pins grew | `toastPartnerPinned` | either |
| note `seq_wrong`, `drawer`, `code_wrong`, `lab_done` | `rosetteWrong`, `drawerOpened`, `index.wrongText`, `labDone` | actor |

When the hands change and the player is not on the Clock tab, the Clock tab gets a dot; when they open it the hands animate from the old value (the clock component keeps the last value it has drawn).

### 3.6 The card index (`index-sheet`)
```
+----------------------------------+
| Картотека музею              [x] |
| Картки складено 1961 року…       |   view.index.prompt
|                                  |
|        [ 1 ][ 4 ][ 0 ][ _ ]      |   code-display
|   [1][2][3]                      |
|   [4][5][6]     [Стерти]         |   keypad-<n>, keypad-erase
|   [7][8][9]                      |
|      [0]        [ Шукати ]       |   btn-index
| Уже шукали: 1234, 5678           |
| Номера не знаєш? Можливо…        |
|----------------------------------|
| Знайдено                         |
| [ Виписка: рецепт № 1408     > ] |
+----------------------------------+
```
A wrong number: the display shakes, `index.wrongText` and `UK.indexWrongCost`. A found number: the new node opens at once.

### 3.7 Connection states, solo
- A thin banner under the header (`net-banner`): `UK.reconnecting` while the socket is down; `UK.partnerAway` while the partner's seat is disconnected. The game stays usable.
- Screen wake lock while in a game.
- **One device** (`?solo`, or the Title button with `?debug`): a local session with both seats; a strip above the tab bar (`solo-strip`) shows `UK.soloBanner` and a button `UK.soloSwitch` (`btn-solo-switch`) that flips the seat. Everything else is identical, so one person can test the whole case.

## 4. The document viewer

`src/ui/doc/DocViewer.tsx` (overlay), `DocPage.tsx` (the paper), `blocks.tsx`, `art/*.tsx`, `zoom.ts` (pure maths, tested).

### 4.1 The page
- A document is a `DocView`: a `paper` kind and a flow of blocks. `DocPage` renders it as plain HTML inside one element of **logical width 1440 px** (CSS px before scaling), any height. No SVG text, no canvas: HTML keeps text sharp at every zoom.
- Type scale on the 1440 page (so that nothing depends on font sizes below the browser minimum):

| Block | Font size | At fit on a 360 px phone |
|---|---|---|
| `h` size 1 / 2 / 3 | 150 / 92 / 68 px | 37 / 23 / 17 px |
| `p`, `row` | 58 px (hands: 66 px) | 14.5 px (16.5 px) |
| `p`/`row` with `tiny` | 13 px (hands: 15 px) | 3.3 px: a grey hairline, unreadable |
| art labels marked tiny in 4.4 | 13 px | same |

  Tiny text becomes readable at about 3.5x (11 px) and comfortable at 5x.
- Page padding 90 px. Paragraph gap 28 px. `rule` is a 3 px line. `gap` is its `h`. `row` is a flex row with cell widths in percent, 2 px borders, head rows bold. `cols` is a flex row of equal columns with a 3 px rule between them.
- Inks → fonts (all from `@fontsource`, Cyrillic subsets only, see 12): `print` Old Standard TT; `type` PT Mono; `loz` Marck Script, dark blue-black; `doc` Bad Script; `clerk` Caveat, brown-black; `pencil` Caveat, grey `#6b6b6b`, rotated -1.5 deg.
- `stamp`: a rotated (`tilt` deg) double-bordered rounded box, 44 px PT Mono capitals, colour by `color`, 70% opacity, placed at the right, overlapping the block above by 60 px.
- `signs`: glyphs from `src/art/signs.ts`, each 120 px, 26 px apart, 110 px between groups, centred, in the `loz` ink colour.
- Papers (background and frame): `letter` cream laid paper with two fold lines; `ledger` ruled pale-green columns; `news` grey newsprint with a slightly darker edge; `form` off-white with a punched-hole margin; `map` buff with a double border; `blueprint` cream with brown ink and a ruled title block (not blue: the ink stays readable); `leaf` white with a perforated top and a red header band; `slip` a narrow index slip, pale yellow; `frame` a dark wooden frame around a mount; `label` plain dark background (the art is the bottle).

### 4.2 The overlay
```
+----------------------------------+
| «Бистрицький голос», 22.XI… [x]  |  44 px bar: title, btn-doc-close
| Місцевий тижневик, що вийшов…    |  the caption (node.text), 14 px
|----------------------------------|
|                                  |
|     (the page, pan and zoom)     |  doc-stage, touch-action: none
|                                  |
|----------------------------------|
| [−] [Увесь аркуш] [+]   (pin)    |  btn-doc-out, btn-doc-fit, btn-doc-in, btn-pin
+----------------------------------+
```
Full screen (`doc-viewer`), above the tab bar and sheets. The first time a player opens any document, `UK.docHint` shows for 4 s over the stage (remembered in `localStorage`, `timecase.docHint`).

### 4.3 Zoom and pan (exact)
- State: `scale` and `tx, ty` (screen px of the page's top-left corner inside the stage). `fit = stageWidth / 1440`. `scale` is clamped to `[fit, 8 * fit]`. On open: `scale = fit`, `tx = 0`, `ty = 0`.
- The page element has `transform: translate(tx px, ty px) scale(scale)` with `transform-origin: 0 0`. `will-change: transform` is set only while a gesture or an animation runs and removed 150 ms after, so that Chrome re-rasterises the text sharply at the new scale.
- One finger: pan. Two fingers: pinch around the midpoint (the page point under the midpoint stays under it) and pan with the midpoint. Wheel: zoom around the pointer (`scale *= exp(-deltaY / 300)`); wheel with no ctrl key also zooms (desktop testing).
- Double tap (two taps within 300 ms and 24 px): if `scale < 2.4 * fit`, animate to `3.6 * fit` around the tap point, otherwise back to fit. 220 ms ease-out.
- Buttons: `+` and `−` multiply by 1.6 around the stage centre; «Увесь аркуш» animates to fit.
- Bounds after every change: if the scaled page is narrower than the stage it is centred horizontally, otherwise `tx` is clamped to `[stageW - pageW*scale, 0]`; the same vertically with `ty`. During a drag the clamp is soft (overscroll at 0.35x, max 60 px) and springs back on release (180 ms).
- Inertia: none. A document is read, not thrown.
- `zoom.ts` exports pure functions: `fitScale(stageW)`, `clampScale(s, fit)`, `zoomAround(view, factor, px, py, fit)`, `clampPan(view, stage, page)`; unit tests cover the invariants (the anchored point does not move; bounds hold at both ends of the scale range).
- The viewer exposes `{ scale, tx, ty }` and `zoomTo(scaleOverFit, pageX, pageY)` to the debug API (10.3).
- `prefers-reduced-motion`: animations are instant.

### 4.4 Illustrations (`art`)
Every illustration is an inline SVG component in `src/ui/doc/art/`, drawn with care, as wide as the text column. **It contains no text literal**: every string comes from `labels`. Sizes are in page px.

| Art | Used by | What is drawn | Small details that matter |
|---|---|---|---|
| `bottle` | `p_label` | 1260 x 1500. A brown glass dropper bottle with a rubber teat, standing on a tray edge; liquid up to the shoulder; a cream paper label 620 px wide with a printed frame | `labels.pharmacy`, `town` printed 40 px; `name` 58 px and `dose`, `sign` 40 px in the `loz` hand; **`no` and `date` 13 px** in the top corners of the label |
| `portrait` | `p_portrait` | 900 x 1150. A sepia oval portrait of a young woman, 1920s hair, high collar, a small brooch; a black mourning ribbon across the lower right corner of the frame; a brass plate with `name` and `year` (40 px) | none inside the art (the tiny line is the `p` block under it) |
| `choir` | `a_news36` | 620 x 420 (one news column). A halftone-looking sepia photo: a back row of four men and a front row of four women holding sheet music, the conductor from behind in the foreground, a banner with `labels.banner` on the wall, a wall clock in the top right | the clock face is 46 px across; its hands show `labels.time` (hour hand to 8:50, minute hand to 50). The third woman from the left has a white collar and a brooch |
| `townmap` | `a_map` | 1260 x 1100. A surveyor's plan: the square (`rynok`) with fourteen house plots around it, three streets (`shev`, `mlyn`, `dvir`), the river, the church, the station, an arrow off the edge with `road` | street and place names 40 px; **house numbers 13 px** inside the plots; only the plots listed in `labels` (`n1`, `n3`, `n7`, `n10`, `n12` on the square, `n4` on Shevchenka, `n9` on Mlynska) carry a number. Square layout, clockwise from the north-west corner: 1, 2, 3 on the north side; 4..7 on the east; 8, 9, 10 on the south; 11..14 on the west (the drawn numbers on the square are only the labelled ones) |
| `clockplan` | `a_blueprint` | 1260 x 900. Two orthographic line drawings of the clock of section 5, side by side: `front` and `back`, with dimension lines and `scale`. Callout letters `a` at the plinth (front view) and `b` under the pendulum (back view, drawn with the door removed) | the four rosettes are drawn as **plain empty circles** and the sign ring as **plain tick marks**: the drawing must not show any motif or sign. Callouts `ring` and `ros` 40 px |

## 5. The clock (3D)

One three.js object, shown on the Clock tab of both sides. `src/clock/**`. Built like `towers/src/scene`: an imperative engine class behind thin React glue, procedural geometry, canvas textures, no model files, no `OrbitControls`, no raycaster on meshes (picking is maths), render on demand, a flat fallback behind an error boundary.

### 5.1 Contract (`src/clock/api.ts`, step 0 writes it verbatim)
```ts
export type PartId = 'dial' | 'rosette0' | 'rosette1' | 'rosette2' | 'rosette3' | 'drawer' | 'backdoor' | 'plate' | 'bflap' | 'letter' | 'under';
export interface ClockModel {
  side: Side;
  hands: Hands;                         // what to show; a change animates
  preview: Hands | null;                // past, while the hands sheet is open: shown instead of `hands`, no animation
  signs: (SignId | null)[];             // 12, hour 1..12
  rosettes: (RosetteId | null)[];       // 4, left to right
  pressed: number;                      // 0..3 presses in the current attempt: only for the dots under the canvas, the rosettes themselves show nothing
  drawer: 'locked' | 'unlocked';
  drawerOpen: boolean;                  // ui state
  drawerItem: ItemId | null;
  keyInDrawer: boolean;
  backOpen: boolean;                    // ui state (present)
  bFlap: 'shut' | 'open';
  tilted: boolean;                      // ui state (present): the underside faces the camera
  inscriptions: { maker: string; under: string[]; plate: string[] };
}
export interface ClockProps {
  model: ClockModel;
  reducedMotion: boolean;
  onTap(part: PartId): void;
  onHandle?(handle: ClockHandle | null): void;
}
export interface CameraState { azimuth: number; polar: number; distance: number; target: [number, number, number] }
export interface SceneStats { kind: '3d' | 'flat'; frames: number; drawCalls: number; triangles: number; lastFrameMs: number; idle: boolean; pixelRatio: number }
export interface ClockHandle {
  kind: '3d' | 'flat';
  resetView(which: 'front' | 'back'): void;
  partPoint(part: PartId): { x: number; y: number } | null;   // client coordinates of the middle of a part, null when it cannot be tapped now
  pick(x: number, y: number): PartId | null;                   // what a tap there would hit
  camera(): CameraState;
  setCamera(c: Partial<CameraState>): void;
  stats(): SceneStats;
}
```
Two components implement `ClockProps`: `clock/Clock3D.tsx` and `clock/ClockFlat.tsx`. `ClockHost.tsx` loads `Clock3D` with `React.lazy`, falls back to `ClockFlat` when WebGL is missing, the context is lost for more than 2 s, or the URL has `?flat`.

### 5.2 Geometry
Units: 1 = 10 cm. Origin at the middle of the footprint; y up; +z is the front. Everything is one `Group` (`clock`), so that tilting moves it as a whole.

| Part | Geometry | Position / size |
|---|---|---|
| foot | box 3.4 x 0.18 x 1.9 | y 0..0.18 |
| plinth | box 3.2 x 0.72 x 1.7 | y 0.18..0.90; front face z = 0.85 |
| drawer | front panel 1.6 x 0.44 x 0.04 flush with the plinth front, centre (0, 0.54, 0.85), the same wood texture with continuous grain and **no outline** (closed, it cannot be seen); behind it an open tray 1.5 x 0.36 x 1.2 lined green | open = the whole drawer translated +0.95 in z, 300 ms |
| frieze | box 3.0 x 0.40 x 1.6 | y 0.90..1.30; front face z = 0.80 |
| rosettes 0..3 | cylinder r 0.15, length 0.06, axis z, brass, a motif texture on the cap | centres x = -1.05, -0.35, 0.35, 1.05; y 1.10; z 0.83. A press: -0.03 in z and back, 120 ms |
| case | five panels 0.08 thick: front (2.4 x 2.6), two sides, top, and the back door; the floor is the frieze top | y 1.30..3.90; x ±1.2; z ±0.65 |
| arch | half cylinder r 1.2, length 1.3, axis z, flat side down | on top of the case; top at y 5.10 |
| dial | circle r 0.92, canvas texture | centre (0, 3.55, 0.66), facing +z |
| bezel | torus R 0.95, tube 0.045, brass | around the dial |
| hands | hour: box 0.07 x 0.50 x 0.02; minute: box 0.05 x 0.78 x 0.02; both pivot at one end; a cap cylinder r 0.06 | z 0.69 and 0.71. Minute angle = -6° x m; hour angle = -(30° x (h mod 12) + 0.5° x m), about z |
| maker plate | plane 0.9 x 0.16, brass texture with `inscriptions.maker` | (0, 2.35, 0.655) |
| raven | pedestal box 0.5 x 0.12 x 0.5; body sphere r 0.22 scaled (1, 0.8, 1.5); head sphere r 0.13; beak cone r 0.05 x 0.16 pointing +z; tail box; white | on top of the arch. 2026: grey-white and **no beak** |
| back door | panel 2.0 x 2.2 x 0.06, a small brass keyhole plate | centre (0, 2.6, -0.65); hinge vertical at x = +1.0; open = -110° about the hinge, 450 ms |
| door plate | plane 1.5 x 0.9 on the inner face of the door, brass texture with `inscriptions.plate` (2026 only) | centred on the door |
| inside | movement: dark box 0.9 x 0.9 x 0.4 behind the dial; pendulum rod r 0.02, length 1.6; bob: disc r 0.22; inner walls dark (BackSide) | bob at (0, 1.95, -0.2) |
| B flap | steel box 1.3 x 0.05 x 0.8 on the cavity floor | centre (0, 1.33, -0.15); hinge along its edge at z = +0.25; open = the door-side edge rises 75°, 500 ms |
| letter | cream box 0.8 x 0.03 x 0.5 under the flap, drawn only when the flap is open | (0, 1.32, -0.15) |
| underside | plane 3.4 x 1.9 facing -y, wood texture with `inscriptions.under` | y = 0 |
| bottle (drawer item) | cylinder r 0.13 x 0.5 lying along x, brown glass, a cream band; the three items differ by the band colour (heart red line, valer green, mint blue) | in the tray |
| key | a small brass key (torus + two boxes) with a bone tag | in the tray while `keyInDrawer` |
| stand | 1936: a mantel slab 7 x 0.3 x 2.6 under the clock, dark marble, fading into the dark. 2026: a table top 8 x 0.2 x 5 with a grey felt mat | y < 0 |

Budget: at most 70 draw calls and 20 000 triangles (the raven's spheres at 16 x 12 segments, cylinders at 24). No shadows; one soft dark disc under the foot as a contact shadow.

### 5.3 The two times

| | 1936 (`past`) | 2026 (`present`) |
|---|---|---|
| Light | one warm point light from the lower left (the desk lamp), low warm ambient; background a dark brown radial gradient | a cool hemisphere light and one white directional; background a grey-blue gradient |
| Wood | walnut, rich, glossy (`roughness 0.45`) | darker, dull (`roughness 0.8`), scratches and dust specks in the texture |
| Brass | bright | tarnished, greenish in the hollows |
| Dial | white enamel, black Roman numerals, **all twelve signs** in the outer ring (dark blue), fine minute track | yellowed, three hairline cracks, signs only where `signs[i]` is not null (11 and 12: the cross and the snake), pale ghosts of flaked enamel elsewhere |
| Rosette caps | the four motifs, clearly embossed | polished flat: a faint ring only (`rosettes[i]` is null) |
| Hands | move (hands sheet) | rusted: tapping the dial opens the card; no editor |
| Back door | locked: tapping opens the card `p_backdoor` | opens with the museum key; plate, pendulum, B flap inside |
| Underside | cannot be seen (no tilt button; the polar clamp keeps the camera above) | «Перехилити» shows it |
| Drawer | opens after the rosettes; the key, then the stashed bottle | opens after the rosettes; whatever the past stashed |

Cross-time changes on the present clock: the hands turn by themselves (600 ms, the short way round); a bottle appears in or disappears from the drawer (fade 300 ms; if the drawer is shut nothing is seen until it is opened); the B flap springs open (500 ms with a small overshoot).

### 5.4 Textures (`clock/textures.ts`, canvas, made once per side)
dial 1024 x 1024; underside 1024 x 512; door plate 512 x 256; maker plate 512 x 96; rosette atlas 512 x 128 (four caps); wood 512 x 512 (tiled, grain along x); brass 128 x 128; bottle band 256 x 64; felt 64 x 64. All `SRGBColorSpace`, mipmaps on, anisotropy `min(4, max)`. Text in textures uses Old Standard TT (wait for `document.fonts.load` before drawing; redraw once if the font arrives late). The dial ring: each sign is drawn 56 px high at radius 440 px from the centre, upright (not rotated with the ring), from `src/art/signs.ts`. Underside lines: 44 px, engraved look (dark line with a light lower edge), a five-petal forget-me-not under them.

`src/art/signs.ts` and `src/art/rosettes.ts` (step 0) export one SVG path string per id in a 24 x 24 box, used both by the canvas (`new Path2D(d)`) and by the document `signs` block. The glyphs must be told apart at a glance and named without doubt:

| Sign | Drawing | Sign | Drawing |
|---|---|---|---|
| `key` | a key upright, round bow on top, two teeth | `bird` | a raven in profile facing left, standing |
| `moon` | a thin crescent open to the right | `eye` | an almond eye with a round pupil |
| `fish` | a fish facing left with a forked tail | `sun` | a disc with eight short rays |
| `star` | a five-pointed star | `leaf` | one plain pointed leaf with a midrib, tip up |
| `bell` | a bell with a clapper | `cross` | a plain cross with equal arms |
| `cup` | a goblet on a stem | `snake` | an S-shaped snake, head up |

| Rosette | Drawing |
|---|---|
| `poppy` | a round poppy head with a small crown on top |
| `acorn` | an acorn, cap on top |
| `daisy` | a round centre with twelve petals |
| `clover` | three round leaves and a short stalk |

### 5.5 Camera and gestures (`clock/camera.ts`, `clock/gestures.ts`, adapted from towers)
- Perspective, fov 35°. Orbit around `target`. Default: target (0, 2.6, 0), distance 11.5, azimuth 20°, polar 78° (from +y). «Ззаду»: azimuth 200°.
- One finger: orbit. Azimuth free; polar clamped to 35°..100°. Inertia as in towers.
- Two fingers: pinch = distance, clamped to 2.2..15; moving the midpoint pans `target` in the camera plane, clamped to the box x ±1.6, y 0..5.4, z ±1.0.
- Double tap on the clock: `target` tweens to the hit point and distance to 3.6 (350 ms); a double tap when the distance is under 4.5 resets to the default view.
- Mouse: drag = orbit, shift-drag = pan, wheel = distance.
- Tap (under 8 px of travel, under 350 ms): picking (5.6), then `onTap(part)`.
- Tilt (present): the `clock` group rotates -90° about x and rises 0.95 (it lies on its back, the underside faces the default camera); the camera tweens to azimuth 0, polar 85°, target (0, 0.95, 0), distance 6. 500 ms. «Поставити рівно» reverses it. While tilted only `under` can be picked.
- Buttons over the canvas (44 px, bottom corners): `btn-view-front`, `btn-view-back`, and for the present `btn-tilt`. A chip in the top left shows `UK.clockTime` (`clock-time`), so the time never has to be read off the hands alone.

### 5.6 Picking (`clock/pick.ts`, pure, tested without WebGL)
Every part is a flat shape in clock-local space with an outward normal:

| Part | Shape | Can be hit when |
|---|---|---|
| `dial` | disc r 0.98 at the dial | always |
| `rosette0..3` | disc r 0.24 at each rosette (larger than the drawing) | always |
| `drawer` | rect x ±0.8, y 0.32..0.76 on the plinth front; when open, the rect of the tray top | always (locked: the UI answers `UK.drawerLocked`) |
| `backdoor` | the door rect, following the door's rotation | always |
| `plate` | the plate rect on the open door | `backOpen` |
| `bflap` | rect x ±0.65, z -0.55..0.25 at y 1.36 | `backOpen` and the flap shut |
| `letter` | the same rect | `backOpen` and the flap open |
| `under` | the foot rect at y 0 | `tilted` |

Algorithm: build the ray from the camera through the tap; transform it into clock-local space (inverse of the group matrix; door parts use the door's own inverse). For every part that can be hit: intersect the ray with its plane, keep the hit if it is inside the shape and the ray comes against the normal. `bflap` and `letter` also need the ray to pass through the door opening (rect x ±1.0, y 1.5..3.7 at z = -0.65). The nearest hit wins. If nothing is hit: project the centre of every hittable, front-facing part to the screen and take the nearest within 28 px. `partPoint` is the same projection.

### 5.7 What a tap does (`src/ui/clock/ClockTab.tsx`)

| Part | 1936 | 2026 |
|---|---|---|
| `dial` | first time: `open p_dial`. Then the **hands sheet** (`hands-sheet`): the card text on top, two steppers (`hands-h-minus/plus`, `hands-m-minus/plus`; hour wraps 12 → 1, minutes step 5 and wrap), the clock shows `preview` live behind the sheet, `btn-hands-set` sends `hands` | the card `a_dial` with `UK.handsStuck` |
| `rosetteN` | first time: the card `p_rosettes`. Then every tap sends `rosette` and plays the press; dots under the canvas show `pressed` of 4 (`rosette-dots`) | the same with `a_rosettes` |
| `drawer` | locked: toast `UK.drawerLocked`. Unlocked: toggles `drawerOpen`; when it opens, the **drawer sheet** (`drawer-sheet`): first time `open p_drawer`; then the contents (`UK.drawerKey`, `UK.drawerHolds`, `UK.drawerEmpty`) and one `UK.btnStash` row per tray bottle (if `view.tray` is not null) or `UK.btnUnstash` | unlocked: the sheet with `a_drawer` the first time, the contents, and `btn-lab` when `view.lab.canSend` |
| `backdoor` | the card `p_backdoor` | toggles `backOpen`; the first time also `open a_back` and its card |
| `plate` | - | the card `a_back` |
| `bflap` | - | the card `a_bflap` |
| `letter` | - | the document `a_letter` |
| `under` | - | the card `a_under` |

When the drawer becomes unlocked (note `drawer`), `drawerOpen` is set to true by itself.

### 5.8 Performance and fallback
- Render on demand (`towers/src/scene/loop.ts`): a frame only when something changed, during tweens and inertia. `stats().idle` is true at rest.
- Pixel ratio `min(devicePixelRatio, 2)`; if 30 consecutive interaction frames average over 24 ms, drop to 1.5, then 1 (as towers). `?gfx=low` forces 1.
- `ClockFlat`: three SVG views switched by `flat-front`, `flat-back`, `flat-under` (the last only for the present): the same parts as tappable shapes with the test ids `part-<id>`, the dial with hands, signs and numerals, the rosettes with motifs (or blank), the open door with the plate text and the flap, the underside text. `UK.clockFlatNote` under it. It implements the whole `ClockHandle`.
- Both components put `data-testid="clock"` and `data-kind="3d|flat"` on their root.
- `prefers-reduced-motion`: tweens take 0 ms.

## 6. State model and engine

Types: `src/shared/types.ts` (given). The engine is pure: no I/O, no randomness, no clock except the `now` argument.

```ts
// src/engine/engine.ts
export function newGame(c: CaseData, sides?: [Side, Side]): GameState;                    // phase 'brief'
export function applyIntent(c: CaseData, s: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome;
export function flagsOf(s: GameState): Set<string>;
export function holds(cond: Cond | undefined | null, flags: Set<string>): boolean;
// src/engine/view.ts
export function viewFor(c: CaseData, s: GameState, seat: Seat): GameView;
export function resolveDoc(doc: CaseDoc, flags: Set<string>): DocView;                    // drops blocks whose `when` fails, strips `when`
// src/engine/score.ts
export function resultOf(c: CaseData, s: GameState): Result;
// src/engine/hints.ts
export function nextHint(c: CaseData, s: GameState): { milestone: string; level: 1 | 2 | 3; cost: number; text: string } | null;
// src/engine/solver.ts
export function solve(c: CaseData, nodeIds: string[]): Record<string, string[]>;          // port of scripts/check-case.mjs
// src/content/case.ts  (hub, engine, tests, solo chunk; NEVER imported by the online UI code path)
export const CASE: CaseData;                                                               // case.json, shape-checked at load
```

`applyIntent` never mutates its input. Every accepted intent increments `seq`. Anything not in the table: `bad_phase`.

| Intent | Phase | Checks, in order | Effect |
|---|---|---|---|
| `swap` | brief | | sides reversed, `ready = [false, false]` |
| `ready` | brief | | sets my flag; both on → start (2.1) |
| `open` | play | node exists and is of my side else `not_yours`; opened → `already_open`; `when` fails → `not_available` | appended to `opened` |
| `hands` | play | my side is `past` else `not_yours`; values valid else `bad_value`; equal to now → `same` | 2.4 |
| `rosette` | play | `synced` else `not_available`; `i` in 0..3 else `bad_value`; my drawer unlocked → `already_done` | 2.4 |
| `stash` | play | `past` else `not_yours`; `drawer.past` else `locked`; item valid else `bad_value`; equal to now → `same` | `stash = item` |
| `lab` | play | `present` else `not_yours`; `drawer.present` else `locked`; `stash` null → `empty`; analysed → `already_done` | 2.4 |
| `index` | play | `present` else `not_yours`; `synced` else `not_available`; four digits else `bad_value`; known → `already_tried` | 2.4 |
| `pin` | play, final | node of my side and opened else `not_open` | add or remove in `pins` (a repeated `on` moves it to the end) |
| `mark` | play, final | suspect exists and mark in 0..2 else `unknown` | sets `marks[suspect]` |
| `hint` | play | `nextHint` null → `no_hints` | appended to `hints` |
| `final` | play | | sets my vote; both on → phase `final`, all `answers` null |
| `answer` | final | question and option exist else `unknown` | sets the answer, `locked = [false, false]` |
| `lock` | final | `on` and some answer null → `incomplete` | sets my lock; both on → `done` |
| `again` | done | | sets my vote; both on → `newGame(c, [sides[1], sides[0]])` |

## 7. Views and redaction (the security boundary)

`viewFor(c, s, seat)` builds everything a phone gets. Rules:

1. `available`: only nodes of my side whose `when` holds and that are not opened: id, kind, `at`, title. No text.
2. `opened`: only nodes of my side: text, the resolved document, the pin line, `rev` (a short hash of text and resolved document).
3. Of the partner's nodes: two counts only (`partner.opened`, `partner.total`).
4. `clock`: my clock in my time. `hands` is the shared value (that is the signal). `signs`: all twelve for the past, only `legiblePresent` for the present. `rosettes`: the motifs for the past, four nulls for the present. `drawer` and `drawerItem`: only my own latch; `drawerItem` is null while my drawer is locked. `keyInDrawer`: past, drawer unlocked, `p_drawer` not opened. `backDoor`: `locked` (past) or `key` (present). `bFlap`: `open` only for the present after `bOpen`. `inscriptions`: my side's. Never sent: `clock.order`, `clock.target`, `signNames`, `rosetteNames`.
5. `tray`: past only, after `p_tray` is opened. `canStash`: past and `drawer.past`. `lab`: present only. `index`: present only, after sync: the prompt, the digits, `tried`, `found`; never the codes.
6. `pins`: the pin line of every pinned node of either side.
7. `hints`: texts of the hints taken; `hintNext`: the cost only.
8. `questions`: `null` until `final`; then text, options and points (never `answer`, `explain`, `props`).
9. `result`: `null` until `done`; then everything, including the titles and pins of every unopened node of both sides.
10. Facts, `essential`, `gates`, milestone conditions, hints not taken, lock answers and conditional blocks that do not hold never leave the hub.
11. The online client bundle must not contain case text. `case.json` is imported only by `src/content/case.ts`, which is imported only by the hub, the engine tests and `src/session/localSession.ts`; the UI loads `localSession` with `await import()` so the case is its own chunk that an online phone never requests. Illustrations and the clock contain no text literals (4.4, 5.4). A build test checks this (13.4).

## 8. Wire protocol, hub, persistence

`src/shared/wire.ts`: `pysanky/src/shared/wire.ts` with two changes: the app id is `'timecase-hub'`, and one more server frame, sent to the acting seat only, right before its `state` frame:
```ts
| { t: 'note'; note: Note }
```
Everything else (hello/welcome, `rooms`, `create`, `join`, `rejoin`, `intent`, `leave`, ping/pong, `rejected`, limits, room codes, the home code `1111`, takeover of a disconnected seat by `join`) is as in `pysanky`. The game is created (`newGame`, phase `brief`) the first time both seats are filled. `intent` frames are parsed strictly (`server/parse.ts`: unknown keys or types → `bad_frame`).

Hub (`server/**`, copied from `pysanky`): default port **5271** (`HUB_PORT` in `src/shared/constants.ts`); the same CLI flags (`--port --host --dist --data --no-static --no-qr --no-save --code`); `/healthz` → `ok`; static files from `dist/`; banner from `uk.ts`.

Persistence: one file `.rooms/<CODE>.json` per room, atomic write, debounced 200 ms, flushed on close:
```ts
interface SavedRoom { v: 1; code: string; seats: [{ name: string; token: string } | null, { name: string; token: string } | null]; game: GameState | null; savedAt: number }
```
Restored on start; a file with another `caseId` or `v`, or one that fails the shape check (`viewFor` does not throw for both seats), is skipped and deleted. Reconnect: the client keeps `{ code, token }` in `localStorage` (`timecase.session`), reconnects with backoff and sends `rejoin`. A hub restart is the same path. UI state that is not in `GameState` (which tab, door open, drawer pulled out, zoom) is local and is lost on reload; that is fine.

`src/shared/constants.ts`:
```ts
export const HUB_PORT = 5271;
export const NAME_MAX = 16;
export const STORAGE = { name: 'timecase.name', session: 'timecase.session', local: 'timecase.local', docHint: 'timecase.docHint', seen: 'timecase.seen' } as const;
```

## 9. The fact model and the solver

A world is one option per question (`who`, `when`, `how`, `source`, `why`). Nodes carry facts (`Fact`); options may carry definitional `props`. `solve(case, nodeIds)` returns the surviving options per question, given only the facts of the listed nodes:

1. Start with all options of every question.
2. Known properties = option `props` + every `is` fact.
3. Every `not` fact removes its option.
4. Every `req {q, p, v}` removes each option of `q` whose known `p` is a different value. An option with unknown `p` survives (open world).
5. If exactly one `when` option survives, every `alibi {o, slots}` whose `slots` contain it removes suspect `o`.
6. `claim` and `refute` are not constraints; the checker only requires that every claim is refuted.

The design puts the two halves of every elimination in different times: the past holds the traces (`req`, `not`), the present holds the records (`is`, `alibi`). Three independent routes name the culprit, and each needs both times:

| Route | 1936 | 2026 | Leaves |
|---|---|---|---|
| time | `p_calendar`: the swap was between 20:00 and 21:00 | `a_news36`, `a_protocol`: alibis | doctor, Vinkler |
| prescriptions | `p_draft`: the culprit is behind the 1934-35 prescriptions | `a_rx*`, `a_protocol`: who that can be | doctor, Hayda |
| bottle (optional) | `p_journal`: the real bottle is No. 1187 and is gone | `a_clip58`, `a_map`: where it was found | doctor |

`scripts/check-case.mjs` asserts, and `src/engine/solver.test.ts` must assert the same with the TypeScript port:
- (a) all nodes → exactly the declared answer for all five questions; the essential nodes alone → the same;
- (b) **all past nodes and no present node** → four suspects, and more than one option for `how` and `source`;
- (c) **all present nodes and no past node** (even those the present cannot reach alone) → more than one suspect, and more than one option for `when` and `source`;
- (d) what each side reaches with no puzzle solved → four suspects;
- (e) the time route alone leaves exactly the doctor and Vinkler; the prescription route alone leaves exactly the doctor and Hayda; the bottle route needs both `p_journal` and `a_clip58`; `source` needs both `a_lab_heart` and `p_venena`;
- (f) every claim is refuted and the culprit made one;
- (g) every puzzle needs both times: the target hour is written only in 1936 and «година О. Л.» only in 2026; the rosette order only in 2026 and the motif row only in 1936; the three ciphered numbers are written in digits nowhere and decode, through `clock.signs`, to codes of the index; 1187 is known in 2026 only inside the node it unlocks; no sign that survived in 2026 is a digit;
- (h) shape: ids, sides, places, conditions, reachability of every node, exactly two nodes per side before sync, card lengths 30-75 words, points add to 100.

## 10. Client

React 18 + zustand + three, the structure of `pysanky` and `towers`.

```
src/main.tsx, src/App.tsx
src/shared/      types.ts (given), wire.ts, constants.ts, session.ts
src/content/     case.json (given), case.ts, uk.ts (given)
src/engine/      engine.ts, view.ts, score.ts, hints.ts, solver.ts (+ tests)
src/session/     socket.ts, onlineSession.ts, localSession.ts, fakeSocket.ts (+ tests)
src/state/       store.ts (session snapshot + ui state), profile.ts
src/game/        sessionHost.ts, debugApi.ts, toasts.ts, solution.ts
src/platform/    wakeLock.ts, viewport.ts
src/art/         signs.ts, rosettes.ts
src/clock/       api.ts, ClockHost.tsx, Clock3D.tsx, ClockFlat.tsx, engine.ts, world.ts, textures.ts, camera.ts, gestures.ts, pick.ts, loop.ts, tween.ts (+ tests), dev/
src/ui/common/   Sheet.tsx, Keypad.tsx, Icons.tsx, Toasts.tsx, ConnectionBanner.tsx
src/ui/screens/  TitleScreen, LobbyScreen, BriefScreen, GameScreen, FinalScreen, ResultScreen
src/ui/game/     Header, TabBar, SyncCard, Notebook, SoloStrip
src/ui/clock/    ClockTab.tsx, HandsSheet.tsx, DrawerSheet.tsx
src/ui/scene/    SceneTab.tsx, ScenePast.tsx, ScenePresent.tsx, SpotSheet.tsx, TraySection.tsx, LabSection.tsx, IndexSheet.tsx, PapersTab.tsx
src/ui/doc/      NodeLayer.tsx, CardSheet.tsx, DocViewer.tsx, DocPage.tsx, blocks.tsx, zoom.ts, art/*.tsx
src/styles/      tokens.css, base.css, shell.css, clock.css, scene.css, doc.css
server/          hub.ts, rooms.ts, store.ts, static.ts, lanInfo.ts, parse.ts, testkit.ts (+ tests)
e2e/             helpers.ts, *.spec.ts
```

### 10.1 Session (`src/shared/session.ts`, step 0)
`pysanky`'s `Snapshot` and `Session` without the bot fields: `mode: 'online' | 'solo'`; plus `lastNote: { n: number; note: Note } | null` (`n` counts notes of this session from 1, so the UI can react once). `setSeat` (solo only) and `debugCut` (online only) as in `pysanky`.

### 10.2 UI state (`src/state/store.ts`, step 0 writes the shape)
```ts
interface UiState {
  tab: 'scene' | 'clock' | 'papers' | 'notebook';
  node: NodeId | null;                 // the card or document on screen (NodeLayer renders it over everything)
  sheet: null | { k: 'spot'; id: string } | { k: 'hands' } | { k: 'drawer' } | { k: 'index' };
  clock: { drawerOpen: boolean; backOpen: boolean; tilted: boolean; preview: Hands | null };
  seenRev: Record<NodeId, string>;     // the rev of each document when I last closed it (persisted in STORAGE.seen)
  dots: { clock: boolean; papers: boolean; notebook: boolean };
}
// actions: setTab, showNode(id) (sends `open` first when the node is only available), closeNode, openSheet, closeSheet, setClockUi
```
`showNode` is the one way any part of the UI shows a node: the scene, the clock tab, the papers tab and the index all call it, and `NodeLayer` (WS-C) draws `CardSheet` or `DocViewer`.

### 10.3 Debug API (`?debug`, `window.__timecase`)
```ts
interface TimecaseDebug {
  state(): Snapshot;
  view(): GameView | null;
  send(intent: Intent): Promise<void>;          // resolves on the next snapshot of this client (state or rejection), 3 s timeout
  /** The next step of the scripted solution that my side can do now (src/game/solution.ts), sent; null when I have nothing to do. */
  step(): Promise<Intent | null>;
  /** Repeats step() until null. In solo mode it plays both seats to phase 'done' and returns the number of intents. */
  solve(): Promise<number>;
  ui: {
    tab(t: 'scene' | 'clock' | 'papers' | 'notebook'): void;
    show(node: string | null): void;            // open a card or a document of mine
    sheet(s: 'hands' | 'drawer' | 'index' | { spot: string } | null): void;
    doc(): { scale: number; fit: number; tx: number; ty: number } | null;
    zoomTo(scaleOverFit: number, pageX: number, pageY: number): void;
    state(): unknown;
  };
  clock: {
    kind(): '3d' | 'flat' | null;
    tap(part: string): void;                    // as if the part was tapped
    point(part: string): { x: number; y: number } | null;
    pick(x: number, y: number): string | null;
    camera(): unknown; setCamera(c: object): void; stats(): unknown;
  };
  local: { start(): Promise<void>; seat(seat: 0 | 1): void };
  net: { cut(ms: number): void };
}
```
`src/game/solution.ts` holds the scripted solution as a pure function `nextStep(view): Intent | null`, written from the view only (it may hard-code the answers; it lives in the solo chunk and in tests, and is loaded by the debug API with `await import()` so an online bundle without `?debug` never requests it). Order: ready; past: any `hands`; both: open everything available; past: the four rosettes; present: the four rosettes; past: `stash heart`; present: `lab`; past: `hands 4:10`; present: `index` x 4; both: `final`; present: the five answers; both: `lock`.

## 11. Look

- Fonts: Alegreya for the UI (as in the other games); the document fonts of 4.1.
- `src/styles/tokens.css` defines two palettes switched by `data-side` on the game root:

| Token | 1936 | 2026 |
|---|---|---|
| `--bg` | `#1b130d` | `#e9edf0` |
| `--panel` | `#2a1d13` | `#ffffff` |
| `--ink` | `#f3e6cf` | `#1c2733` |
| `--muted` | `#b89f7c` | `#5b6b7a` |
| `--accent` | `#e0a03c` (lamp amber) | `#2f6f8f` (archive blue) |
| `--line` | `#4a3524` | `#c9d2d9` |
| `--paper` | `#f1e6cc` | `#f6f1e3` |
| `--danger` | `#d0553f` | `#b3412f` |

  Title, lobby, brief, final and result use a neutral third palette: `--bg #14161c`, `--panel #1f232c`, `--ink #ece7da`, `--accent #c9a45a` (brass).
- **Scene 1936** (`ScenePast.tsx`, SVG 360 x 420): a dark study lit by one green-shaded desk lamp. A fireplace mantel in the middle with the clock on it; above and to the right a framed oval portrait with a black ribbon; left, a tall window with rain streaks and under it a small round table with a carafe and two glasses; right, a shelf of thick ledgers and below it a narrow wall cabinet with a skull label on its door; in the foreground the desk: a tray with three small bottles, a tear-off calendar, an inkwell, a half-open top drawer with papers. Hotspots (viewBox px): `clock` 136,108,88,100; `portrait` 256,44,80,102; `liqueur` 10,170,84,84; `journal` 258,156,94,62; `cabinet` 264,222,88,92; `tray` 30,318,96,70; `calendar` 140,322,70,70; `papers` 224,340,110,60. The lamp light flickers faintly (CSS, off under reduced motion).
- **Scene 2026** (`ScenePresent.tsx`): a museum workroom at night under one cool LED lamp. A work table with a grey felt mat and the old clock on it; left, an open archival box with folders; right, a wooden card-index cabinet with small brass-handled drawers; front right, a courier box with a test-tube rack and a laptop showing a laboratory logo shape; cotton gloves, a magnifier. Hotspots: `clock` 130,110,100,130; `folder` 16,280,120,90; `index` 244,150,104,150; `lab` 220,318,124,84.
- In both scenes the drawn clock is a small picture of the real one (same silhouette, raven on top) and its hands show `view.clock.hands`.
- A hotspot with an unopened node has a soft pulsing outline in `--accent`; a hotspot with nothing new has none. Hotspots are real `<button>` elements over the SVG (accessible names from `view.spots`).

## 12. Project setup

- Folder `timecase/`. `package.json` name `trynadtsiatyi-udar`; scripts identical to `towers/package.json` minus `sim`, plus `"check": "node scripts/check-case.mjs"`. All scripts are plain `vite`, `tsc`, `vitest`, `tsx`, `node`, `playwright` calls without shell operators except `npm run build && tsx …` in `lan` (works in PowerShell 7 and in `cmd`; `npm` runs scripts through `cmd` on Windows).
- Dependencies (exact versions; the same as `towers` where shared): `react` 18.3.1, `react-dom` 18.3.1, `three` 0.170.0, `ws` 8.23.1, `zustand` 4.5.5, `qrcode-terminal` 0.12.0, `@fontsource/alegreya`, `@fontsource/old-standard-tt`, `@fontsource/pt-mono`, `@fontsource/marck-script`, `@fontsource/bad-script`, `@fontsource/caveat` (all 5.3.1; import only the `cyrillic` and `latin` subset CSS files, weights 400 and 700 where they exist). Dev: as `towers` (`@types/three` 0.170.0, `vite` 5.4.11, `vitest` 2.1.8, `@playwright/test` 1.63.0, `tsx`, `typescript` 5.6.3).
- Commit `package-lock.json`.
- Ports: hub 5271; vite dev 5273 with the `/ws` proxy to 5271; preview 4273; e2e 4275 (`E2E_PORT`), data dir `.rooms-e2e`.
- `vite.config.ts`: `base: './'`, `build.target: 'es2020'`, `resolveJsonModule` in tsconfig. A second HTML entry `src/clock/dev/clock.html` (dev only) shows the clock alone with buttons for every model state, as `towers/src/scene/dev`.
- `hub/launch.mjs`: add `{ id: 'timecase', dir: 'timecase', name: 'Тринадцятий удар', port: 5271, kind: 'hub' }` after `pysanky`.
- `.gitignore` as `pysanky`.

## 13. Test plan

### 13.1 Unit (vitest)
- `engine.test.ts`: every row of the table in 6, every error code, the flags, sync gating, rosette buffer and penalties, stash swapping, lab order and cost, index found/tried, B latching (stays open after the hands move on), final and again; a full scripted game reaches `done` with score 100.
- `view.test.ts` (redaction): for both seats, at every step of the scripted game, the JSON of the view contains none of: any text or title of a node the seat has not opened; any text of the other side's nodes; `clock.order`; the target hour as `"h":4,"m":10` before it is set; the index codes not yet found; an `answer`, `explain`, `props`, `facts` or `essential` key. In `done` the rule about titles is relaxed for `result.missed`. `resolveDoc`: the police note has the first pencil line before the stash, the second while the heart drops are stashed, the first again after they are taken out; `rev` changes each time.
- `score.test.ts`, `hints.test.ts`: the formulas of 2.6 and 2.7, the caps, the star rule when «who» is wrong, the milestone order.
- `solver.test.ts`: the assertions of section 9 through `solve` in TypeScript; plus `scripts/check-case.mjs` is run as a child process and must exit 0.
- `zoom.test.ts` (4.3), `pick.test.ts` (5.6: each part from the front, the back, the top; nothing through the closed door; `under` only when tilted; the assist radius), `clock.test.ts` (hand angles; model → world state without WebGL, as `towers/src/scene/scene.test.ts`), `toasts.test.ts` (the table of 3.5), `uk.test.ts` (every key non-empty, placeholders used by the code exist).
- `sessions`: the tests copied with `pysanky` (`socket`, `onlineSession`, `localSession`), adapted.

### 13.2 Hub (vitest, fake sockets, `server/*.test.ts`)
The suites copied from `pysanky` (rooms, restore, store, static, lanInfo, online) adapted, plus: two sockets play the scripted game to `done`; every frame sent to the past seat (the scripted game pins nothing) is scanned for a list of present-only strings («Гриньків», «1408», «Сховок Б», «конюшина, маківка») and the reverse («4:10», «маківка, жолудь», «1187» before the index finds it); a `note` goes only to the acting seat; restart in the middle keeps hands, stash, drawers, `bOpen`.

### 13.3 End-to-end (Playwright; two contexts against the real hub; `?debug&flat` unless noted)
- `happy.spec.ts`: two phones through the UI for the key moments (create, join through the room list, swap, ready; the past sets the hands with the steppers and the present's `clock-time` chip changes; rosettes by tapping parts; stash; lab; hands 4:10 and the letter opens; the index keypad; final; result with three stars) and through `__timecase.step()` for the rest.
- `effects.spec.ts`: the present has the police note open; the past stashes the heart drops; the toast `UK.toastDocChanged` appears and the note's last line changed; the past takes them out; it changes back.
- `doc.spec.ts` `@portrait`: open `a_news36`; at fit the tiny caption's rendered height is under 5 px; pinch (CDP touch events) or `zoomTo(5, …)` makes it at least 12 px; the page never leaves the bounds; double tap zooms in and out; `btn-doc-fit` restores.
- `clock3d.spec.ts` (no `flat`; skipped with a clear message when WebGL is unavailable): `data-kind="3d"`; `stats().idle` becomes true; a drag changes the azimuth; `point('dial')` then a tap there opens the dial; after the past's `hands` the present's stats show frames, then idle again; draw calls ≤ 70.
- `reconnect.spec.ts`: `net.cut(3000)` on one phone, the banner shows on both, the game continues; a page reload rejoins by itself; the hub is restarted in the middle (own hub process, as `pysanky/e2e/reconnect.spec.ts`) and both phones continue with the same hands and drawer.
- `solo.spec.ts`: `?solo&debug`: `solve()` reaches the result; the strip switches sides.
- `layout.spec.ts` `@small` (360x640): on every screen and every sheet no horizontal scroll, every button at least 44x44, the tab bar and the header are inside the viewport, the scene's eight (past) and four (present) hotspots are tappable.

### 13.4 Build check
A vitest test (`src/content/bundle.test.ts`, runs only when `dist/` exists; `npm run build` precedes it in the definition of done): every JS chunk reachable from `index.html` without the dynamic import of `localSession` contains none of «Корчинськ», «Гриньків», «дигітоксин», «конюшина».

## 14. Workstreams

**Step 0 lands first, alone. Then WS-A, WS-B and WS-C run in parallel** from the step-0 commit and touch disjoint files. Nobody edits the given files (`case.json`, `uk.ts`, `types.ts`) or `src/clock/api.ts`, `src/shared/*.ts`, `src/state/store.ts`'s shape after step 0; a needed change goes to `docs/DEVIATIONS.md` and is agreed first. Every stream ends with `npm run typecheck`, `npm test`, `npm run build` green and its section in `docs/DEVIATIONS.md`.

### Step 0. Scaffold and engine (one agent; the hub and sessions are copied from `pysanky`, the engine is new)
Lean on purpose: no styling, no art, no 3D.
Owns: `package.json`, `package-lock.json`, configs, `index.html`, `public/**`, `.gitignore`, `server/**`, `src/shared/**` (except `types.ts`), `src/content/case.ts`, `src/engine/**`, `src/session/**`, `src/state/**`, `src/platform/**`, `src/game/sessionHost.ts`, `src/game/debugApi.ts`, `src/game/solution.ts`, `src/art/signs.ts`, `src/art/rosettes.ts`, `src/clock/api.ts`, `src/ui/common/**`, `src/main.tsx`, `src/App.tsx`, `src/styles/tokens.css`, `src/styles/base.css`, `playwright.config.ts`, `e2e/helpers.ts`, the line in `hub/launch.mjs`, `docs/DEVIATIONS.md`.
Leaves working stubs so that the three streams can start: functional unstyled `TitleScreen`, `LobbyScreen`; a `BriefScreen` with `btn-swap` and `btn-ready`; a `GameScreen` with the four tab buttons whose tabs print the view as text; `NodeLayer` printing the node as text; `ClockHost` rendering a list of part buttons (`part-<id>`) that call `onTap`; `FinalScreen` and `ResultScreen` printing the view with `btn-lock`, `btn-again`.
Done when:
- `npm ci`, `npm run check`, `npm run typecheck`, `npm test`, `npm run build` pass; the tests of 13.1 for `engine`, `view`, `score`, `hints`, `solver`, sessions, and all of 13.2 exist and pass;
- `npm run hub` starts on 5271 and prints the banner with the code 1111; `node hub/launch.mjs --only timecase` lists «Тринадцятий удар»;
- two browser windows on `npm run lan` with `?debug` finish the case through `__timecase.step()` called in turns, with one hub restart and one page reload in the middle; `?solo&debug` finishes through `__timecase.solve()`;
- the glyphs of 5.4 exist in `signs.ts` and `rosettes.ts` and a throwaway page (`?glyphs`) shows all sixteen at 24, 56 and 120 px.

### WS-A. Shell and flow
Owns: `src/ui/screens/**`, `src/ui/game/**`, `src/ui/common/Toasts.tsx`, `src/game/toasts.ts` (+ test), `src/styles/shell.css`, `e2e/happy.spec.ts`, `e2e/effects.spec.ts`, `e2e/reconnect.spec.ts`, `e2e/solo.spec.ts`, `e2e/layout.spec.ts`, `README.md`, `docs/screens/**`.
Done when:
- Title, Lobby, Brief, the Game frame (header, tab bar with dots, sync card, connection banner, solo strip), Notebook, Final and Result are sections 3.1-3.4 and 3.7 with every test id named there;
- the toasts of 3.5 work from view diffs and notes; each fires once;
- the two side palettes switch with the side, and the neutral palette is used outside the game;
- the e2e specs it owns pass after the merge with WS-B and WS-C (it makes them green and may then fix bugs in any file of `timecase/`), or are reported as not runnable for lack of browsers together with a written manual two-window check;
- `README.md`: Ukrainian first (how to start on Windows, how to join, what the game is without spoilers, the one-device mode), then a short English dev section (scripts, ports, `?debug`, `?solo`, `?flat`, `npm run check`);
- screenshots of every screen at 360x640 for both sides are in `docs/screens/`.

### WS-B. The clock
Owns: `src/clock/**` (except `api.ts`), `src/ui/clock/**`, `src/styles/clock.css`, `e2e/clock3d.spec.ts`; fills `debugApi.clock`.
Done when:
- the clock is section 5 in both times: geometry, textures, the two looks, every state of `ClockModel`, every animation; on the dev page every state can be switched by hand;
- gestures and picking are 5.5 and 5.6; `pick.test.ts` and `clock.test.ts` pass;
- the Clock tab is 5.7: the hands sheet, the rosette presses and dots, the drawer sheet with stash and lab buttons, the door, the plate, the flap, the letter, the tilt; every test id named in 5.5, 5.7 and 5.8;
- `ClockFlat` implements the same contract and the whole case can be played with `?flat`;
- on a mid-range phone (or Chrome with 4x CPU throttling at 412x915) orbiting stays above 30 fps, the scene is idle at rest, draw calls ≤ 70, and a lost WebGL context falls back to the flat clock without a reload;
- the signs on the 1936 dial can be read after a double tap on the dial; the underside and the door plate can be read without zooming further than the camera limits allow.

### WS-C. Paper and places
Owns: `src/ui/doc/**`, `src/ui/scene/**`, `src/styles/doc.css`, `src/styles/scene.css`, `e2e/doc.spec.ts`; fills `debugApi.ui.doc` and `zoomTo`.
Done when:
- the document viewer is section 4: page, type scale, inks, papers, stamps, signs, columns, zoom and pan exactly as 4.3; `zoom.test.ts` passes;
- all nineteen documents of `case.json` render without overflow or clipped text at 360 and 412 px, and every `tiny` line is unreadable at fit and readable at 4x (checked by hand for each, listed in `DEVIATIONS.md`);
- the five illustrations of 4.4 exist, contain no text literals, and their small details are right (the clock in the choir photo shows 8:50; the label number and the house numbers are tiny; the blueprint shows no motif and no sign);
- the two scenes of section 11 exist with their hotspots, the chips, the pulse, and the drawn clock's hands follow the view;
- the spot sheet, the card sheet, the tray section, the laboratory section, the index sheet (3.6) and the Papers tab are section 3.3 with every test id named there; a changed document gets its badge;
- every string comes from `uk.ts` or the view.

## 15. Decisions that are closed

- Two players only. No spectators, no accounts, no sound, no chat, no timer.
- One case. A second play swaps the sides; the solution is the same.
- One 3D object, done well, not two. Everything else is 2D.
- The players talk. The game never relays a find to the other phone except through pins the player chooses.
- Nothing can be lost or broken: every action can be undone or repeated (the bottle can be taken back out, the hands can be moved again, compartment B stays open once opened).
- Opening a node is free. Only hints, wrong codes or sequences, and extra analyses cost points.
- The hands are set with steppers, not by dragging a hand in 3D.
- Documents have no transcription and no search: reading them closely is the game.
- The past cannot see the underside or the inside of the clock; the present cannot move the hands or read the motifs. These limits are part of the fiction and of the redaction.
- History changes in one visible place only (the pencil line in the police note). The deduction never depends on it.
- The player is addressed as «ти» without gendered forms; the sides are «Ніч» and «Архів».
- Three independent routes name the culprit; the hints lead through the first two.

## 16. For the owner to decide (none blocks the build)

1. **The name.** «Тринадцятий удар». Alternatives that fit the same logo (a clock face): «Година Олени», «Білий крук». Changing it touches `uk.ts`, `case.json` (`title`), `index.html`, the launcher line and the banner.
2. **The tone of the ending.** The epilogue says the doctor left town and was never tried; the truth comes out only in 2026 and clears Marta's name. A warmer variant (he is caught in 1936 because the bottle was missing) would be a rewrite of two epilogue paragraphs and nothing else.
3. **The optional sixth puzzle** (the label number, the 1958 clipping, the town map). It adds up to three minutes for pairs who look closely and is never needed. If 30 minutes must be a hard ceiling, drop `a_clip58`, `a_card1178`, `a_map` and the last milestone; the checker still passes with the bottle-route assertions removed.
4. **How dark.** A poisoning, told through papers: no body on screen, no blood. The doctor's motive is a morphine habit from the war. Say so if that is one shade too grim for the home library.
