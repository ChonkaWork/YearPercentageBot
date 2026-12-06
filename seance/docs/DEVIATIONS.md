# Deviations from docs/PLAN.md

Recorded by step 0.

1. **Placeholders live in `src/ui/common/stubs.tsx`, not in `src/ui/screens/` and `src/ui/game/`.** WS-A and WS-B create files with the final names in their own directories; putting the step-0 stubs there too would collide on merge. `App.tsx` imports the four stubs (`GameScreen`, `TitleScreen`, `LobbyScreen`, `ResultScreen`) on one line, and each workstream swaps its own import. The how-to sheet (WS-B) is not stubbed: `ShellSheet` still has the `'howto'` value but `App.tsx` renders nothing for it until WS-B adds `<HowToSheet />` in `ShellSheets`.
2. **`main.tsx` imports only `tokens.css` and `base.css`.** `game.css`, `shell.css`, `finale.css` do not exist yet; the workstreams add their import lines (marked in the file). `installToasts()` (WS-B) is likewise not called yet; error toasts from rejected intents already work (`sessionHost.attach`).
3. **`Rooms` takes `rules?: Rules` (default `RULES`), not pysanky's `content`.** `seance` has no `Content` object; `applyIntent(rules, ...)` and `plausibleGame(rules, ...)` take `Rules` directly.
4. **`autoPlay()` waits for its turn also online** (up to 20 s of the other side being silent), so `autoPlay()` can be started on both pages at once. Against the plan's wording ("while it is my turn or the game is local") this is a superset.
5. **Solo rematch is done by the local session, not the engine.** The engine's `again` swaps the ghost; in solo the human must stay the medium, so `localSession` starts the next game itself with `ghost: 1` (seed and `game + 1` as the engine would).
6. **`engine.test.ts`: "draws make the next spread independent of how the current round went"** is tested with two paths that spend the same number of draws (a draft, and a wrong pick's refill). A path with a different number of refills gets a different next spread by design: the n-th draw is what is fixed, not the round's history.
