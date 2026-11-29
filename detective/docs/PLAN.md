# «Опівнічний гарбуз» — build plan

A co-operative detective quest for two phones and one laptop hub. One handcrafted case, about 30 minutes.
The full case (spoilers) is in `docs/CASE.md`; the same content as data is `src/content/case.json`. **Builders do not write or edit case text or UI copy**: `case.json` and `src/content/uk.ts` are final. If something in them looks wrong, report it instead of rewording.

Already in the repo (written with this plan, treat as given):

| File | What |
|---|---|
| `src/content/case.json` | the case: nodes, locks, facts, questions, hints, scoring, epilogue |
| `src/content/uk.ts` | every UI string, `fmt`, `errorText`, hub banner lines |
| `src/shared/types.ts` | the contract: case types, `GameState`, `Intent`, `GameView`, `Result` |
| `scripts/check-case.mjs` | reference solver + case validator, `node scripts/check-case.mjs` must print `case OK` |

`express/` is the reference for everything technical. Copy and adapt its files; never import from it and never modify it.

---

## 1. Pillars

1. **Two halves of a different nature.** The Scout (Слідопит) sees traces of the thief but not whose they are. The Scribe (Книжник) sees records about people but not the scene. Formally: scout clues carry `req` facts ("the culprit has property P"), scribe clues carry `is` facts ("suspect S has property P"). A suspect is eliminated only by a pair.
2. **Both busy all the time.** Both players have available nodes from the first second (4 for the Scout, 6 for the Scribe) and every opened card ends with "tell your partner".
3. **Talking is a mechanic.** Clues unlock nodes on the other phone, and two nodes are locked by a value only the partner knows (a tag number, a door name).
4. **Choices matter, nobody loses.** A shared candle (26 quarter-hours) pays for actions. It cannot pay for everything. Running out costs score, not the game.
5. **Fair play.** Every answer follows from the clue texts; the solver test proves uniqueness and that one half alone is not enough.
6. **30 minutes.** 27 paid nodes, 30-70 words each; hints exist and cost score.
7. **Server-authoritative, redacted.** The hub holds the case. A phone receives the text of a node only after its own role opened it.

## 2. Rules (exact)

### 2.1 Setup
- Two seats. Seat 0 starts as `scout`, seat 1 as `scribe`. In phase `brief` either player may `swap` roles (this clears both ready flags). When both are `ready` the game starts: phase `play`, `startedAt = now`.
- At start the engine opens every node with `auto: true` (`a_intro`, `b_intro`; cost 0) and makes every other `start: true` node available.

### 2.2 The candle
- `budget = 26` marks. One mark = 15 minutes. The clock shows `startClock + spent * 15 min` (00:30 at start, 07:00 when the budget is gone).
- Opening a node costs `node.cost` marks (1 or 2). A wrong guess on a lock costs `lock.wrongCost` (1).
- `spent` may go above `budget` ("after dawn"). Nothing is blocked; overtime only lowers the score (2.6).
- Hints cost score, not marks.

### 2.3 Nodes
- A node belongs to one role. A player may open only an **available** node of their own role.
- Opening node X: `spent += cost`, X moves from `available` to `opened`, every id in `X.unlocks` that is neither available nor opened is appended to `available`. If such a node belongs to the other role it is also added to `fresh` (the partner sees the «нове» badge until they send `seen`, or open it).
- A locked node (`lock`) needs `value` in the `open` intent:
  - `code`: `value` must be exactly `digits` decimal digits, otherwise `bad_value`.
  - `choice`: `value` must be one of the option ids, otherwise `bad_value`.
  - a value already in `tried[node]`: `already_tried`, nothing is charged.
  - wrong value: `spent += wrongCost`, the value is appended to `tried[node]`, the node stays available, the outcome carries `wrong: { node, text: lock.wrongText }`.
  - right value: the node opens as usual (its normal cost).
- Opened cards stay readable for the rest of the game, including the final.

### 2.4 Notebook (shared)
- Every opened card has one pre-written pin line (`node.pin`). The owner may pin or unpin it. Pinned lines of both roles are visible to both players. This is the one deliberate leak across the halves, and it is always the player's choice.
- The four suspects are listed for both from the start. Either player may set a mark on a suspect: 0 none, 1 «підозра», 2 «поза підозрою». Marks are shared.
- Hints that were taken are listed in the notebook for both.

### 2.5 Hints
- Either player may take a hint in phase `play`; it is shown to both.
- Milestones are ordered (`case.milestones`). A milestone is **done** when `needs` is non-empty and every node in `needs` is opened. The last milestone (`final`, empty `needs`) is never done.
- The next hint is: the first milestone in order that is not done and has fewer than 3 hints shown; its next level. If there is none: `no_hints`.
- Costs: level 1 = 3, level 2 = 5, level 3 = 8 score points (`scoring.hintCosts`).

