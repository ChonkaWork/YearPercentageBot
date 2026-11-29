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
