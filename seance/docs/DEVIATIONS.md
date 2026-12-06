# Deviations from docs/PLAN.md

Recorded by step 0.

1. **Placeholders live in `src/ui/common/stubs.tsx`, not in `src/ui/screens/` and `src/ui/game/`.** WS-A and WS-B create files with the final names in their own directories; putting the step-0 stubs there too would collide on merge. `App.tsx` imports the four stubs (`GameScreen`, `TitleScreen`, `LobbyScreen`, `ResultScreen`) on one line, and each workstream swaps its own import. The how-to sheet (WS-B) is not stubbed: `ShellSheet` still has the `'howto'` value but `App.tsx` renders nothing for it until WS-B adds `<HowToSheet />` in `ShellSheets`.
2. **`main.tsx` imports only `tokens.css` and `base.css`.** `game.css`, `shell.css`, `finale.css` do not exist yet; the workstreams add their import lines (marked in the file). `installToasts()` (WS-B) is likewise not called yet; error toasts from rejected intents already work (`sessionHost.attach`).
3. **`Rooms` takes `rules?: Rules` (default `RULES`), not pysanky's `content`.** `seance` has no `Content` object; `applyIntent(rules, ...)` and `plausibleGame(rules, ...)` take `Rules` directly.
4. **`autoPlay()` waits for its turn also online** (up to 20 s of the other side being silent), so `autoPlay()` can be started on both pages at once. Against the plan's wording ("while it is my turn or the game is local") this is a superset.
5. **Solo rematch is done by the local session, not the engine.** The engine's `again` swaps the ghost; in solo the human must stay the medium, so `localSession` starts the next game itself with `ghost: 1` (seed and `game + 1` as the engine would).
6. **`engine.test.ts`: "draws make the next spread independent of how the current round went"** is tested with two paths that spend the same number of draws (a draft, and a wrong pick's refill). A path with a different number of refills gets a different next spread by design: the n-th draw is what is fixed, not the round's history.

## WS-A

1. **The night's ui state lives in its own store, `src/game/gameUi.ts`, not in the marked block of `src/state/store.ts`.** It holds `compose`, `selected`, `zoom`, `album`, `confirm`, the running `reveal` and the seen / arrived seqs (`shownRound` is `reveal.plan.round`, `seenSeq` is `seen`). `store.ts` only calls `useGameUi.getState().reset()` from its `reset()`. Reason: the block could not be written before step 0 landed and a separate store keeps the screens independent of the shell's layout.
2. **`revealBusy(view)` / `useRevealBusy(view)` (`src/game/revealControl.ts`) is part of the contract with the shell.** After the last right pick the view is already `done`; `App.tsx` keeps `GameScreen` up while it is true and only then shows the result. WS-B's finale must start from the same moment (when `useRevealBusy` turns false).
3. **Toasts are not pushed by the game screens** (`draftDone`, `candleLow`, `candleLast`): they belong to WS-B's `toasts.ts`. The candle itself pulses at 2 or fewer notches, and the status line shows `candleLast` for the medium at 0 notches.
4. **Reduced motion:** the reveal shows the verdict at once and unlocks after 1500 ms (the plan says 300 ms; the line needs time to be read). Every animation and transition on the game screens is off, with no opacity cross-fades either.
5. **Sizes come from container query units, not fixed pixels.** The spread fills the space left by the composer / strip: at 360 x 560 it comes out at the plan's 84 x 118 (ghost) and 103 x 144 (medium); taller phones get bigger cards (up to 150 px wide). The composer preview is 92 x 129 (plan: 84 x 118) so that it lines up with the three tile rows. The zoom card is `min(336, (innerHeight - 190) x 5/7, width - 112)` to leave room for the arrows, the comparison thumbs and the pick button.
6. **The role card is shown only when the first view of the game has `seq <= 1`** (as the plan says), so in solo with `?botdelay=0` the bot has already sent a dream and the card is skipped.
7. **The medium may select a card, and `btn-look` appears, also while it is waiting for a dream** (the plan shows only the status then). `eye` frames are sent only in `guess` and not in hot seat; a selection made earlier is sent when the guess phase starts.
8. **The zoom arrows have no text of their own:** their aria-labels are the names of the neighbouring cards («Сон 3», «Спогад 4»), because `uk.ts` has no strings for them.
9. **The ghost's fragment tiles carry the name only as `aria-label` / `title`;** the caption under the preview names the chosen ones (also while only one or two are chosen).
10. **The send and draft confirmations are `Sheet`s of the game (`send-confirm`, `draft-confirm`),** not step 0's `Confirm`, because the send one carries the 168 x 235 preview.

## WS-B

1. **`src/ui/common/stubs.tsx` is deleted** after both workstreams replaced their placeholders (no import was left).
2. **The result screen uses its own album (`src/ui/screens/parts.tsx`, `Album`), not WS-A's `AlbumBody`.** It needs the finished game only and the same `album-<n>` ids (n from 1); WS-A's sheet is the in-game one. Both show unfound memories with `albumLost`.
3. **The gallery is a page of its own, opened with a full navigation to `?gallery`** (`btn-gallery`, back: `btn-gallery-back`), and `main.tsx` then opens no session at all (neither the hub nor a saved local game).
4. **The finale starts when `App.tsx` mounts `ResultScreen`,** that is after WS-A's `useRevealBusy` turned false; `Finale` hooks `debugHooks.revealSkip` while it is on screen (it calls the previous hook, then ends itself). The finale has its own test ids: `finale`, `finale-tap`, `finale-candle`, `finale-photos`, `finale-photo-<n>`, `finale-stars`, `finale-words`.
5. **Result extras beyond the plan's ids:** `result-title`, `star-title`, `ghost-says` / `ghost-line`, `result-stats`, `result-candle`, `again-note`, `again-partner`. The result screen scrolls inside `.result-scroll`; the two buttons are a fixed bar under it, so they are always on screen.
6. **The candle drawn by the shell (`NotchBar`) puts the flame after the last notch that is left;** burnt notches are thin wicks behind it. WS-A's `Candle.tsx` is its own drawing.
7. **Toasts:** `toastsFor` gives `draftDone` to the ghost's phone only, `candleLow` when the candle drops to 2 or 1, `candleLast` at 0, and `partnerAway` / `partnerBack` online. Rejected intents stay with `sessionHost`.
8. **How-to `btn-howto-leave`:** inside a game the sheet has a «Вийти з гри» button (the game's top bar has none).
9. **e2e:** `openPhone` now also accepts the hot-seat curtain and the gallery as its first screen. The hub-restart test uses port 4386 (`E2E_PORT_RESTART`), the main suite 4385 (`E2E_PORT`). Layout checks ignore SVG-internal elements when measuring how far the how-to reaches (painter paths are clipped by their own `svg`).
10. **`vite.config.ts` still says 5283 / 4283;** the 5483 / 4483 ports of this branch's brief were used through `tsx server/hub.ts --port` only.