### 2.6 Final and score
- In `play` each player may vote `final`. When both votes are on: phase `final`. One-way; no node can be opened any more. Pins and marks still work.
- In `final` both phones show the same five questions. `answer` sets the shared answer of one question and clears both locks. `lock on` is rejected with `incomplete` unless all five are answered. When both locks are on: phase `done`, `finishedAt = now`, the result is computed.
- Score, an integer 0..100:
  - `base` = sum of `points` of the questions answered correctly (who 40, how 15, why 15, when 10, source 10);
  - `dawnBonus` = 10 if `spent <= budget`, else 0;
  - `hintPenalty` = sum of the costs of all hints shown;
  - `overtimePenalty` = `min(20, 2 * max(0, spent - budget))`;
  - `score = clamp(base + dawnBonus - hintPenalty - overtimePenalty, 0, 100)`.
- Stars and title: the first entry of `scoring.stars` with `score >= min` (85 → 3, 60 → 2, 35 → 1, else 0). If «who» is wrong, only entries with `stars <= 1` are considered (so a pair that names the wrong culprit gets at most one star).
- In `done` both may vote `again`. When both are on: a new game in phase `brief` with the roles swapped.

### 2.7 Sizing (why this is 30 minutes)
- Scout: 15 nodes, 684 words. Scribe: 14 nodes, 654 words. About 45 words a card.
- Total cost of all paid nodes: 31 marks. Essential path: 22. Budget: 26. So the couple opens about 23 of 27 paid nodes and must skip a few side tracks.
- Both read in parallel, then talk: about 12 rounds of 1.5 minutes = 18-20 minutes, plus 2 minutes of briefing, 4 minutes for the final and 3 for the epilogue. Expected 27-32 minutes; a stuck pair is pulled forward by hints, so 40 is the ceiling.

## 3. Screens and flows

One portrait layout, 360x640 minimum. No horizontal scroll. All touch targets at least 44x44 px. Body text 16 px minimum, card text 17 px. Every screen is a single vertical scroller with a fixed header and (in the game) a fixed bottom tab bar. Routing is by state, not by URL: no session → Title; in a room without a game → Lobby; `view.phase` → Brief / Game / Final / Result.

### 3.1 Title (`data-testid="title-screen"`)
```
+----------------------------------+
|        (candle, flickering)      |
|       Опівнічний гарбуз          |
|     Детективна ніч на двох       |
|  Гоґвортс. Ніч проти Гелловіну…  |
|                                  |
|  Твоє ім'я                       |
|  [ Оля________________ ]         |
|                                  |
|  [      Створити гру       ]     |
|                                  |
|  Ігри в цій мережі               |
|  [ Гра 1111 · Андрій чекає  > ]  |
|                                  |
|  Код гри  [ 1111 ] [Приєднатися] |
|                                  |
|  Двоє гравців, два телефони…     |
|  (Один пристрій (перевірка))     |  <- only with ?debug or ?solo
+----------------------------------+
```
- The socket opens as soon as the screen mounts; the open-rooms list comes from `rooms` frames.
- If `localStorage` holds a session (`det.session`), the client rejoins automatically and skips this screen. If the rejoin is rejected (`no_room`, `bad_token`) the stored session is dropped and the Title is shown.
- Name: max 16 characters, saved to `localStorage` (`det.name`), default `UK.defaultName`.
- `?room=1111` prefills the code.

### 3.2 Lobby and briefing (`lobby-screen`, `brief-screen`)
Lobby = in a room, partner not seated yet: the code in big digits, `UK.lobbyWaiting`, a Leave button.
Briefing = phase `brief`:
```
+----------------------------------+
| <  Справа            Код 1111    |
|----------------------------------|
| Гоґвортс, ніч проти Гелловіну…   |   intro[0..2], parchment card
| …                                |
|----------------------------------|
| Твоя роль                        |
| [ СЛІДОПИТ · на місці події    ] |   role card, role colour
| Ти ходиш теплицями й замком…     |
| Роль напарника: Книжник (Андрій) |
| [    Помінятися ролями     ]     |
|----------------------------------|
| Як грати (6 short lines)         |
|----------------------------------|
| [         До справи!          ]  |   sticky bottom button
| Андрій вже напоготові.           |
+----------------------------------+
```

