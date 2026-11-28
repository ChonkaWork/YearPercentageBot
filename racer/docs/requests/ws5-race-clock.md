# WS5 request: guest countdown clock (for WS1 / WS10)

Netcode needs to set the guest's frozen countdown clock (PLAN 3.7) without importing the engine, and `SessionDeps`
has no function for it. Workaround implemented in `net/session.ts` (`preTick`):

- while the guest race is in phase `countdown`, before `stepRace` runs, the session writes
  `race.tick = 240 + floor(estimatedHostTimeMs * 60 / 1000)` and `race.timeMs = (tick - 240) * 1000 / 60`;
- when the estimate reaches 0 it writes `race.tick = 240` once and never touches the clock again.

This relies on two engine facts: `goTick === 240` (`COUNTDOWN_MS * SIM_HZ / 1000`, exported as `GO_TICK` from
`net/clock.ts`) and `stepRace` deriving `timeMs` and the countdown to racing flip from `race.tick` alone.

Preferred (optional): WS1 exports `setCountdownClock(race: RaceState, timeMs: number): void` and WS10 adds it to
`SessionDeps`; the session would call it instead of writing the fields. No change is needed if the two facts hold.
