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