### 3.3 Game (`game-screen`), phase `play`
```
+----------------------------------+
| (candle) Зараз 01:15             |  header, 56 px, fixed
|          До світанку 5 год 45 хв |  [?] hint button -> Notebook/hints
|----------------------------------|
| СЛІДОПИТ · Ти: 4 з 15            |
| Книжник: 5 з 14                  |
|----------------------------------|
| ТЕПЛИЦЯ №3                       |  place header (sticky within list)
| [ Під лавою            15 хв  >] |  available node, «нове» badge if fresh
| [ Тачка й дахові…      15 хв  >] |
|  · Двері й замок           (ok)  |  opened node (tap = reread), dimmer
|  · Грядка «Гетьмана»   (pinned)  |
| ПОДВІР'Я Й ТЕПЛИЦЯ №1            |
| [ Шалик під вікном…    15 хв  >] |
| …                                |
|----------------------------------|
| [ Слідство ] [ Записник ] [Фінал]|  bottom tabs, 56 px, fixed
+----------------------------------+
```
- The list is grouped by place (`view.places` order). Inside a place: available nodes first (case order), then opened ones (oldest first). A place with no available and no opened nodes is not shown.
- The first tab is labelled «Слідство»; its inner heading is `UK.tabScout` / `UK.tabScribe`.
- Tapping an available node opens the **node sheet** (bottom sheet, full width, max 85% height):
```
+----------------------------------+
| Під лавою                    [x] |
| Теплиця №3                       |
|                                  |
| [      Оглянути · 15 хв      ]   |
+----------------------------------+
```
  For a locked node the sheet shows `lock.prompt` and either a 3x4 digit keypad with a 2-cell display (`code`) or a list of option buttons (`choice`); tried values are listed/disabled; `UK.lockAskPartner` under it; the button is `UK.btnTry`.
  A wrong guess: the sheet shakes, shows `lock.wrongText` and `UK.lockWrongCost`, the option becomes disabled.
- After a successful `open` the sheet turns into the **card**:
```
+----------------------------------+
| ПІД ЛАВОЮ                    [x] |
| Теплиця №3                       |
|----------------------------------|
| Під лавою, куди збігали краплі,  |   parchment, 17 px, line-height 1.45
| лежить порожній флакон. На       |
| шийці мотузочка з биркою…        |
|----------------------------------|
| Перекажи це напарникові вголос.  |
| [  (pin)  До записника        ]  |
+----------------------------------+
```
- Toasts (top, 4 s, tap to dismiss), derived by diffing consecutive views:
  - a new id in `available` with `fresh: true` → `UK.toastUnlockedByPartner`;
  - a new id in `available` with `fresh: false` → `UK.toastUnlockedBySelf`;
  - `view.gifts` grew → `UK.toastPartnerGotNew`;
  - `view.hints` grew → `UK.toastHint`.
- When the «Слідство» tab is visible, the client sends `seen` for every fresh node rendered on screen after 1.5 s.
- Candle: an SVG candle in the header whose body height is `max(0, budget - spent) / budget`; flame flickers (CSS), disabled under `prefers-reduced-motion`. After dawn the candle is a stub and the header shows `UK.clockDawn` on a pale-dawn gradient.

### 3.4 Notebook tab
```
+----------------------------------+
| Спільний записник                |
| Його бачите ви обоє.             |
|----------------------------------|
| Кого перевіряємо                 |
| [Тедді Барлоу        (невідомо)] |  tap cycles 0 -> 1 -> 2 -> 0
|  Шостий курс, Гафелпаф…          |
| [Мірабель Окс         (підозра)] |
| …                                |
|----------------------------------|
| Прикріплені факти                |
| (Слідопит) Порожній флакон із…   |  own pins have an (x) unpin
| (Книжник) Дощ ішов із 21:40…     |
|----------------------------------|
| Підказки                         |
| Куди дивитися: Краплі на грядці… |
| [ Підказка · мінус 5 балів ]     |  confirm dialog before sending
+----------------------------------+
```
A dot on the tab when the notebook changed since it was last opened.

### 3.5 Final tab
- Phase `play`: `UK.finalTeaser`, `UK.finalVoteWarn`, the vote button, and who has voted.
- Phase `final` (the tab bar is replaced by the final screen, `final-screen`; a «Мої картки» button opens the read-only list of my opened cards, and the notebook stays reachable):
```
+----------------------------------+
| Час відповідати                  |
| Відповіді спільні…               |
|----------------------------------|
| 1. Хто забрав «Гетьмана»…?       |
| ( ) Тедді Барлоу                 |
| (o) Мірабель Окс                 |   shared selection, updates live
| ( ) Нелл Твіґ                    |
| ( ) Ґідеон Скрип                 |
| 2. Коли гарбуз зник…?            |
| …                                |
|----------------------------------|
| [        Підтверджую         ]   |  sticky; disabled until all answered
| Андрій підтверджує. Твоє слово.  |
+----------------------------------+
```

### 3.6 Result (`result-screen`), phase `done`
Top: stars (0-3, SVG), the title, `UK.scoreLine`, `UK.minutesLine`. Then the epilogue paragraphs on parchment. Then «Ваші відповіді»: per question the chosen option, the correct option, ok/miss, points, and `explain`. Then bonus and penalties. Then «Чого ви не побачили»: `result.missed` (title + pin, grouped by role). Then the «again» vote and «На головну».

### 3.7 Connection states
- A thin banner under the header: `UK.reconnecting` while the socket is down; `UK.partnerAway` while the partner's seat is disconnected. The game stays usable while the partner is away (it is co-operative and turnless).
- Screen wake lock while in a game (copy `express/src/platform/wakeLock.ts`).

