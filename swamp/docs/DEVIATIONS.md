# Відхилення від плану

## WS1

Правил, чисел, текстів, набору плиток і ваг ботів не змінено. Жоден із наданих файлів (`src/shared/*`, `src/content/*`, `src/engine/land.ts`, `src/ai/bots.ts`, `scripts/*`) не змінювався.

- `newGame` у фазі `setup` уже виставляє `order = [first, other, other, first]` (план каже лише про `round = 0`), щоб екран налаштувань міг показати чергу першого кола з вигляду.
- Після останнього ходу гри (`phase: 'done'`) `pick` скидається на 0, `round` лишається 8, `row` лишається з усіма власниками, `order` не змінюється.
- Допоміжний файл `src/engine/testutil.ts` (спільні помічники для тестів рушія, ботів і локальної сесії) не згаданий у плані.
- Вікно `desktop` у `playwright.config.ts` виключає і `@small`, і `@portrait` (у плані так і сказано, у express було лише `@portrait`).
# Deviations from docs/PLAN.md

## WS2 (hub and online session)

- `Rooms` takes a `seed` option (`--seed N` on the CLI, `HubOptions.seed`). The first game of a room is dealt from `N`; a rematch from `N + game - 1` where `game` is the number of the new game. Without it each room draws `crypto.randomInt(2 ** 31)`.
- `Rooms` replaces the finished game with `rematchOf` itself, right after an accepted `again` that completes the vote (PLAN 5, 6). `--seed` is validated as an integer in 0..2147483647.
- Restore check (`plausibleGame`) skips a file when `v !== 1`, `setId !== TILE_SET.id`, the phase is unknown, `deck`, `row` or `lands` have the wrong shape, or `viewFor` throws for either seat.
- `src/session/fakeSocket.ts`: `sampleGameView` is a literal setup-phase view (no engine import), so the session tests do not depend on WS1.
- `onlineSession` fills `mode: 'online'` and `bot: null` in every snapshot; detective's `lastWrong` and the `wrong` frame do not exist here. Its seat record key is `STORAGE.session` (`swamp.session`).
- The e2e specs (`hub-game`, `reconnect`) were written before the UI existed. They are typechecked, not run (no browser installed, WS3 not merged). The test ids they tap are an assumption, all in the `ID` table of `e2e/helpers.ts`: `btn-create`, `room-code`, `room-item-<code>`, `code-input`, `btn-join`, `btn-ready`, `tile-<id>`, `cell-<x>-<y>` (half `a` cell, hut-relative), `btn-rotate`, `btn-confirm`, `btn-again`, `net-banner`, plus the five screen ids of PLAN 3. The player name is preset through `localStorage['swamp.name']` as a plain string.
- Launcher card text in `hub/index.html` is mine: «Болото на двох: добираєш плитки, будуєш землю, заманюєш вогники. Кімната 1111 або проти бота.»

## WS3 (screens, board, reveal)

- Small HUD captions are 13-14 px, not 16: the slot captions under the row tiles («1-й у черзі», 76 px wide), the row labels, and the hint line under the turn strip. All reading text (turn line, toasts, sheets, buttons, table) is 16 px or more. The 360x640 vertical budget needs it.
- The turn strip is two lines (turn text and order chips, then a 14 px hint line), about 48 px instead of 32, because `UK.placePickSpot` and `UK.placeAdjust` are too long for one line next to the order chips. The hint also carries `UK.tryOn` and `UK.viewingTheirs`. The row block is ~118 px as planned; the board gets what is left (about 290 px at 560 px usable height, 370 px at 640).
- The next-row tiles are 44x44 buttons with the 44x22 tile centred in them (not tappable for picking, they only show the terrain names), so that every button meets 44 px. The label «Наступне коло» sits on the same line.
- The gain chip near the ghost is an HTML overlay over the board, not SVG text, so its text stays 15 px at every window size.
- `rotate`/`confirm`/`undo` and the two land buttons share one action bar; Undo and Rotate are icon buttons with `aria-label`s, Confirm carries the text.
- The partner's name is also present as visually hidden text in the header score chips (accessibility, and the WS2 reconnect spec reads it from the game screen).
- Test ids follow the guesses in WS2's `ID` table, no edits to it: `net-banner` is used for both the reconnecting/offline banner and the partner-away banner (`data-kind="partner-away"`). Others added: `tile-<id>`, `cell-<x>-<y>` (with `data-glow`, `data-filled`), `ghost` (`data-cells`, `data-dir`), `gain-chip`, `hint`, `turn-text`, `nospot-sheet`, `btn-drown`, `btn-menu`, `howto-sheet`, `final-table`, `winner-banner`, `total-<seat>`, `reveal-caption`, `btn-skip`, `btn-replay`, `btn-title`.
- Seats on the result screen: the viewing player is always the left land and the left column (hotseat: seat 0). The plan drew seats by number; "each from its own side" (pillar 2) reads better this way.
- The reveal dims the non-lit cells with a dark overlay (35% visible) instead of changing opacity per cell; the region outline is an SVG path of the region's outer edges. The `head` and `cosy` steps glow the hut, `frugal` outlines the whole land. Before the first step there is a 500 ms lead.
- Debug additions beyond PLAN 8.1: `?botdelay=N` (bot think time, for tests), `?fixture=setup|mid|partner|last|nospot|done` (with `?debug`: a static session over a real engine state, intents are applied to it by the engine, no bot); `autoAll` also waits for the bot's answer in bot mode and keeps going through hotseat seat flips.
- `?bot=` and `?hotseat` start at once; in those modes the Title never opens a hub socket.
- The how-to legend shows wisps on every other terrain sample (a legend of what a wisp looks like); terrain notes are the given copy.
- No `@fontsource` latin-ext, only `cyrillic` and `latin` files, as planned. No external requests: the build loads nothing except `/ws`.

