# Deviations from the plan

## WS1

- No engine bug found; no rule, card, number or text was changed. The new engine tests (error order, prices, payout order,
  stats identity, 300 random games) all pass against the given engine.
- `plausibleGame` lives in `src/engine/plausible.ts` (as in pysanky), not in `server/`, so the local session can reuse it. `rooms.ts` re-exports it.
- `Rooms` and `startHub` take an optional `rate: { msgsPerSec, burst }` override. It exists only so tests can play whole
  games at machine speed; the hub CLI never sets it and the defaults are `WIRE_LIMITS` (20/s, burst 40).
- `specials` are exempt from the "cards on both sides of 6/7" check in `cards.test.ts`: the plan lists suppliers, stations and lures
  there, and the three specials sit on 7, 8 and 11-12 by design (BALANCE.md).
- No new dependencies.

## WS2

- Log lines: «Ти» (`UK.you`) is used where my name is the subject of a number line (`logRoll`, `logRollPair`, `logBank`, `logTip`, `logTerrace`).
  In `logTake`/`logFine` (`{from}`), `logBuy`, `logBuild`, `logPass`, `logRethrow` and `logExtra` the verb is third person («платить», «купує»), so those lines use the
  real name; «Ти платить» / «Ти купує» would be ungrammatical and the copy is fixed.
- The card panel leaves out the two-dice chance when it rounds to 0 % (a «Грядка зелені» on 1 cannot come up with two dice), instead of printing «двома 0%».
- `UK.decideHint` is a 13 px caption (not 16 px) so that the stove + recipe prompt (three button rows) still fits the street at 360x560; the preview line under it is 16 px.
- While a timeline plays, the turn line keeps the text of the state before the action and changes when the action bar does; a tap on an action button during the timeline only skips it (it does not also perform the action). The e2e helpers wait for `anim.idle()` before tapping.
- The market's own row of upgrade buttons uses the test ids `market-mark-<id>`, so `mark-<id>` stays unique (my bar).
- Extra fixture `?fixture=extra` (stove + chef's table, the next two-dice throw is a double) for the extra-turn e2e and screenshots; fixtures `buy` and `market` hold 4 and 14 coins.
- The finale also plays when a play → done change arrives together with more than three unseen actions (the view is then shown without replay, but the reveal still runs); a reload in `done` shows the table at once.
- In hot-seat the view flips to the other seat as soon as the turn passes; the street keeps the previous seat's kitchen at the bottom until the queue has played (`stage.persp`).
- `toastYourTurn` and `toastExtraTurn` fire when the timeline has ended, not when the snapshot arrives; `partnerBack` fires from the connection banner.
- `?fixture=` needs `?debug`, as the plan says; the local session reuses `plausibleGame` (WS1) to validate a save.
- The hub-restart e2e starts its own hub (port `E2E_RESTART_PORT`, default 4356, data dir `.rooms-e2e-restart`) because the Playwright web server cannot be restarted from a spec.
- No new dependencies.
