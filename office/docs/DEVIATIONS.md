# Deviations from the plan

Append only. One section per workstream.

## WS1

- No engine, battle, view, bot, card or copy change was needed: no bug found. `npm run sim` (1000 games per series) printed exactly the same output as `docs/balance-run.txt`, and `npm run cards` reproduces `docs/CARDS.md` byte for byte.
- `src/engine/testkit.ts` is a test helper that lives next to the engine (the plan lists no file for it). Nothing in the app imports it.
- `localSession.ts` extras beyond the plan: it exports `readSavedLocal()` and `botName(level)` for the title screen; if the human picks the branch the bot sits on during setup, the bot moves to a free branch instead of answering `branch_taken`; a saved game that fails to parse, has another version or holds a card id this build does not know is ignored and a new game starts. `readyMs: 0` means the bot says ready as soon as it has hired (no timer).
- `battleScript.ts` also exports `BEAT_MS` (the duration table) and the `Rows` type. A `summon` event that would open a beat with no trigger before it gets kind `summon` (450 ms); the engine never produces one, so the kind is unused in practice. `friendFired` follows the same rule as `hurt`: it joins the current beat only if that is an `attack` or `deaths` beat, so a `friendFired` that comes after a `fired` ability opens its own `ability` beat.

## WS2

- **Rematch seed.** The plan says game k of a room uses `--seed + k`. The engine already makes the rematch itself inside `applyIntent` (`newGame(mix(seed, rs))` when both press `again`), so the hub does not touch seeds after the first game. `--seed 7` fixes the first game of every room; later games are reproducible from it.
- **State frames are compared without `rev`.** `rev` still rises on every accepted room change (as in detective) and is on every frame, but whether a seat gets a frame is decided by the JSON of its own `RoomView` without `rev` (PLAN 7.2). So `rev` can jump by more than one on a phone.
- **Client rev guard.** `onlineSession` ignores a `state` frame whose `rev` is lower than the last applied one on the same connection. The memory is reset on every (re)connect, because a restarted hub counts from 0 again.
- **Rate limit and bots.** The hub keeps detective's limits (burst 40, 20 messages a second per socket). A bot turn sent without pauses (`__office.bot.turn`, `play`) can hit `rate_limited`: WS3's debug API should pace itself (about 30 ms between intents, as `server/testkit.ts` `playReal` does) or the limit in `WIRE_LIMITS` needs a raise.
- **Plausibility check of a saved room** (`plausibleGame` in `rooms.ts`) rejects a room when any employee or card id in the state (pool, supply, decks, hands, markets, boards, events, rewards, the last battle) is not in `cards.json`, as PLAN 7.4 asks. Phase must be `setup | recruit | done`.
- **Hub banner** is built from `HUB` in `uk.ts` (no title/help constants as in swamp); with the home room the last line is `UI.roomHome`.
- **e2e hub restart** (`reconnect.spec.ts`) starts its own hub in the test process on a random port (serving the same `dist`), because the shared Playwright web server cannot be stopped from a spec. `openPhone`/`seatBoth` take an optional `baseURL` for that.
- **e2e test ids** are defined in the `ID` table of `e2e/helpers.ts`; the specs are written against them and against the debug API of PLAN 8.1. They were typechecked but not run: no UI exists yet on this branch and no browser is installed (`playwright install` is not allowed).

## WS3

- **Extra strings.** `uk.ts` has no words for a few things the screens need (the gallery, the menu, «Порожній стіл», round lines of the chronicle, the temporary-keyword suffix, the triple hint). They live in `src/content/ws3.ts` (`X`), so `uk.ts` stays untouched and cannot conflict. No given string was reworded.
- **Short names on tiles.** A market tile is 64 px wide, so it shows a short name: `staffShort` / `cardShort` in `src/ui/names.ts` (the first word of the card name, plus a written-out list for names that would clash: «Пем-мал.», «Раян-корп.», «Кевін-бар», «Двайт-мен.», «Майкл-кар»). Full names are in every inspect sheet.
- **Hand row order.** The view keeps tricks (`hand`) and resolved cards (`played`) apart, so the draw order is lost. The row shows the waiting tricks first (bright, «ГРАЙ»), then the resolved cards in play order. A deck-card tile in the hand row shows the icon, a short name and the outcome (`+1`, `⚡`, `✓`) instead of the wireframe's text-only tile.
- **Deck cards in a row have no icon.** The 108x44 market row tile shows the cost disc, the full name (two lines), the department glyph and the kind glyph; the icon is in the inspect sheet and the gallery.
- **Bot levels on the title** are three rows with the hint line under each name (not a row of three buttons with the hint on hold): «Помічник менеджера» and «Регіональний менеджер» do not fit side by side at 360 px.
- **«Працівників місяця» is not shown** on the result screen: `golds` is never sent to a phone (PLAN 6), so the line `UI.resultGolds` has no data. The result shows both last offices (mine from `me.board`, theirs from `opp.board`).
- **Target pulse** of the board tiles in trick mode is a glow, not a hop, and the `×3` badge glows instead of scaling: moving tiles make touch taps (and Playwright) miss.
- **Hub banners.** The partner-away banner and `reconnecting` banner sit under the top bar of the recruit screen and the battle overlay; the blocking card for `offline` covers the screen.
- **Solo resume.** A page load with a saved `office.local` game resumes it at once (as a saved online seat does), so «Продовжити партію» on the title only shows if auto-resume did not run (for example the session was closed by hand). Leaving a game through the menu deletes the saved game.
- **Debug helpers beyond PLAN 8.1** (only with `?debug`): `?solo=<level>`, `?seed=<n>`, `?readyms=<ms>` start a solo game from the URL, and `?fixture=<name>` (`setup`, `recruit-early`, `recruit-full` (`&coins=<n>`), `bonus`, `battle-mid`, `battle-end`, `result`) loads a view. Fixtures are built by running the given engine and bots (`src/ui/fixtures.ts`); `recruit-full` and `bonus` are then edited by hand (7 employees on the board, 5 in the market, 8 cards in the hand, a pending reward). The fixture session answers intents with the real engine, so a fixture is also a playground.
- **No local `battleScript` stub** was needed: WS1's `battleScript.ts` was merged before the player was written.
