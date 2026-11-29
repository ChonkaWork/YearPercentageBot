# Deviations from the plan

## WS1

- Engine: no bugs found. The new engine, geometry, view and preview tests all pass against the given code unchanged.
- Hub: added a `--seed <0..4294967295>` flag and a `seed` option of `Rooms` / `startHub`. The first game of every room is dealt from it, so e2e runs are repeatable. Without it the seed is `randomBytes(4).readUInt32LE(0)` as in the plan (swamp has the same flag). A rematch seed is derived by the engine as before.
- Hub: `Rooms` takes an optional `content` (default `CONTENT`) instead of detective's `data`; `plausibleGame` is exported and checks more than the plan lists (integer fields, `turn`, a `rows` entry under 2^grid, a known piece id in `circle` and in `placed`).
- Session: `src/session/socket.ts` leaves a no-op `onerror` on a socket it closes. Closing a `ws` client while it is still connecting makes it emit `error`, which crashed the test process when nothing listened (also present in detective).
- No new dependencies: `ws`, `qrcode-terminal` and `@types/ws` were already in `package.json`.

## WS2

- **Placing buttons are 60 px wide, not 56.** Rotate, flip and cancel are 60x56 so that the labels (`Перевернути`, `Назад у коло`) fit under the icons at 10 px. The confirm button takes the rest (about 134 px at 360 px). Height stays 56.
- **Stats font.** Thread and spider counters in the header use Alegreya 700, not Amatic SC, whose digits are hard to read at 15 px. The room code in the lobby does the same. Amatic stays for titles, patch names and big numbers.
- **Toasts** sit at the top of the screen over the track text, compact, at most three; PLAN did not say where.
- **How-to on first run** opens over the game when the game screen first mounts on a device (`quilt.howto`), not before the game starts. E2E specs set `quilt.howto=1`.
- **Leave** lives at the bottom of the how-to sheet («?») and on the lobby; the game screen has no separate leave button. The «?» button is also in the bonus-patch bar.
- **Cat button.** The free cat is a 44x44 button under the turn chip (touch-target rule); the owner's cat is a small icon next to the name.
- **Collapse of a bought card** is a 250 ms collapse placeholder at the old position and the strip restarts from the moth; the circle rotates on a buy, so "the rest slides left" is not drawn. The opponent's new patch fades in on their quilt sheet, not on the mini quilt.
- **`LocalSession.create` resumes only with `resume: true`** (the Title's «Повернутися до шиття»); the bot buttons start a fresh game and overwrite the save (PLAN 3.1/8.1).
- **`botDelay: 0`** plays the bot's moves synchronously without timers (the snapshot before the bot answers is still emitted).
- **`__quilt.place.move(x, y)`** sets the top-left corner of the patch exactly (clamped, no magnet), so tests can park it on an illegal spot; a real tap uses the middle-of-bounding-box rule.
- **`revealScript(result, holes, cat)`** takes the cat owner as a third argument.
- The disabled «Залатати» button is neutral (not red): red is only for an illegal patch spot.
- No engine bugs found.
