# WS4 deviations and requests

- **Cruise speed (5.4 / 7.5).** `clamp(length / 3.2, 180, 420)` cannot satisfy "total run time within 2.2-5.5 s for path lengths
  150-2500" (a 150-unit route would last under a second, a 2500-unit one about 6 s). `cruiseSpeed(length, stops)` in
  `src/ui/train/motion.ts` is calibrated numerically so that the whole ride, ramps and stop dips included, takes
  `clamp(2.4 + length / 600, 2.6, 4.6)` seconds. Ease-in/out distance (120), stop dip (40%) and "never 0" are as in the plan.
- **Run window.** A run starts and stops 32 units outside the station centre (the train does not hide the station icon);
  the path itself is the engine's, unchanged.
- **Dev session.** `src/game/devSession.ts` (dev-only, solo against a greedy bot, placeholder maps) is the fallback used when
  `createLocalSession` still throws `not implemented`. `src/game/devBot.ts` also backs `__chuh.playRound()` until WS5 points it
  at `src/ai`.
- **Bridge rumble.** The bob on bridges is implemented; the "deeper rumble" has no audio API and is omitted.
- **`score-own` / `score-opp`** show the booked total; the projected points of the running round are the small "+n" next to it.
- **Strings.** See `ws4-strings.md`.