## 4. State model and engine

Types: `src/shared/types.ts` (given). The engine is pure, has no I/O and no randomness.

```ts
// src/engine/engine.ts
export function newGame(c: CaseData, roles?: [Role, Role]): GameState;          // phase 'brief'
export function applyIntent(c: CaseData, s: GameState, seat: Seat, intent: Intent, now: number): IntentOutcome;
// src/engine/view.ts
export function viewFor(c: CaseData, s: GameState, seat: Seat): GameView;
// src/engine/score.ts
export function resultOf(c: CaseData, s: GameState): Result;                     // only meaningful in 'done'
// src/engine/hints.ts
export function nextHint(c: CaseData, s: GameState): { milestone: string; level: 1 | 2 | 3; cost: number; text: string } | null;
// src/engine/solver.ts
export function solve(c: CaseData, nodeIds: string[]): Record<string, string[]>;  // port of scripts/check-case.mjs
// src/content/case.ts  (server, engine, tests, solo chunk; NEVER imported by the online UI code path)
export const CASE: CaseData;                                                      // case.json, shape-checked at load
```

`applyIntent` never mutates its input. Phase table (anything else: `bad_phase`):

| Intent | Phase | Checks, in order | Effect |
|---|---|---|---|
| `swap` | brief | | roles reversed, `ready = [false,false]` |
| `ready` | brief | | sets my flag; both on → start (2.1) |
| `open` | play | node exists and `role === myRole` else `not_yours`; opened → `already_open`; not available → `not_available`; lock rules (2.3) | 2.3 |
| `seen` | play | | removes the node from `fresh` (silently ok if absent) |
| `pin` | play, final | node of my role and opened else `not_open` | add/remove in `pins` |
| `mark` | play, final | suspect exists and mark in 0..2 else `unknown` | sets `marks[suspect]` |
| `hint` | play | `nextHint` null → `no_hints` | appends to `hints` |
| `final` | play | | sets my vote; both on → phase `final`, `answers` all null |
| `answer` | final | question and option exist else `unknown` | sets answer, `locked = [false,false]` |
| `lock` | final | `on` and some answer null → `incomplete` | sets my lock; both on → `done` |
| `again` | done | | sets my vote; both on → `newGame(c, [roles[1], roles[0]])` |

Every accepted intent increments `seq`.

## 5. Redaction (what a phone may know)

`viewFor(c, s, seat)` builds everything a phone gets. Rules:

1. `available`: only nodes of my role; title, place, cost, lock **without `answer` and without `wrongText`**, `tried` values, `fresh`.
2. `opened`: only nodes of my role; with `text` and `pin`.
3. Of the partner's nodes: only two counts (`partner.opened`, `partner.total`). No ids, no titles.
4. `pins`: the pin line of every pinned node of either role.
5. `questions`: `null` until phase `final`; then text and options (never `answer`, `explain`, `props`).
6. `result`: `null` until `done`; then everything (epilogue, correct answers, missed nodes of both roles).
7. `gifts`: the number of partner-role nodes unlocked by nodes I opened (a count only; the UI uses it for the «розкажи про знахідку» toast).
8. Facts, `essential`, `unlocks`, milestone definitions and hint texts not yet taken never leave the hub.
9. The online client bundle must not contain case text. `src/content/case.json` is imported only by `src/content/case.ts`, which is imported only by the server, the engine tests and `src/session/localSession.ts`; the UI loads `localSession` through `await import()` so the case lands in its own chunk that an online phone never requests. A build test checks this (10.4).

## 6. Wire protocol

`src/shared/wire.ts` (WS2 writes it; JSON text frames over WebSocket at `/ws`):

```ts
export const WIRE_VERSION = 1;
export const WIRE_LIMITS = { frameBytes: 16384, nameChars: 16, rooms: 20, msgsPerSec: 20, burst: 40,
  pingMs: 5000, deadMs: 15000, roomIdleMs: 24 * 3600 * 1000 } as const;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export type RoomError = 'bad_version' | 'bad_frame' | 'no_room' | 'room_full' | 'bad_token' | 'limit_reached' | 'rate_limited' | 'not_in_room';
export interface RoomView {
  code: string; rev: number;
  seats: [{ name: string; connected: boolean } | null, { name: string; connected: boolean } | null];
  game: GameView | null;                  // already redacted for the receiver
}
export type C2S =
  | { t: 'hello'; v: 1 }
  | { t: 'create'; name: string }
  | { t: 'join'; code: string; name: string }
  | { t: 'rejoin'; code: string; token: string }
  | { t: 'intent'; intent: Intent }
  | { t: 'leave' }
  | { t: 'pong' };
export type S2C =
  | { t: 'welcome'; app: 'det-hub'; v: 1 }
  | { t: 'rooms'; open: { code: string; name: string }[] }   // to sockets outside a room, on every change
  | { t: 'seated'; code: string; seat: Seat; token: string }
  | { t: 'state'; room: RoomView }                           // after every accepted change, to both seats, each with its own view
  | { t: 'wrong'; node: string; text: string }               // to the acting seat only, right before the state frame
  | { t: 'rejected'; error: IntentError | RoomError }
  | { t: 'ping' };
```

