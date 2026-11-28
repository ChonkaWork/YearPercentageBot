# WS10 integration notes

## Requests (docs/requests/*.md)

| Request | Answer |
|---|---|
| ws3-names | Nothing to do (no renames needed). |
| ws5-race-clock | Kept the field-write workaround in `net/session.ts` (`goTick === 240`, `stepRace` derives phase from `race.tick`). It is exercised end to end by `e2e/coop.spec.ts`; no `setCountdownClock` was added. |
| ws6-harness | Not added. The real controls are mounted by `game/GameCanvas.tsx` and covered by `e2e/mobile.spec.ts`; a separate `?harness=input` has no remaining use. |
| ws9-spectate-progress | Not implemented (optional, backwards compatible). The spectate panel keeps its "Race in progress" notice. Needs a `room.live` field in `SessionView` if wanted later. |
| ws9 notes | `Stage` already sets `--safe-*` and `--stage-*`; the race view uses them. |

## Architecture of the game layer (`src/game`)

- `loop.ts` fixed 60 Hz step, `MAX_STEPS = 8 * timeScale`, alpha to render. `quality.ts` auto step-down (120-frame windows, > 20 ms, once per 5 s, never up).
- `raceCore.ts` shared per-race machinery: input (neutral / autopilot / override), events to audio, haptics and banners, `HudModel`, engine sound.
- `raceController.ts` solo (pause freezes the sim, render alpha pinned to 1 while paused). `coopController.ts` session hooks (`preTick`, `stepRace`, `postTick` only in `count`/`race`; frozen grid during `load`; abandons back to the room when the phase returns to `lobby`).
- `App.tsx` owns the session: builds the race inside `onRaceStart`, calls `raceLoaded`, parks it in `runtime.pendingCoop` and navigates to the race screen; `session.update` runs at 4 Hz forever; identity (nick, paint, car, `progMask`) follows the profile.
- `debugApi.ts` `window.__agr` under `?debug` (adds `net.transport`, `net.peer`, `net.reconnects`). After a race ends `state().race` keeps the final snapshot while the results screen shows.
- First-run hint: shown once (`settings.hintsSeen`), non-blocking.

## Bugs fixed in other modules

1. `net/session.ts`: `view` / `subscribe` were prototype methods, but React passes them bare to `useSyncExternalStore`, so the whole UI crashed with a live session. Bound in the constructor. Test: `react bindings`.
2. `engine/index.ts` `setRemoteCar`: a remote packet carrying the `Finished` flag made the later `forceFinish` a no-op, leaving the partner at `finishMs = -1` (DNF, disagreeing stars/places between the two phones in about 1 of 3 runs). Remote flags are now masked with `Finished | Lost`. Test: `remote flags`. (The balance agent landed the same fix; see merge note in the report.)
3. `net/session.ts` `stepGuest`: after a long cut the host briefly lists the guest's stale peer in `gp`; the guest then threw itself out of the room with "That game is full" and lost its race. While a race of its own is running the guest now ignores that window. Test: `is not thrown out as "game full"`.

## Observations

- Auto-accelerating straight off the grid rear-ends the car ahead (P8 behind P7 8 m ahead in the same lane band) and costs 5 glow meter before the first corner. It is the design as specified (human starts from the back); the hint tells players to steer. Candidate for the balance agent: a small human launch delay or a wider grid offset.
- `playwright.config.ts`: the `desktop` project now skips `@mobile` / `@portrait` tests (those need the touch and portrait projects).

## Music

- Real tracks (CC0, OpenGameArt; credits and licenses in `public/music/CREDITS.md`) live in `public/music/<key>.mp3`, served at `./music/<key>.mp3`.
- Mapping: `menu` (menus), `results`, one file per region (`saltglass`, `pinewake`, `ochre`, `neonhaven`, `frostfell`, `afterglow`) and `finalLap` (all regions; `raceCore` calls `audio.playMusic('finalLap')` when the local car starts its last lap; the next race plays the region track again).
- `src/audio/fileMusic.ts`: exactly two reusable `HTMLAudioElement`s (A/B, loop, preload auto), each wrapped once by `createMediaElementSource` into the music bus (volume and mute work on iOS). Both are created and primed in the first `unlock()` gesture (pending key plays, the other does a muted play-then-pause); later track changes just set `src` on the idle element and crossfade 0.8 s, so iOS allows programmatic play. Same key is a no-op; nothing exists before unlock; later gestures retry a refused `play()`.
- Fallback: on `error`, or no `canplay` within 4 s, the procedural generator for that key plays (`finalLap` falls back to the current region's loop). A file arriving late takes over with a crossfade. Without `Audio`/`document` (node tests) only procedural music is used.
- `server/static.ts` serves audio with `Accept-Ranges` and single-range `206`/`416` responses; iOS Safari will not play media from a server without them. Media gets `max-age=86400` (not hashed).
- `prepare-artifact.mjs` lists `music/*.mp3` and `music/CREDITS.md` in `artifact-files.json`.
