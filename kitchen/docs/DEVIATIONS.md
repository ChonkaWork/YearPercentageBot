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
