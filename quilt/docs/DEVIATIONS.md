# Deviations from the plan

## WS1

- Engine: no bugs found. The new engine, geometry, view and preview tests all pass against the given code unchanged.
- Hub: added a `--seed <0..4294967295>` flag and a `seed` option of `Rooms` / `startHub`. The first game of every room is dealt from it, so e2e runs are repeatable. Without it the seed is `randomBytes(4).readUInt32LE(0)` as in the plan (swamp has the same flag). A rematch seed is derived by the engine as before.
- Hub: `Rooms` takes an optional `content` (default `CONTENT`) instead of detective's `data`; `plausibleGame` is exported and checks more than the plan lists (integer fields, `turn`, a `rows` entry under 2^grid, a known piece id in `circle` and in `placed`).
- Session: `src/session/socket.ts` leaves a no-op `onerror` on a socket it closes. Closing a `ws` client while it is still connecting makes it emit `error`, which crashed the test process when nothing listened (also present in detective).
- No new dependencies: `ws`, `qrcode-terminal` and `@types/ws` were already in `package.json`.
