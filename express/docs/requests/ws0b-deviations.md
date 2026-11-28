# WS0 part B: deviations and notes for WS5, WS3 and WS4

WS5 moves the deviations into `docs/DEVIATIONS.md` (that file is WS5's).

## Deviations from PLAN.md

1. **5.2 fullscreen.** Racer's landscape orientation lock is dropped. The game is portrait first. `enterFullscreen` only requests fullscreen. Racer's `Stage`, `orientation` and `device` modules are not ported.
2. **5.2 viewport guards.** Racer's `.play-area` and `.stage` selectors are replaced by `PLAY_AREA_SELECTOR = '[data-play-area]'`. WS4 must put `data-play-area` on the own board. The long-press callout is blocked everywhere except in text fields.
3. **5.6 music mix.** Racer's `BUS_MUSIC` trim is removed. The music bus gain is the music setting itself (default 0.3), so the default in the plan is the effective level. The music files are loudness-normalised.
4. **5.6 far chuffs.** The peak is 0.15 as the plan says. Far puffs go into the far low-pass without the 0.3 far gain, so the level is not attenuated twice.
5. **5.6 whistle.** The long-short pattern is used (450 ms, 80 ms gap, 180 ms). The "650 ms" figure is not used because it conflicts with the pattern.
6. **5.6 procedural music.** Written for the two keys: 84 bpm in 3/4, minor with a raised 6th, a celesta-like lead, a bass on beat 1, no drums. Racer's eight-key generator is not adapted. The scheduler pattern is kept.
7. **5.7 default name.** `DEFAULT_NAME` is a literal in `src/state/settings.ts`, because `state` may import only `shared`. It must equal `UK.defaultName`.
8. **5.7 `resetAll`.** It clears the profile and the settings for the slot. The solo and seat keys are kept.
9. **6.1 banner.** The title and the three help lines are the plan's Ukrainian text. The "no address found" line is also Ukrainian, where racer's is English.
10. **Persistence.** `MIGRATIONS` is empty, because no earlier format was ever shipped.

## Notes for WS3 (hub) and WS4 (UI)

- Call `initState({ slot })` once before rendering, and `flushSaves()` on `pagehide` and when the page becomes hidden.
- `useGame` holds `screen`, `settings`, `profile` and `session`. Only settings and profile are persisted.
- Solo and seat state use `persistence.loadValue / saveValue / removeValue` with the bases `'solo'` and `'seat'`. They share the versioned envelope.
- `audio` is a singleton. `createAudioManager({ onEvent })` gives the debug log entries `{ name, t, far }`. Names are the sfx names, plus `chuff:start` and `chuff:stop`.
- Chuff voices can be started before unlock. They sound from the unlock on.
- `HAPTICS` holds the plan's patterns. `vibrate` accepts a number or an array.
- `bannerLines(urls, port, qr)` and `serveStatic(root, req, res)` keep the signatures of racer's modules.
