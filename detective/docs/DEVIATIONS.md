# Deviations from PLAN.md (WS1)

- **Seven scribe start nodes, not six.** `case.json` has 7 scribe `start` nodes (`b_weigh` is one of them) next to 4 scout ones; PLAN 1/2 say 6. Case data is final, the engine test asserts 7.
- **`localSession` resumes.** `create(name)` and `join(code, name)` both start a game, or resume the one saved in `det.solo` (same `caseId`, `v: 1`); `leave()` clears it. Code is `null`, names are `[name, name]`, `link: 'local'`, status `game` straight away (no lobby).
- **`lastWrong.n`** counts wrong guesses per session instance (starts at 1), never resets on a later accepted intent.
- **`pin` with `on: true` on an already pinned node** is accepted, moves the pin to the end (new seq); no error.
- **Auto nodes** get the `seq` of the second `ready` intent, so they sort first among opened cards.
- **`view.hintNext`** is computed in every phase (not only `play`); the UI should show the button only in `play`.
- **In `done`** the redaction test skips the "no partner node text" rule because `result.missed` deliberately lists every unopened node of both roles (title and pin only, never text).
- No change to `types.ts` or `session.ts` (session.ts is exactly PLAN 9.1).