Room rules (differences from express are marked **new**):
- `create`: new room, the creator takes seat 0. The first room on a hub gets the home code (`1111` by default, `--code` to change, `--code off` to disable); later rooms get a random 4-letter code.
- `join`: takes the empty seat. **New:** if both seats are taken, `join` takes over a seat whose socket is disconnected (lowest index) and issues a new token; if both are connected → `room_full`. This is how a phone that lost its storage gets back in.
- The game is created (`newGame`, phase `brief`) the first time both seats are filled, and is never recreated by a later join.
- `rooms` lists every room where `join` would succeed, with the name of the player who is seated (or was seated last).
- `rejoin`: token match → the socket takes the seat (a previous socket of that seat is closed).
- `leave`: frees the seat (its token is forgotten). A room with both seats free is deleted.
- `intent`: parsed strictly (`parseIntent`, unknown fields or types → `bad_frame`), then `applyIntent(CASE, game, seat, intent, now)`.
- Ping/pong, rate limit, idle expiry (24 h), max 20 rooms: as in express.

## 7. The fact model and the solver

A world is one option per question (`who`, `when`, `how`, `source`, `why`). Clues carry facts (`Fact` in `types.ts`); question options may carry definitional `props` (known to both halves). `solve(case, nodeIds)` returns the surviving options per question, given only the facts of the listed nodes:

