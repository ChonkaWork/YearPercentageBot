# V5 hand-off requests (for V6 and V7)

No shared type or v1 file needed a change. Things the other workstreams must do:

- **V6:** `Game2Screen.tsx` imports `SealedSlot` from `src/game2/sealedStub.tsx` (a no-prop component reading the store). Replace that import with `ui2/reveal` once `SealedOverlay`/`SealedSlot` exists and delete the stub. Call `registerRevealDebug` (exported by `src/game2/debugApi2.ts`) with `{ reveal, revealSkip }`.
- **V7:** delete `src/game2/devSession.ts` (+ test) and the `try/catch` fallback in `host2.startSolo2`; swap `randomRound2` in `debugApi2.playRound` for the strong bot; move nothing else (all strings come from `uk2.ts` and v1 `uk.ts`).
- **V7 e2e:** prime `seenHowTo2: true`; the test ids of 7.1 are all present (`btn2-*`, `die2-*`, `kind2-*`, `c2-*`, `special-*`, `specials-count`, `quest-*`, `btn-notebook`, `notebook`, `nb-<category>`, `done2-own/opp`, `round2-label`, `board2-own`, `board2-opp-mini`, `board2-opp-full`, `net-banner`, `toast`); `done2-opp` text contains `n/4`; `playToSealed()` is an extra debug call.
