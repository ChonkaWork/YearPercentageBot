# Deviations from the plan

Append only. One section per workstream.

## WS1

- No engine, battle, view, bot, card or copy change was needed: no bug found. `npm run sim` (1000 games per series) printed exactly the same output as `docs/balance-run.txt`, and `npm run cards` reproduces `docs/CARDS.md` byte for byte.
- `src/engine/testkit.ts` is a test helper that lives next to the engine (the plan lists no file for it). Nothing in the app imports it.
- `localSession.ts` extras beyond the plan: it exports `readSavedLocal()` and `botName(level)` for the title screen; if the human picks the branch the bot sits on during setup, the bot moves to a free branch instead of answering `branch_taken`; a saved game that fails to parse, has another version or holds a card id this build does not know is ignored and a new game starts. `readyMs: 0` means the bot says ready as soon as it has hired (no timer).
- `battleScript.ts` also exports `BEAT_MS` (the duration table) and the `Rows` type. A `summon` event that would open a beat with no trigger before it gets kind `summon` (450 ms); the engine never produces one, so the kind is unused in practice. `friendFired` follows the same rule as `hurt`: it joins the current beat only if that is an `attack` or `deaths` beat, so a `friendFired` that comes after a `fired` ability opens its own `ability` beat.