1. Start with all options of every question.
2. Known properties = option `props` + every `is` fact.
3. Every `not` fact removes its option.
4. Every `req {q,p,v}` removes each option of `q` whose known `p` is a different value. An option with unknown `p` survives (open world).
5. If exactly one `when` option survives, every `alibi {o, slots}` whose `slots` contain it removes suspect `o` from `who`.
6. `claim` and `refute` are not constraints: a claim is a self-reported alibi (the culprit's log), and the checker only requires that every claim is refuted by some node.

Consequence used by the design: scout nodes carry `req`/`not`, scribe nodes carry `is`/`alibi`, so no suspect can fall to one half.

`scripts/check-case.mjs` asserts (and `src/engine/solver.test.ts` must assert the same with the TS port):
- (a) all nodes → exactly the declared answer for all five questions; the essential nodes alone → the same;
- (b) scout nodes only → 4 suspects left, and more than one option for `when` and `how`;
- (c) scribe nodes only → 4 suspects left, and more than one option for `when` and `how`;
- the time route alone (no office nodes) leaves exactly Mirabel and Skryp; without the scout parts of both routes, or without the scribe parts of both routes, «who» stays open; Mirabel survives without the office nodes and without the register;
- graph: every node is reachable; each locked node is unlocked only by nodes of the other role and the lock answer appears in the text of an unlocking node;
- size: every text is 30-75 words, reading load of the two roles differs by at most 150 words, essential cost ≤ budget − 4, total cost > budget, points + dawn bonus = 100.

`why` and `source` are honestly not symmetric (the Scout can settle them once the pumpkin and the tag are found), but the Scout reaches those nodes only through the Scribe's records.

## 8. Hub, persistence, reconnect

Copy from express and strip the two-ruleset machinery: `server/hub.ts`, `rooms.ts`, `store.ts`, `static.ts`, `lanInfo.ts`, `qrcode-terminal.d.ts`, `testkit.ts`.

- Default port **5195** (`HUB_PORT` in `src/shared/constants.ts`); `PORT` env and `--port` as in express. CLI flags identical to express: `--port --host --dist --data --no-static --no-qr --no-save --code`.
- Banner: `BANNER_TITLE`, urls, QR, `BANNER_HELP`, `BANNER_CODE` from `uk.ts`.
- `/healthz` → `ok`. Static files from `dist/`.
- Persistence: one file `.rooms/<CODE>.json` per room, atomic write (tmp + rename), debounced 200 ms, flushed on close:
  ```ts
  interface SavedRoom { v: 1; code: string; seats: [{ name: string; token: string } | null, { name: string; token: string } | null];
    game: GameState | null; savedAt: number }
  ```
  Saved after every accepted change. On start every valid, fresh file is restored; a file whose `game.caseId !== CASE.id` or `game.v !== 1` is skipped. Corrupt files are skipped, never fatal.
- Reconnect: the client keeps `{ code, token }` in `localStorage` key `det.session`, reconnects with backoff (copy `express/src/session/socket.ts`) and sends `rejoin`. A hub restart is the same path: the room is restored from disk, the phones rejoin by themselves, the game continues at the same state.

## 9. Client

React 18 + zustand, same structure as express but one game only.

```
src/main.tsx, src/App.tsx
src/shared/      types.ts (given), wire.ts, constants.ts, session.ts
src/content/     case.json (given), case.ts, uk.ts (given)
src/engine/      engine.ts, view.ts, score.ts, hints.ts, solver.ts (+ tests)
src/session/     socket.ts, onlineSession.ts, localSession.ts, fakeSocket.ts (+ tests)
src/state/       store.ts (zustand: session snapshot, ui state), profile.ts (name, saved session)
src/game/        sessionHost.ts (creates/holds the session), debugApi.ts
src/platform/    wakeLock.ts, viewport.ts
src/ui/screens/  TitleScreen, LobbyScreen, BriefScreen, GameScreen, FinalScreen, ResultScreen
src/ui/components/ Candle, NodeList, NodeSheet, Keypad, Notebook, Toasts, Stars, ConnectionBanner, Icons
src/styles/      tokens.css, base.css, game.css
server/          hub.ts, rooms.ts, store.ts, static.ts, lanInfo.ts (+ tests)
e2e/             helpers.ts, solution.ts, *.spec.ts
```

### 9.1 Session interface (`src/shared/session.ts`, WS1 writes it)
```ts
export interface Snapshot {
  status: 'idle' | 'connecting' | 'lobby' | 'game';       // lobby = seated, game === null
  link: 'online' | 'reconnecting' | 'offline' | 'local';
  code: string | null; seat: Seat;
  names: [string | null, string | null]; connected: [boolean, boolean];
  rooms: { code: string; name: string }[];
  view: GameView | null;
  lastError: string | null;                               // IntentError | RoomError, cleared by the next accepted change
  lastWrong: { node: string; text: string; n: number } | null;   // n increments so the UI can react to repeats
}
export interface Session {
  get(): Snapshot;
  subscribe(fn: (s: Snapshot) => void): () => void;
  create(name: string): void;
  join(code: string, name: string): void;
  send(intent: Intent): void;
  leave(): void;
  dispose(): void;
  setSeat?(seat: Seat): void;                             // local session only
}
```

### 9.2 One-device mode
`?solo` (or the Title button, shown only with `?debug` or `?solo`) starts `localSession`: the engine runs in the browser, the state is kept in `localStorage` (`det.solo`), and a fixed strip above the tab bar shows `UK.soloBanner` and a switch button (`data-testid="solo-switch"`) that flips the seat (`setSeat`). The view is always `viewFor(state, currentSeat)`. `ready`, `final`, `lock` and `again` votes must still be given from both seats. No hub is needed, so it also works under `npm run dev`.

### 9.3 Debug API (`?debug`, `window.__det`)
```ts
interface DetDebug {
  state(): Snapshot;
  view(): GameView | null;
  send(intent: Intent): Promise<void>;        // resolves on the next state/rejected/wrong for this client
  open(node: string, value?: string): Promise<void>;
  walk(): Promise<string[]>;                  // opens every available node of my role that has no lock, repeats until none is left; returns the ids
  solo: { start(): Promise<void>; seat(seat: 0 | 1): void };
  net: { cut(ms: number): void };             // closes the socket and blocks reconnecting for ms
}
```
The debug API never contains answers; e2e reads them from `case.json` in Node (`e2e/solution.ts`).

### 9.4 Look
Same family as express (night sky, parchment cards, Caveat for display, Alegreya for body; `@fontsource` packages, no CDN), own mood: candlelight and ink. SVG and CSS only.

```css
:root {
  --night-0: #120e1f; --night-1: #1b1530; --night-2: #2b2145;
  --parchment: #efe0bd; --parchment-shade: #d8c294; --parchment-edge: #b99f6a;
  --ink: #2a1f3a; --ink-soft: #5d5070;
  --candle: #f2b25c; --flame: #ffd98a; --ember: #e2703a;
  --moss: #6f9a6a;      /* Scout accent */
  --lapis: #6d8fc9;     /* Scribe accent */
  --wax: #b5412f;       /* suspicion, wrong guess */
  --ok: #4fae7d;        /* cleared, correct */
  --dawn: #f0c9a8;
  --font-display: 'Caveat', cursive; --font-body: 'Alegreya', serif;
  --safe-t: env(safe-area-inset-top, 0px); --safe-b: env(safe-area-inset-bottom, 0px);
  --ease: cubic-bezier(.2, .8, .2, 1);
}
```
- Background: vertical gradient night-0 → night-2 with a soft radial candle glow behind the header candle. Cards: parchment with a 1 px `--parchment-edge` border, 14 px radius, slight inner shadow; card text in `--ink`.
- Available nodes: parchment-shade pills with the role accent on the left edge. Opened nodes: transparent rows with parchment text at 70% opacity. «нове»: a small `--candle` badge with a gentle pulse.
- Role colour is never the only signal: the role name is always written.
- Icons: inline SVG (pin, key, footprints, book, quill, star, candle). No emoji in the UI.
- Motion: sheet slide-up 200 ms, toast fade, candle flicker; all off under `prefers-reduced-motion`.
- Contrast at least 4.5:1 for text.

## 10. Project setup

`detective/package.json` (versions pinned to what express uses):
```json
{
  "name": "opivnichnyi-harbuz",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "typecheck": "tsc -b --noEmit",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "check-case": "node scripts/check-case.mjs",
    "hub": "tsx server/hub.ts --no-static",
    "lan": "npm run build && tsx server/hub.ts"
  },
  "dependencies": {
    "@fontsource/alegreya": "5.3.0", "@fontsource/caveat": "5.3.0", "qrcode-terminal": "0.12.0",
    "react": "18.3.1", "react-dom": "18.3.1", "ws": "8.23.1", "zustand": "4.5.5"
  },
  "devDependencies": {
    "@playwright/test": "1.63.0", "@types/node": "22.10.2", "@types/react": "18.3.12", "@types/react-dom": "18.3.1",
    "@types/ws": "8.18.2", "@vitejs/plugin-react": "4.3.4", "tsx": "^4.19.2", "typescript": "5.6.3",
    "vite": "5.4.11", "vitest": "2.1.8"
  }
}
```
- Every script is a plain command chain with `&&` only (works in PowerShell through npm). No `rm`, no env-var prefixes, no shell globs.
- `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `index.html`, `.gitignore`: copy from express; add `"resolveJsonModule": true` to both tsconfigs; add `scripts` to the node tsconfig `include` only for `.ts` files (the `.mjs` checker is not type-checked).
- `vite.config.ts`: as express, `base: './'`, dev port **5197**, proxy `/ws` → `ws://localhost:5195`, preview port 4197, vitest `include: ['src/**/*.test.ts', 'server/**/*.test.ts']`.
- `playwright.config.ts`: as express; `E2E_PORT` default **4195**; data dir `.rooms-e2e`; projects `desktop` (1280x800, not `@small`), `small` (360x640, mobile, touch, `@small` only), `portrait` (Pixel 7, `@portrait` only); `webServer.command`: `node -e "require('fs').rmSync('.rooms-e2e',{recursive:true,force:true})" && npx vite build && npx tsx server/hub.ts --port ${PORT} --host 127.0.0.1 --no-qr --data .rooms-e2e`.
- `package-lock.json` is committed (the user runs `npm ci`).
- Windows run: `cd $HOME\YearPercentageBot`, `git pull`, `cd detective`, `npm ci`, `npm run lan`; phones open `http://<laptop-ip>:5195/`.

## 11. Test plan

### 11.1 Unit (vitest, `src/engine/*.test.ts`)
- `solver.test.ts`: everything listed in section 7.
- `engine.test.ts`: start opens the auto nodes and exposes exactly the start nodes; `open` cost, unlocks, `fresh` only for partner-unlocked nodes; `not_yours`, `not_available`, `already_open`; lock: `need_value`, `bad_value`, wrong guess charges once, `already_tried` charges nothing, right value opens; overtime allowed; `swap` clears ready; final is one-way; `answer` clears locks; `incomplete`; `again` swaps roles; the input state is never mutated.
- `hints.test.ts`: order of milestones, levels 1-3, a done milestone is skipped, `final` as the fallback, `no_hints` after everything.
- `score.test.ts`: perfect run = 100 and 3 stars; each penalty; clamp; who-wrong cap; `missed` lists exactly the unopened nodes; `minutes`.
- `view.test.ts` (redaction): for a scripted full game, at every step the JSON of the scout's view contains no text, pin (unless pinned) or title of any scribe node and vice versa; no `answer`, `wrongText`, `explain`, `facts`, `essential` or `unlocks` key anywhere before `done`; `questions` null before `final`.
- A scripted "golden path" helper (`src/engine/testkit.ts`): opens the essential nodes in a valid order with the right lock values, used by engine, score and hub tests. It must end with `spent === 22`.

### 11.2 Hub (vitest, `server/*.test.ts`, fake sockets as in express `testkit.ts`)
- create/join/rejoin/leave, home code 1111, `room_full`, takeover of a disconnected seat, each seat receives its own view, `wrong` frame goes only to the actor, strict `parseFrame`/`parseIntent`, rate limit.
- `store.test.ts`, `restore.test.ts`: save, atomic write, restore mid-game with identical views, stale `caseId` skipped, corrupt file skipped.
- `static.test.ts`, `lanInfo.test.ts`: copied and adapted.

### 11.3 End-to-end (Playwright, two browser contexts = two phones)
`e2e/helpers.ts`: `openPhone(browser, name)`, `dbg(page, fn)` as in express, `seatTwo()` that creates on one page and joins on the other. `e2e/solution.ts` reads `case.json` and exports the golden path, lock answers and final answers.
- `happy.spec.ts`: two contexts; create + join via the room list; both ready; the scout page shows only scout nodes and the scribe page only scribe nodes; walk the golden path partly by taps, partly by `__det.open`; the code keypad (47) and the door choice are done by real taps; pin on one page appears on the other; both vote final; answers by taps; both lock; both pages show 3 stars and the epilogue.
- `locks.spec.ts`: a wrong code costs 15 minutes and shows the wrong text; the tried value is disabled; the right one opens.
- `reconnect.spec.ts`: mid-game `net.cut(3000)` on one page → banner on both → recovers with the same state; page reload → same seat and state; **hub restart is covered by `restore.test.ts`**, not by Playwright.
- `solo.spec.ts`: `/?solo&debug`, play to the result on one page with the seat switch.
- `layout.spec.ts` `@small`: at 360x640 on Title, Brief, Game (list, sheet, keypad, card), Notebook, Final, Result: `document.documentElement.scrollWidth <= 360`; every `button`, `[role=button]`, `input` visible on screen has a box of at least 44x44; no text node is clipped horizontally.
- `hints.spec.ts`: a hint taken on one page shows on both and the result lists the penalty.
Do not run `playwright install`; if browsers are missing, report it and rely on the unit and hub tests.

### 11.4 Build leak test
`scripts/check-bundle.mjs` (run after `vite build`, part of WS4's checklist and callable as `node scripts/check-bundle.mjs`): the entry chunk referenced from `dist/index.html` and every chunk it imports statically must not contain the strings `Кишеньковий` or `кнарл`; some other chunk in `dist/assets` must.

## 12. Workstreams

Order: **WS1 → (WS2 ∥ WS3) → WS4.** Each agent commits on its own branch from the previous result; nobody edits files owned by another stream except WS4.

### WS1. Core (scaffold, engine, solver, local session)
Owns: `package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.ts`, `index.html`, `.gitignore`, `public/` (favicon, manifest), `src/shared/` (`constants.ts`, `session.ts`), `src/content/case.ts`, `src/engine/**`, `src/session/localSession.ts` (+ test), a placeholder `src/main.tsx` that renders the title string so the build passes.
Done when: `npm ci`, `npm run typecheck`, `npm test`, `npm run build` and `npm run check-case` all pass; tests of 11.1 exist and pass; `localSession` can play the golden path to `done` in a unit test.

### WS2. Hub and online session
Owns: `server/**`, `src/shared/wire.ts`, `src/session/socket.ts`, `onlineSession.ts`, `fakeSocket.ts` (+ tests).
Done when: tests of 11.2 pass; `npm run hub` starts on 5195 and prints the banner; a scripted two-socket game over a real hub (in a vitest test with `startHub({ port: 0 })`) reaches `done`, is killed mid-game and restored from disk with the same views.

### WS3. UI
Owns: `src/main.tsx`, `src/App.tsx`, `src/state/**`, `src/game/**`, `src/platform/**`, `src/ui/**`, `src/styles/**`.
Develops against `localSession` (`?solo`), wires `onlineSession` through the `Session` interface (if WS2 is not merged yet, behind a dynamic import with the same interface).
Done when: all screens of section 3 exist with the listed `data-testid`s (`title-screen`, `lobby-screen`, `brief-screen`, `game-screen`, `final-screen`, `result-screen`, `tab-investigate`, `tab-notebook`, `tab-final`, `node-<id>`, `sheet`, `btn-open`, `keypad-<digit>`, `choice-<id>`, `card-text`, `btn-pin`, `btn-hint`, `btn-ready`, `btn-swap`, `btn-final-vote`, `answer-<q>-<option>`, `btn-lock`, `solo-switch`, `candle`, `clock`, `toast`); the solo game is playable start to result at 360x640 with no horizontal scroll; `window.__det` works; every string comes from `uk.ts` or from the view.

### WS4. Integration, e2e, README
Owns: `e2e/**`, `playwright.config.ts`, `scripts/check-bundle.mjs`, `README.md` (Ukrainian how-to-play for the couple at the top: install, `npm run lan`, the two roles, no spoilers; a short English dev section below), `docs/DEVIATIONS.md` (anything built differently from this plan, with the reason). May fix bugs in any file.
Done when: `npm run typecheck`, `npm test`, `npm run build`, `node scripts/check-bundle.mjs`, `npm run test:e2e` pass (or e2e is reported as not runnable for lack of browsers); `npm run lan` serves the game and two browser windows complete the case; screenshots of every screen at 360x640 are saved to `docs/screens/`.

## 13. Decisions that are closed

- One case, no case picker, no bot, no sound, no real-time timer. Wall-clock minutes are shown only in the result.
- No free-text input anywhere in the game except the player name and the room code.
- Hints need no partner confirmation: they show on both phones, which is enough of a shared decision.
- The final is one attempt. Replay exists only as "again with swapped roles".
- No accounts, no analytics, nothing leaves the LAN.
