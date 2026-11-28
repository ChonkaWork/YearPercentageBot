# AFTERGLOW RALLY - implementation plan

Status: approved design, ready to build. Audience: implementing agents (Sonnet for most code, Haiku for mechanical work). You cannot ask questions, so where this document gives a number, a name or a signature, use it literally. Where it says "tunable", the listed value is the starting value and only the integration workstream (WS10) may change it.

Location: `/home/user/YearPercentageBot/racer/` (sibling of `ashen-veil/`), branch `claude/ashen-veil-deckbuilder-bplziz`.

Originality rule (hard): this is an original pseudo-3D arcade racer. Do not use any name, region, track, car design, UI layout, pickup mechanic (no fuel cans, no fixed nitro bottles), music or art style detail from Horizon Chase or any other shipped game. Everything visual is drawn in code (Canvas 2D paths, flat colours). No image or audio asset files. Fonts only from `@fontsource/*`.

---

## 0. Decisions at a glance

| Topic | Decision |
|---|---|
| Stack | React 18.3.1, TypeScript 5.6.3, Vite 5.4.11, Vitest 2.1.8, Playwright 1.63.0, zustand 4.5.5 (same pins as `ashen-veil/package.json`; no immer). Font: `@fontsource/chakra-petch` 5.3.0 only. |
| Rendering | One `<canvas>` (2D context) for the world; DOM (React) for menus, HUD and touch controls. |
| Simulation | Fixed 60 Hz step (`DT = 1/60`), pure TypeScript, deterministic from a seed plus inputs. Render interpolates between the last two ticks. |
| Field | Always 8 cars. Solo: 1 human + 7 AI. Co-op: 2 humans + 6 AI. |
| Campaign | 6 regions x 3 tracks = 18 tracks, 54 stars, 18 glow badges, 6 cars, 10 paints. |
| Twist | Glow meter (4 cells) filled by orbs, slipstream and clean passes; co-op "tandem" rules (partner draft counts double, Glow Link, Tandem star bonus). |
| Online | Presence-only protocol (per-peer state objects, no messages). Host simulates AI and publishes it; each human simulates its own car. PRIMARY path: a LAN hub (`npm run lan`): a small Node server on a laptop serves the game and relays presence over WebSocket to phones on the same Wi-Fi, no accounts. Secondary path: the claude.ai artifact `room` capability (never `emit`). |
| Transports | One `NetTransport` interface, four adapters in priority order: `lan` (WebSocket to the same-origin hub at `/ws`, auto-detected), `room` (artifact capability), `local` (BroadcastChannel, `?net=local`, dev), `memory` (unit tests, virtual clock, latency/jitter/drop). |
| Hosting | (a) LAN hub: top-level page over plain http on the home network, with web manifest and iOS home-screen metas. (b) claude.ai Artifact: solo is first-class there, co-op only for signed-in viewers. |
| Phone | Landscape, two thumbs: steer buttons left, BOOST and BRAKE right, auto-accelerate on. Fullscreen API when allowed, full-viewport fallback, rotate overlay, and a "play sideways" CSS-rotated mode for phones with rotation lock. |
| Debug | `?debug` exposes `window.__agr`. |

---

## 1. Game design

### 1.1 Core loop

1. Title -> Campaign map (or Multiplayer).
2. Pick a region and a track, pick a car and paint in the Garage.
3. Race: 3-2-1-GO, 2 or 3 laps, start from the back of an 8-car grid, collect glow orbs, draft, spend boost cells, overtake.
4. Results: place, stars (0-3), glow badge, best lap, unlock toasts. Retry or Next.
5. Stars unlock regions and cars; badges unlock paints.

A race lasts 1:45 to 3:00. A full campaign clear is roughly 60-90 minutes solo.

### 1.2 World units and constants (`src/shared/constants.ts`)

All of these are exported constants with exactly these names.

| Constant | Value | Meaning |
|---|---|---|
| `SIM_HZ` | 60 | simulation ticks per second |
| `DT` | 1/60 | seconds per tick |
| `SEG_LEN` | 4 | metres per road segment |
| `ROAD_HALF_WIDTH` | 7 | metres; lateral position `x` is normalised so the road is `x` in [-1, 1] |
| `LANE_X` | [-0.6, 0, 0.6] | lane centres |
| `CAR_LEN` | 4.5 | metres |
| `CAR_HIT_X` | 0.28 | lateral overlap threshold (normalised) between two cars |
| `OFFROAD_X` | 1.08 | abs(x) beyond this is off road |
| `WALL_X` | 2.2 | abs(x) hard clamp |
| `FIELD_SIZE` | 8 | cars per race |
| `REF_SPEED` | 75 | m/s, reference speed for centrifugal force |
| `MAX_PLAUSIBLE_SPEED` | 110 | m/s, net validation clamp |
| `GRID_SPACING` | 8 | metres between grid rows |
| `COUNTDOWN_MS` | 4000 | 3, 2, 1 at -3000/-2000/-1000 and GO at 0 |
| `FINAL_DASH_MS` | 20000 | co-op grace after the first human finishes |

Distance convention: every car has a single scalar `s` in metres, counted from the start line and never wrapped. Grid slot `p` (1..8) starts at `s = -GRID_SPACING * p`, `x = (p % 2 === 1) ? -0.4 : 0.4`. Lap number is `floor(s / track.length) + 1` (clamped to `laps`), the race is finished at `s >= laps * track.length`. Ranking is simply "larger `s` is ahead" for running cars and "smaller finish time is ahead" for finished cars.

Speed shown on the HUD is `round(v * 3.6)` with the label `km/h`.

### 1.3 Car physics (human cars) - exact rules

Per tick for an owned human car with input `{steer, throttle, brake, boost}`:

1. Surface: `grip = car.grip * weatherGrip` (see 1.6). `offroad = abs(x) > OFFROAD_X`.
2. Boost: if `boost` is held, `boostT <= 0`, `meter >= 25` and the race is running: `meter -= 25`, `boostT = 2.0`, emit `boost` event. While `boostT > 0`: `boostT -= DT`.
3. Effective top speed: `vTop = car.topSpeed * (boostT > 0 ? 1 + car.boost : 1) * (drafting ? 1.03 : 1)`.
4. Longitudinal:
   - throttle: `v += car.accel * (boostT > 0 ? 2.2 : 1) * throttle * (1 - (v / vTop)^2) * DT` when `v < vTop`;
   - above `vTop` (boost just ended): `v -= 8 * DT`;
   - brake: `v -= 30 * brake * DT`;
   - no throttle and no brake: `v -= 5 * DT`;
   - off road: if `v > 24`, `v -= 28 * DT` (after the above); orbs cannot be collected off road;
   - clamp `v` to `[0, vTop * 1.05]`.
5. Lateral:
   - `steerRate = 1.7 * grip * clamp(v / 25, 0.25, 1)` (road half-widths per second);
   - `x += steer * steerRate * DT`;
   - centrifugal: `x -= curveAt(s) * (v / REF_SPEED)^2 * 0.36 * DT / weatherGripFactor` where `weatherGripFactor = weatherGrip` (so ice pushes harder);
   - clamp to `[-WALL_X, WALL_X]`; touching the wall multiplies `v` by 0.98 per tick.
6. `s += v * DT`.
7. Visual steer value `car.steer` eases toward `steer` at 8 per second (used by render and audio only).

Sanity check of the numbers (do not change without re-running the balance sim): curve 4 at 64 m/s drifts 1.05/s against 1.7/s of steering (comfortable); curve 6 at 79 m/s drifts 2.4/s against about 1.8/s (you must lift or brake); curve 6 while boosting is a mistake. That is the intended skill curve.

### 1.4 Glow meter, orbs, drafting (our signature mechanic)

- Meter 0..100, drawn as 4 cells of 25. Every car starts a race with 25 (one cell).
- Boost: one tap burns one cell: 2.0 s, top speed x `(1 + car.boost)`, acceleration x2.2. Holding the button chains the next cell when the current one ends.
- Glow orbs: +6 each. Pick-up test: the car's `s` crossed the orb's `s` this tick (swept test, per lap) and `abs(x - orb.x) < 0.22` and not off road.
- Prism: one per lap, +50, placed at `x = +-0.85` on the outside of the track's sharpest corner (risk and reward).
- Slipstream: if another car is 6..45 m ahead, `abs(dx) < 0.25` and `v > 35`: flag `DRAFTING`, +9 meter per second, top speed +3%. If that car is your co-op partner: +18 per second ("tandem draft").
- Clean pass: overtaking a car (your `s` crosses theirs) with `abs(dx) < 0.45` and no bump in the last 1 s: +5.
- Glow Link (co-op only): when your partner starts a boost while within 60 m of you (either direction), you get +10. Cooldown 5 s. Detected locally from the partner's `BOOSTING` flag rising edge.
- Bumps: rear-ending a car (`0 < sOther - s < CAR_LEN`, `abs(dx) < CAR_HIT_X`, `v > vOther`): `v = vOther * 0.9`, `s = sOther - CAR_LEN`, meter -5 (floor 0), event `bump`. Side contact (overlap in `s`, `abs(dx) < CAR_HIT_X`, neither clearly behind): push own `x` away by 0.06 and `v *= 0.97`. Each client applies collision response only to cars it owns (see 3.7).
- Meter is capped at 100; orbs collected at 100 still count toward the badge.

Orb layout (deterministic per track, generated by `placeOrbs(track)` using `hashString(track.id)` as seed, identical for every race on that track):
- Walk the lap in steps of 70 segments, starting at segment 40. At each step place a line of 5 orbs spaced 3 segments apart in one lane. Lane choice: if the mean curve over the line is above +1 use lane index 2 (inside of a right-hander is `x = +0.6`), below -1 use lane 0, otherwise pick from the rng.
- Skip a line that would overlap the last 30 segments of the lap.
- One Prism per lap at the segment with the largest `abs(curve)` (first such), on the outside (`x = -0.85 * sign(curve)`).
- Orbs respawn every lap. `orbsPerLap = lines * 5` (the prism does not count toward the badge).

### 1.5 Stars, badges, unlocks

Per track a profile stores: `stars` (0-3, best ever), `badge` (bool), `bestPlace`, `bestTimeMs`, `bestLapMs`, `coop` (true once finished in co-op).

Stars from place:

| Place | Stars |
|---|---|
| 1 | 3 |
| 2-3 | 2 |
| 4-5 | 1 |
| 6-8 or DNF | 0 |

Glow badge: collected at least 75% of `orbsPerLap * laps` in that race and finished in the top 5.

Track unlock: track 1 of a region is open when the region is open. Track N+1 opens when track N has `stars >= 1`. A track that has any stored result is always open (matters for co-op, see 1.9).

Region unlock by total stars: Saltglass 0, Pinewake 4, Ochre 10, Neonhaven 17, Frostfell 25, Afterglow 34.

Car unlock by total stars: Ember 0, Tidewing 6, Bruin 14, Sable 23, Voltaic 32, Halcyon 42.

Paints: 10 paints (index 0..9). Paints 0-3 are open from the start; paint `4 + k` opens at `3 * (k + 1)` badges (3, 6, 9, 12, 15, 18).

All of these rules live in `src/content/campaign.ts` as pure functions (see 2.5).

### 1.6 Regions and tracks

Each region has a palette, a time of day, weather and its own roadside scenery set (all procedural). `weatherGrip` multiplies grip. Lap length is in segments (x4 m). `aiLevel` is 0..1 (see 1.8). `maxCurve` is the largest `abs(curve)` the track author may use.

| # | Region (id) | Character | Time and weather | Palette (sky top, sky horizon, ground, road, accent) | Scenery set |
|---|---|---|---|---|---|
| 1 | Saltglass Coast (`saltglass`) | Wide seaside boulevards, gentle sweepers, sea on one side | Dawn, clear (track 3: light mist) | `#2b3a67`, `#ffb38a`, `#e8d9a8`, `#5a5f73`, `#2ec4b6` | palms, beach huts, buoys, sail masts, low dunes; parallax: sea line with sun, far headland |
| 2 | Pinewake Highlands (`pinewake`) | Forest hills, crests and dips, blind rises | Morning, mist (fog) | `#6f8fa8`, `#dfe7d8`, `#4d7a4a`, `#55585c`, `#f2c14e` | pines (two shapes), log stacks, cabins, fern rocks; parallax: layered ridgelines |
| 3 | Ochre Mesa (`ochre`) | Desert canyon, long straights into hard hairpins | Midday heat, track 3 dust storm | `#3f8fc4`, `#f6d6a0`, `#c9773c`, `#6b5a4e`, `#e4572e` | mesa rocks, cacti (original shapes), wind pumps, rock arches; parallax: mesas, heat band |
| 4 | Neonhaven (`neonhaven`) | Night city, 90-degree bends, overpasses | Night, rain on tracks 2-3 | `#0d1030`, `#3a1e5c`, `#161a2e`, `#2a2d3a`, `#ff3fa4` | tower blocks with lit windows, neon signs (abstract glyphs, no real words), street lamps, barriers; parallax: skyline |
| 5 | Frostfell Pass (`frostfell`) | Mountain pass, big elevation, icy sweepers | Blue hour, snow on tracks 2-3 | `#1f2f5a`, `#a9c6e8`, `#e9f1f7`, `#6c7480`, `#7ae7ff` | snow pines, ice spires, marker poles, cabins with lit windows; parallax: jagged peaks |
| 6 | Afterglow Ring (`afterglow`) | Volcanic coast finale, fastest roads, everything combined | Sunset turning to aurora night | `#2a0f3d`, `#ff6b3d`, `#2b1b2e`, `#3b3340`, `#ffd23f` | basalt columns, ember vents, antenna masts, glow pylons; parallax: volcano, aurora bands |

`weatherGrip`: clear 1.00, mist 1.00, dust 0.96, rain 0.92, snow 0.86, aurora 1.00.

Tracks (ids are `<regionId>-<n>`):

| Track id | Name | Lap segs | Laps | aiLevel | maxCurve | Max hill (m) | Weather | Recommended car |
|---|---|---|---|---|---|---|---|---|
| saltglass-1 | Harbor Mile | 520 | 3 | 0.10 | 2.5 | 8 | clear | Ember |
| saltglass-2 | Lighthouse Loop | 600 | 3 | 0.18 | 3 | 12 | clear | Ember |
| saltglass-3 | Tidebreak Causeway | 700 | 3 | 0.26 | 3.5 | 12 | mist | Ember |
| pinewake-1 | Fernhollow Rise | 640 | 3 | 0.32 | 3.5 | 30 | mist | Ember |
| pinewake-2 | Timberline Switchbacks | 720 | 3 | 0.38 | 4.5 | 40 | mist | Tidewing |
| pinewake-3 | Cloudrest Summit | 820 | 3 | 0.44 | 4.5 | 55 | mist | Tidewing |
| ochre-1 | Redwall Canyon | 700 | 3 | 0.48 | 4.5 | 25 | clear | Tidewing |
| ochre-2 | Mirage Flats | 900 | 2 | 0.54 | 3.5 | 10 | clear | Bruin |
| ochre-3 | Duststorm Gulch | 780 | 3 | 0.60 | 5 | 30 | dust | Bruin |
| neonhaven-1 | Arcade Avenue | 620 | 3 | 0.64 | 5.5 | 10 | clear | Bruin |
| neonhaven-2 | Overpass Nine | 760 | 3 | 0.70 | 5.5 | 35 | rain | Sable |
| neonhaven-3 | Rainline Circuit | 840 | 3 | 0.75 | 6 | 20 | rain | Sable |
| frostfell-1 | Icicle Bend | 700 | 3 | 0.78 | 5 | 45 | clear | Sable |
| frostfell-2 | Whiteout Ridge | 860 | 3 | 0.83 | 5 | 60 | snow | Voltaic |
| frostfell-3 | Glacier Drop | 960 | 2 | 0.88 | 5.5 | 70 | snow | Voltaic |
| afterglow-1 | Cinder Shore | 800 | 3 | 0.90 | 5.5 | 30 | clear | Voltaic |
| afterglow-2 | Aurora Span | 940 | 3 | 0.95 | 6 | 50 | aurora | Halcyon |
| afterglow-3 | The Afterglow | 1100 | 3 | 1.00 | 6 | 60 | aurora | Halcyon |

Track authoring uses the DSL in 2.4. Each track is 10-20 sections. Authoring rules (enforced by tests): total segments within +-2% of the table, sum of `dy` is exactly 0, no `abs(curve)` above `maxCurve`, first 30 and last 20 segments are straight and flat (grid and finish), at least 3 straights of 40+ segments (overtaking and drafting), no two tracks share the same section list. Give each track one memorable feature (a double-apex sweeper, a crest into a hairpin, a long slalom) and describe it in a `blurb` string of at most 60 characters shown on the map.

### 1.7 Cars

Six fictional cars, drawn procedurally (rear three-quarter view from behind, 3 steering frames: left, centre, right). Body shapes are deliberately generic silhouettes, not replicas.

| id | Name | Silhouette | topSpeed (m/s) | accel (m/s^2) | grip | boost | Unlock (stars) |
|---|---|---|---|---|---|---|---|
| `ember` | Ember | compact hatch | 64 | 11.0 | 1.00 | 0.20 | 0 |
| `tidewing` | Tidewing | low coupe with a ducktail | 66 | 12.0 | 1.15 | 0.18 | 6 |
| `bruin` | Bruin | wide muscle fastback | 71 | 10.5 | 0.88 | 0.24 | 14 |
| `sable` | Sable | wedge with a split wing | 72 | 13.0 | 1.08 | 0.20 | 23 |
| `voltaic` | Voltaic | smooth electric fastback, light bar | 74 | 15.5 | 1.00 | 0.16 | 32 |
| `halcyon` | Halcyon | hypercar, canopy and twin fins | 79 | 14.0 | 1.05 | 0.24 | 42 |

Garage shows four stat bars normalised over the table ranges. Paint is purely cosmetic: body colour from `PAINTS[i]` plus a fixed darker shade and a white stripe variant.

Paints (index: name, hex): 0 Signal Amber `#ffb000`, 1 Tide Teal `#19c3b1`, 2 Coral `#ff5d5d`, 3 Chalk `#f2efe6`, 4 Violet Hour `#8a5cff`, 5 Lime Flash `#a6e22e`, 6 Deep Cobalt `#2f6bff`, 7 Rosewater `#ff8fc7`, 8 Graphite `#3a3f4b`, 9 Aurora (two-tone `#3dffb5` to `#7a5cff`).

### 1.8 AI behaviour and difficulty

AI cars are "rail" cars: they have `s`, `x`, `v`, a target lane and a target speed. They are not subject to centrifugal force and never leave the road. They are deterministic: decisions use only the race state and the race's seeded rng.

- Field: 7 AI in solo, 6 in co-op, pace index `i = 0` (fastest) to `n-1`.
- `aiTop = 54 + 24 * aiLevel` m/s (56.4 on Harbor Mile, 78 on The Afterglow).
- `pace_i = 1 - 0.011 * i`.
- Corner factor: `c = max abs(curve)` over the next 60 m; `cornerK = 1 - min(0.30, 0.05 * max(0, c - 1.5))`.
- Target speed `vT = aiTop * pace_i * cornerK * band * surge`.
- Acceleration `10 + 4 * aiLevel`, braking 20 m/s^2, launch delay `0.10 + 0.05 * i` s after GO.
- Lane logic, re-evaluated every 30 ticks (staggered by slot): if a slower car is within 30 m ahead in the same lane, move to an adjacent lane that is free for 30 m, preferring the inside of the upcoming curve; otherwise keep the lane; 5% chance to drift to a random adjacent lane. Lateral speed 0.8 per second toward the lane centre.
- Defend (only `aiLevel >= 0.7`, only pace index 0-2): if a human is 5..25 m behind and closing, move to the human's lane, at most once per 6 s.
- Rubber band `band` (only pace index 0-3): `d = s_ai - s_bestHuman`. `d >= 300` -> 0.965; `d <= -300` -> 1.03; linear between +-150 and +-300; 1.0 inside +-150.
- Surge (`aiLevel >= 0.5`, pace index 0-2): on a straight (`c < 1`), every 20-30 s (seeded), `surge = 1.08` for 2 s, sets the `BOOSTING` flag so the renderer draws the glow trail.
- AI collision response (owner side): rear-ending another car -> `v = vOther * 0.95`; if a human rear-ends an AI the AI gets `v += 1.5`.
- Grid order: AI pace indices on grid slots 1.. are `[1, 0, 3, 2, 5, 4, 6]` (truncated to the AI count). Humans take the last slots: solo P8; co-op P7 and P8, host on P7 when `raceId` is odd, guest on P7 when even.
- Roster: `buildRoster(trackId, seed, aiCount)` returns for each AI a name from a fixed list of 24 invented driver tags (for example "VEX", "ORLA", "KITE", "DUNE", "MAKO", "JUNO" - three to five capital letters, the AI workstream writes the list and checks none is a real brand), a car id (cars at or below the track's recommended tier) and a paint.

Difficulty curve intent: region 1 is winnable on the first or second try with Ember; from region 3 on, the recommended car plus good boost use gives P1-P3; a car two tiers below the recommended one should not be able to win. This is verified by the balance sim in WS10 (5.11).

### 1.9 Co-op rules (2 players)

Both players are in the same race against 6 AI.

- Team place = the better of the two human places.
- Team stars = stars for team place, plus the Tandem bonus: if both humans finish in the top 4, +1 star (cap 3). So P2 + P4 is a 3-star result; solo 3 stars always needs P1.
- Team badge: `(orbsA + orbsB) / (2 * orbsPerLap * laps) >= 0.75` and team place <= 5.
- Both players write the same team stars and badge into their own profile for that track (max with what they had), set `coop = true`, and write their own `bestPlace`, `bestTimeMs`, `bestLapMs` individually.
- Track choice: the host picks. The pair may race any track unlocked for either player (each publishes an 18-bit `prog` mask of unlocked tracks; the host UI uses the union). A guest who earns stars on a track far ahead of their own campaign keeps them: stars always count toward totals, and a track with a stored result is always open.
- Cars: each player uses a car from their own garage.
- Duel layer (friendly head-to-head, per race, only when both finished while connected): finishing ahead of your partner +3, more orbs +1, faster best lap +1 (ties give nothing). The room keeps a session tally (`DUEL 7 : 5`), shown in the room lobby and on results. The profile keeps lifetime `duelWins` / `duelLosses` (who scored more that race).
- No pausing in co-op: the pause button opens the menu, the race keeps running, your car gets neutral input (it coasts and brakes at 10 m/s^2).
- First human across the line starts the "Final Dash" timer (20 s). A human still running when it expires is classified by distance behind all finishers. A finished car keeps driving on autopilot at 60% speed while its player sees "Waiting for partner" plus the partner's live progress.
- Partner disconnects mid-race: see 3.9. In short the race continues for the remaining player with their own place counting as the team place, no Tandem bonus and no duel points.
- Late join: a guest who joins a room while a race is running sees a waiting screen with the live progress strip and joins the next race.
- Solo is complete without the room: every screen and rule above works with `room === null`.

### 1.10 Controls

Touch (landscape, two thumbs), scheme `buttons` (default):
- Bottom-left: two large steer buttons side by side, each 22vmin wide x 26vmin high, 2vmin gap, inset by safe-area + 3vmin. A thumb sliding from one to the other switches direction without lifting (pointer tracking by position, not by element).
- Bottom-right: BOOST (round, 24vmin, outermost) and BRAKE (round, 17vmin, inboard and slightly higher).
- Auto-accelerate ON by default (throttle = 1 unless braking). With auto-accelerate off a third right-side button GAS appears above BOOST.
- Steering input ramps: target -1/0/+1, eased at 7 per second toward the target, 12 per second back to centre.

Touch scheme `slide` (optional in settings): the whole left half is a steer pad; steer = `clamp((pointerX - downX) / (0.09 * stageWidth), -1, 1)`; right side unchanged.

Keyboard: Left/Right or A/D steer, Up or W throttle, Down or S brake, Space or Shift boost, Esc or P pause, F fullscreen, R retry (results/pause only). Keyboard steering eases at 6 per second, 10 per second to centre. Auto-accelerate applies to keyboard only if the setting is on and the device has no touch (default off on desktop).

Gamepad (cheap, standard mapping only): left stick X steer (dead zone 0.15), A/RT throttle, B/LT brake, X/RB boost, Start pause. Poll in `read()`.

Haptics: `navigator.vibrate?.(15)` on bump and boost when the `haptics` setting is on (try/catch, ignore absence).

---

## 2. Architecture

### 2.1 Folder layout and ownership

```
racer/
  index.html  package.json  vite.config.ts  playwright.config.ts      WS0
  tsconfig.json  tsconfig.app.json  tsconfig.node.json                WS0
  public/favicon.svg                                                  WS0
  scripts/prepare-artifact.mjs                                        WS0 (WS11 verifies)
  public/manifest.webmanifest  public/icon.svg (SVG icons only)       WS0
  server/    hub.ts relay.ts static.ts lanInfo.ts *.test.ts           WS12 (LAN hub)
  docs/PLAN.md (this file)  docs/requests/*.md  docs/DEVIATIONS.md    see 5.0
  src/
    main.tsx  App.tsx  vite-env.d.ts                                  WS0 creates, WS10 owns afterwards
    shared/    types.ts constants.ts rng.ts math.ts track.ts testkit.ts   WS0 (frozen after WS0)
    content/   regions.ts tracks.ts cars.ts paints.ts campaign.ts     WS3
    engine/    race.ts physics.ts collisions.ts collectibles.ts standings.ts events.ts index.ts   WS1
    ai/        brains.ts decide.ts bot.ts roster.ts index.ts          WS2
    render/    renderer.ts road.ts background.ts sprites/ themes.ts weather.ts previews.ts harness.ts index.ts   WS4
    net/       transport.ts roomAdapter.ts localAdapter.ts memoryAdapter.ts protocol.ts clock.ts interp.ts session.ts claude-room.d.ts index.ts   WS5
    net/       lanAdapter.ts lanWire.ts lanAdapter.test.ts (these three files only)   WS12
    input/     inputManager.ts keyboard.ts touch.ts gamepad.ts TouchControls.tsx touch.css index.ts   WS6
    platform/  fullscreen.ts orientation.ts viewport.ts wakeLock.ts haptics.ts Stage.tsx stage.css index.ts   WS6
    audio/     audioManager.ts engineSound.ts sfx.ts music.ts index.ts   WS7
    state/     persistence.ts profile.ts settings.ts store.ts index.ts   WS8
    ui/        screens/ components/ hud/ index.ts                     WS9
    styles/    tokens.css base.css *.css                              WS9
    game/      loop.ts raceController.ts coopController.ts quality.ts debugApi.ts GameCanvas.tsx index.ts   WS10
    sim/       balance.test.ts perf.test.ts                           WS10
  e2e/         helpers.ts *.spec.ts                                   WS10
```

Dependency rules (enforced by review, and by a small test in WS0 that greps imports):
- `shared` imports nothing from the project.
- `server/**` imports only Node built-ins, `ws`, `qrcode-terminal` and `../src/net/lanWire.ts` (the wire types and limits shared by both ends). Nothing in `src/` imports `server/`.
- `content`, `engine`, `ai`, `net`, `state` import only `shared` (and `engine` may import `ai` and `content`; `ai` may import `content`; `net` imports nothing but `shared`).
- `render`, `input`, `platform`, `audio` import only `shared` (render may import `content` for names and ids).
- `ui` imports `shared`, `content`, `state`, `platform`, `input` (TouchControls), `render/previews`.
- `game` may import everything. Nothing imports `game` except `App.tsx`/`main.tsx`.
- No module outside `ui`, `input`, `platform`, `game` and `App.tsx` imports React.

Unit tests live next to the code as `*.test.ts` (Vitest, node environment, no DOM). Anything that touches the DOM or canvas is written so its logic is testable with plain objects (fake 2D context, fake storage, fake BroadcastChannel).

### 2.2 Shared types (`src/shared/types.ts`) - written by WS0 exactly as below

```ts
export type RegionId = 'saltglass' | 'pinewake' | 'ochre' | 'neonhaven' | 'frostfell' | 'afterglow';
export type TrackId = `${RegionId}-${1 | 2 | 3}`;
export type CarId = 'ember' | 'tidewing' | 'bruin' | 'sable' | 'voltaic' | 'halcyon';
export type WeatherKind = 'clear' | 'mist' | 'dust' | 'rain' | 'snow' | 'aurora';
export type Quality = 'low' | 'medium' | 'high';

/** One authored road section. Curve eases in over the first 25%, holds 50%, eases out 25%. */
export interface SectionDef {
  len: number;      // segments, >= 4
  curve: number;    // -6..6, positive = right
  dy: number;       // metres of height change across the section (eased), may be negative
}

export interface TrackDef {
  id: TrackId;
  region: RegionId;
  index: 1 | 2 | 3;
  name: string;
  blurb: string;            // <= 60 chars
  laps: number;
  aiLevel: number;          // 0..1
  weather: WeatherKind;
  maxCurve: number;
  recommendedCar: CarId;
  sections: SectionDef[];
}

/** Built geometry. Structure-of-arrays, never mutated after build. */
export interface Track {
  id: TrackId;
  segCount: number;
  length: number;                 // segCount * SEG_LEN
  curve: Float32Array;            // per segment
  y: Float32Array;                // segCount + 1 heights (y[segCount] === y[0] === 0)
  maxCurveSeg: number;            // index of the sharpest segment
}

export interface OrbDef { s: number; x: number; kind: 0 | 1 }   // 0 orb, 1 prism; s within one lap

export interface CarDef {
  id: CarId; name: string; shape: 'hatch' | 'coupe' | 'muscle' | 'wedge' | 'fastback' | 'hyper';
  topSpeed: number; accel: number; grip: number; boost: number; unlockStars: number; tier: number; // tier 0..5
}

export interface RegionDef {
  id: RegionId; name: string; tagline: string; unlockStars: number; tracks: TrackId[];
}

export const enum CarKind { Human = 0, Ai = 1, Remote = 2 }
export const enum CarFlag {
  Boosting = 1, Braking = 2, Offroad = 4, Drafting = 8, Finished = 16, Bumped = 32, Lost = 64,
}

export interface CarState {
  slot: number;            // 0..7, fixed for the race
  kind: CarKind;           // Remote = kinematic, written by the net layer
  owned: boolean;          // this client integrates and resolves collisions for it
  carId: CarId; paint: number; name: string; isPartner: boolean;
  s: number; x: number; v: number;
  ps: number; px: number;  // values at the previous tick, for render interpolation
  steer: number;           // -1..1 visual
  flags: number;           // CarFlag bitfield
  meter: number; boostT: number;
  orbs: number; bumps: number;
  lap: number;             // 1..laps
  lapStartMs: number; bestLapMs: number;   // bestLapMs = -1 until a lap is completed
  finishMs: number;        // -1 while running
  place: number;           // 1..8, updated every tick
  // AI only
  paceIndex: number; lane: number; targetX: number; targetV: number;
}

export type RacePhase = 'grid' | 'countdown' | 'racing' | 'done';

export interface RaceConfig {
  trackId: TrackId;
  seed: number;                     // uint32
  mode: 'solo' | 'coop';
  localSlot: number;
  entries: RaceEntry[];             // exactly FIELD_SIZE, index = slot, in grid order (slot 0 = P1)
  laps?: number;                    // override for tests/debug
}
export interface RaceEntry {
  kind: CarKind; owned: boolean; carId: CarId; paint: number; name: string;
  isPartner: boolean; paceIndex: number;   // paceIndex -1 for humans
}

export interface RaceState {
  cfg: RaceConfig;
  track: Track; trackDef: TrackDef; laps: number;
  orbs: OrbDef[]; orbsPerLap: number;
  orbTaken: Uint8Array;             // orbs.length, for the LOCAL car's current lap
  tick: number; timeMs: number;     // timeMs < 0 during countdown, 0 at GO
  phase: RacePhase;
  cars: CarState[];                 // length FIELD_SIZE, never reallocated
  order: Uint8Array;                // slots sorted by place
  rng: Rng;
  events: RaceEventBuffer;
  firstHumanFinishMs: number;       // -1 until set
}

export type RaceEventType =
  | 'countdown' | 'go' | 'orb' | 'prism' | 'boost' | 'boostEnd' | 'bump' | 'pass' | 'passed'
  | 'draft' | 'glowLink' | 'lap' | 'finalLap' | 'finish' | 'partnerFinish' | 'partnerLost';
export interface RaceEvent { type: RaceEventType; slot: number; value: number }
/** Fixed ring of 32 preallocated events. Consumers call drain(cb) once per frame. */
export interface RaceEventBuffer {
  push(type: RaceEventType, slot: number, value: number): void;
  drain(cb: (e: RaceEvent) => void): void;
}

export interface InputFrame { steer: number; throttle: number; brake: number; boost: boolean }

export interface FinalRow { slot: number; name: string; carId: CarId; paint: number; human: boolean;
  isLocal: boolean; isPartner: boolean; place: number; timeMs: number /* -1 = DNF */; }
export interface RaceOutcome {
  trackId: TrackId; mode: 'solo' | 'coop' | 'coop-split';
  rows: FinalRow[];                 // 8 rows sorted by place
  place: number; teamPlace: number; stars: number; badge: boolean; tandem: boolean;
  timeMs: number; bestLapMs: number; orbs: number; orbsTotal: number;
  duel: null | { me: number; partner: number };
}

export interface HudModel {           // one object, mutated in place by the controller
  place: number; field: number; lap: number; laps: number;
  speedKmh: number; meter: number; boosting: boolean; drafting: boolean;
  timeMs: number; countdown: number;  // 3,2,1,0(GO),-1 none
  progress: Float32Array;             // FIELD_SIZE values 0..1 by slot
  kinds: Uint8Array;                  // per slot: 0 ai, 1 me, 2 partner
  partner: null | { name: string; gapM: number; link: 'ok' | 'weak' | 'lost'; finished: boolean };
  banner: string;                     // '' or 'FINAL LAP', 'FINAL DASH 14', 'WAITING FOR PARTNER'
  wrongWayOrOffroad: boolean;
}

export interface TrackResult { stars: number; badge: boolean; bestPlace: number; bestTimeMs: number; bestLapMs: number; coop: boolean }
export interface Profile {
  version: 1;
  nickname: string;                 // 1..12 chars
  carId: CarId; paint: number;
  results: Partial<Record<TrackId, TrackResult>>;
  stats: { races: number; wins: number; coopRaces: number; duelWins: number; duelLosses: number; orbs: number; distanceKm: number };
  lastRoomCode: string;             // '' or 4 chars
}
export interface Settings {
  version: 1;
  master: number; music: number; sfx: number; muted: boolean;      // volumes 0..1
  controlScheme: 'buttons' | 'slide';
  autoAccel: boolean;
  quality: 'auto' | Quality;
  reducedMotion: boolean;
  forceRotate: boolean;             // "play sideways" stage rotation
  autoFullscreen: boolean;
  haptics: boolean;
  showFps: boolean;
}
```

Also in `shared/constants.ts`: `REGION_IDS`, `TRACK_IDS` (18, in campaign order), `CAR_IDS` (in tier order), `PAINT_COUNT = 10`, `WEATHER_GRIP`.

`shared/rng.ts`: `mulberry32(seed): Rng` with `interface Rng { next(): number; int(n: number): number; range(a: number, b: number): number; fork(label: string): Rng; state(): number }` and `hashString(s): number` (FNV-1a 32-bit).

`shared/math.ts`: `clamp`, `lerp`, `easeInOut`, `approach(value, target, maxDelta)`, `wrap(v, max)`.

`shared/track.ts`: `buildTrack(def: TrackDef): Track` (throws if `sum(dy) !== 0` or a section is shorter than 4), `segIndex(track, s)` (wraps, works for negative `s`), `curveAt(track, s)`, `heightAt(track, s)` (linear inside a segment), `maxCurveAhead(track, s, metres)`.

`shared/testkit.ts`: `makeTestTrackDef(sections?)`, `makeEntries(mode)`, used by every workstream's unit tests so nobody needs another workstream's code to construct a race.

### 2.3 Module public APIs (WS0 creates each `index.ts` with these exact signatures)

Stubs must type-check and be callable. A stub returns a harmless value (noted per function) so that the app boots and `npm test` is green right after WS0.

```ts
// content/index.ts (WS3)
export const REGIONS: RegionDef[]; export const TRACKS: TrackDef[]; export const CARS: CarDef[];
export const PAINTS: { name: string; hex: string; hex2?: string }[];
export function getTrack(id: TrackId): TrackDef; export function getCar(id: CarId): CarDef; export function getRegion(id: RegionId): RegionDef;
// campaign.ts
export function starsForPlace(place: number): number;
export function totalStars(results: Profile['results']): number;
export function totalBadges(results: Profile['results']): number;
export function isRegionUnlocked(results: Profile['results'], id: RegionId): boolean;
export function isTrackUnlocked(results: Profile['results'], id: TrackId): boolean;
export function isCarUnlocked(results: Profile['results'], id: CarId): boolean;
export function isPaintUnlocked(results: Profile['results'], paint: number): boolean;
export function unlockedTrackMask(results: Profile['results']): number;         // bit i = TRACK_IDS[i]
export function trackFromMask(maskA: number, maskB: number, id: TrackId): boolean;
export function computeOutcome(input: OutcomeInput): RaceOutcome;               // single source of truth for stars/badge/duel
export interface OutcomeInput {
  trackId: TrackId; mode: RaceOutcome['mode']; rows: FinalRow[]; laps: number; orbsPerLap: number;
  me: { orbs: number; bestLapMs: number }; partner: null | { orbs: number; bestLapMs: number };
}
export function newUnlocks(before: Profile['results'], after: Profile['results']): { regions: RegionId[]; tracks: TrackId[]; cars: CarId[]; paints: number[] };
// WS0 stub: one region, one track (a 520-segment oval of two straights and two curves), the 6 cars table, real campaign functions may be stubs returning 0/true.

// engine/index.ts (WS1)
export function createRace(cfg: RaceConfig): RaceState;
export function stepRace(race: RaceState, localInput: InputFrame): void;       // advances exactly one tick
export function setRemoteCar(race: RaceState, slot: number, s: number, x: number, v: number, flags: number, meter: number): void;
export function adoptCars(race: RaceState, slots: number[]): void;             // Remote -> owned Ai (host loss takeover)
export function dropCar(race: RaceState, slot: number): void;                  // partner lost: sets Lost flag, car stops colliding and is ranked last
export function forceFinish(race: RaceState, slot: number, timeMs: number): void;
export function finalRows(race: RaceState): FinalRow[];                        // valid in any phase; unfinished cars ranked by s
export function placeOrbs(track: Track): OrbDef[];
export function isRaceOver(race: RaceState): boolean;

// ai/index.ts (WS2)
export function buildRoster(trackId: TrackId, seed: number, aiCount: number): RaceEntry[];   // AI entries in grid order
export function buildEntries(opts: { trackId: TrackId; seed: number; mode: 'solo' | 'coop';
  humans: { carId: CarId; paint: number; name: string; isLocal: boolean }[]; raceId: number;
  localIsHost: boolean }): { entries: RaceEntry[]; localSlot: number; partnerSlot: number };
export function aiDecide(race: RaceState, car: CarState): void;                // writes car.lane, car.targetX, car.targetV, Boosting flag
export function botInput(race: RaceState, slot: number, skill: number, out: InputFrame): void;   // autopilot for a human car
// WS0 stub: aiDecide sets targetV = 50, targetX = LANE_X[slot % 3]; botInput steers to x = 0, throttle 1.

// render/index.ts (WS4)
export interface Renderer {
  setScene(race: RaceState): void;                 // builds scenery, sprite atlas and palettes for the race's region
  resize(cssW: number, cssH: number, dpr: number): void;
  setQuality(q: Quality): void;
  draw(race: RaceState, alpha: number, nowMs: number, reducedMotion: boolean): void;
  stats(): { drawCalls: number; segmentsDrawn: number; spritesDrawn: number };
  dispose(): void;
}
export function createRenderer(canvas: HTMLCanvasElement): Renderer;
export function drawCarPreview(canvas: HTMLCanvasElement, carId: CarId, paint: number): void;
export function drawRegionThumb(canvas: HTMLCanvasElement, region: RegionId): void;
export function drawTrackMinimap(canvas: HTMLCanvasElement, def: TrackDef): void;   // top-down path integrated from curve
// WS0 stub: draw() clears to a flat colour and draws a text "render stub".

// net/index.ts (WS5)  - see section 3 for the full types
export function createTransport(opts: TransportOptions): Promise<NetTransport | null>;
export function createSession(transport: NetTransport | null, me: SessionIdentity): CoopSession;

// input/index.ts (WS6)
export interface InputManager {
  read(out: InputFrame): void; setScheme(s: Settings['controlScheme']): void; setAutoAccel(on: boolean): void;
  setEnabled(on: boolean): void; onAction(cb: (a: 'pause' | 'fullscreen' | 'retry') => void): () => void; dispose(): void;
  touch: TouchState;      // shared mutable state the TouchControls component writes into
}
export function createInput(target: Window): InputManager;
export function TouchControls(props: { input: InputManager; scheme: Settings['controlScheme']; autoAccel: boolean; meter: number }): JSX.Element;

// platform/index.ts (WS6)
export function installViewportGuards(): void;                      // idempotent, see 4.2
export function isTouchDevice(): boolean;
export function fullscreenSupported(): boolean; export function isFullscreen(): boolean;
export function enterFullscreen(el?: HTMLElement): Promise<'fullscreen' | 'fallback'>;   // must be called inside a user gesture
export function exitFullscreen(): Promise<void>; export function onFullscreenChange(cb: () => void): () => void;
export function requestWakeLock(): void; export function releaseWakeLock(): void;
export function vibrate(ms: number): void;
export function Stage(props: { requireLandscape: boolean; forceRotate: boolean; onForceRotate(on: boolean): void; children: React.ReactNode }): JSX.Element;
export function useStageSize(): { w: number; h: number; rotated: boolean; portrait: boolean };

// audio/index.ts (WS7)
export interface AudioManager {
  unlock(): void;                                    // call from every pointerdown/keydown until running
  setVolumes(v: { master: number; music: number; sfx: number; muted: boolean }): void;
  playSfx(name: SfxName, intensity?: number): void;
  startEngine(car: CarId): void; updateEngine(speedFrac: number, throttle: number, boosting: boolean, offroad: boolean): void; stopEngine(): void;
  playMusic(key: RegionId | 'menu' | 'results'): void; stopMusic(fadeMs?: number): void;
  suspend(): void; resume(): void;
}
export type SfxName = 'click' | 'back' | 'count' | 'go' | 'orb' | 'prism' | 'boost' | 'bump' | 'pass' | 'lap' | 'finish' | 'star' | 'unlock' | 'link' | 'join' | 'leave';
export const audio: AudioManager;

// state/index.ts (WS8)
export const useGame: UseBoundStore<StoreApi<GameStore>>;
export type Screen = 'title' | 'campaign' | 'garage' | 'settings' | 'multiplayer' | 'room' | 'race' | 'results';
export interface RaceRequest { trackId: TrackId; mode: 'solo' | 'coop'; nonce: number }
export interface GameStore {
  screen: Screen; profile: Profile; settings: Settings;
  raceRequest: RaceRequest | null; lastOutcome: RaceOutcome | null; lastUnlocks: ReturnType<typeof newUnlocks> | null;
  toast: string | null;
  nav(screen: Screen): void;
  requestRace(trackId: TrackId, mode: 'solo' | 'coop'): void;        // sets raceRequest, nav('race')
  commitOutcome(outcome: RaceOutcome, unlocks: GameStore['lastUnlocks']): void;   // merges into profile (max), saves, nav('results')
  setNickname(n: string): void; selectCar(id: CarId): void; selectPaint(p: number): void;
  updateSettings(patch: Partial<Settings>): void; setLastRoomCode(code: string): void;
  showToast(t: string | null): void; resetProfile(): void;
}
```

The `ui` package exports `export function AppShell(props: { session: CoopSession; raceSlot: React.ReactNode }): JSX.Element` (routes on `useGame().screen`, renders `raceSlot` for the `race` screen) and `export function Hud(props: { modelRef: { current: HudModel }; onPause(): void; onFullscreen(): void }): JSX.Element`, which runs its own `requestAnimationFrame` reader: speed, meter and progress dots are written straight to DOM refs every frame; place, lap, banner and countdown via a compare-and-set so React does not re-render per frame.

### 2.4 Track DSL (`src/content/tracks.ts`)

Helpers (in `content`): `st(len)`, `turn(len, curve)`, `hill(len, dy)`, `sweep(len, curve, dy)`; a track is `sections: [st(30), turn(60, 2), hill(40, 8), ...]`. `buildTrack` expands a section into segments: for segment `k` of a section with `len = n`, `t = k / n`; curve multiplier is `easeInOut(t / 0.25)` for `t < 0.25`, 1 in the middle, `easeInOut((1 - t) / 0.25)` for `t > 0.75`; height follows `y0 + dy * easeInOut(t)`.

### 2.5 Fixed timestep and determinism

`game/loop.ts`:

```ts
let acc = 0; let last = performance.now();
function frame(now) {
  const real = Math.min(now - last, 250); last = now;
  acc += real * timeScale;                       // timeScale 1 normally, debug up to 8
  let steps = 0;
  while (acc >= STEP_MS && steps < MAX_STEPS) { controller.tick(); acc -= STEP_MS; steps++; }   // STEP_MS = 1000/60, MAX_STEPS = 8 * timeScale
  if (steps === MAX_STEPS) acc = 0;              // drop the backlog, never spiral
  controller.render(acc / STEP_MS, now);
  requestAnimationFrame(frame);
}
```

Determinism rules for `shared`, `engine`, `ai`, `content`:
- No `Math.random`, no `Date.now`, no `performance.now`. Randomness only via `race.rng` and forks of it. Time only via `race.tick`.
- `stepRace` mutates the existing `RaceState`; it allocates nothing (no array literals, no closures, no object spreads in the tick path). Events go into the preallocated ring.
- Iteration order is by slot index. Sorting `order` uses an insertion sort on the fixed `Uint8Array`.
- Test: two races with the same config and the same input script produce identical `(s, x, v)` for all cars after 10 000 ticks.

`stepRace` order of operations per tick: (1) copy `s, x` to `ps, px` for every car; (2) phase and clock (`timeMs = (tick - goTick) * 1000 / 60`, countdown events at -3000/-2000/-1000/0); (3) if racing: for each owned AI car `aiDecide` then integrate the rail car; integrate the owned human car from input; Remote cars are left as set by `setRemoteCar`; (4) collisions for owned cars; (5) drafting, passes, orbs, Glow Link for the local human car; (6) lap and finish detection for owned cars (Remote finishes arrive via `forceFinish`); (7) `place` and `order`; (8) Final Dash and `phase = 'done'` when every human is finished or lost or the dash expired and all owned AI either finished or 3 s passed; (9) `tick++`.

Finished cars: a finished human car is driven by `botInput` at skill 0.6 with throttle capped so `v <= 0.6 * topSpeed`.

### 2.6 Rendering design (`src/render/`)

Classic segment projection with a precomputed scene:

- Camera: height 2.6 m above the road at the camera's `s`, 7.5 m behind the local car, FOV 90 degrees (`cameraDepth = 1 / tan(45deg)`), horizon follows hills. Camera `x` = local car `x * 0.85`. Curve render scale: per segment `dx += curve * 0.0018` (tunable inside render only) accumulated front to back.
- Draw distance by quality: low 110 segments, medium 160, high 220. Backing-store scale: `dpr = min(devicePixelRatio, cap)` with cap low 1, medium 1.5, high 2; additionally the backing width is capped at 960 / 1280 / 1600 px.
- Per frame: (1) sky gradient blit; (2) 3 parallax layers (pre-rendered to offscreen canvases once per scene, horizontally tiled, offset driven by accumulated curve x speed and by hill pitch); (3) road segments back to front: ground strip, rumble (alternates every 2 segments), road, lane dashes, start/finish checker on segment 0, glow edge lines at night; (4) sprites back to front per segment: scenery, orbs, cars with clipping against the nearest hill crest; (5) weather particles (pooled, screen space); (6) local car last, with boost trail, drift tilt from `steer`, shadow; (7) speed lines and vignette while boosting (skipped with `reducedMotion`, which also disables camera shake and roll).
- Fog and distance tint: 16 precomputed colour steps per palette entry (strings built once in `setScene`). No colour string or gradient is created in `draw`.
- Sprites: every prop and every car (6 shapes x 3 steer frames, tinted per paint actually used in this race) is drawn once with Canvas path code into an offscreen atlas in `setScene`; `draw` only calls `drawImage`. Scenery placement is generated in `setScene` from `hashString(track.id)` and the region's scenery rules (density per side, min spacing, special "landmark" prop every ~150 segments), stored in typed arrays indexed by segment.
- Name tags: partner's nickname above their car (pre-rendered to a small canvas when the scene is set). AI cars have no tags.
- Night regions: headlight cone as a pre-rendered translucent sprite, lit windows, neon signs with a slow two-step blink keyed on `nowMs`.
- No allocation in `draw`: projection scratch data lives in `Float32Array`s sized for 220 segments; particle pools are fixed.
- `stats()` counters reset every frame (used by tests and the perf overlay).
- `harness.ts`: when the URL has `?harness=render&track=<id>` `main.tsx` mounts a full-window canvas and flies the camera along the track at 60 m/s with a few dummy cars. This is how WS4 develops without the rest of the game.

### 2.7 Audio design (`src/audio/`)

One `AudioContext` created lazily on the first `unlock()` (user gesture); `unlock()` also calls `resume()`. Graph: `engineBus`, `sfxBus`, `musicBus` -> `master` -> soft-knee compressor -> destination. On `visibilitychange` hidden: `suspend()`.

- Engine: two detuned sawtooth oscillators plus a square sub one octave down through a low-pass filter; a five-gear model maps `speedFrac` to rpm (`rpm = 0.25 + 0.75 * frac(gearPos)`, gear up-shifts dip the pitch), frequency 55-220 Hz, filter cutoff and gain follow throttle; boost adds band-passed noise and +3 semitones; off road adds low noise. Per-car timbre: detune and filter Q table. Parameter changes use `setTargetAtTime` (no per-frame node creation).
- SFX: short synthesized one-shots built from oscillators and a shared pre-generated noise buffer. Orb pick-ups climb a pentatonic scale with the combo count (reset after 1.5 s).
- Music: a step sequencer with a 25 ms scheduler timer and 120 ms look-ahead. Each key (`menu`, `results`, six regions) has a tempo (96-132 bpm), a scale and seeded 16-step patterns for bass, arpeggio, pad chords and noise hat, arranged in 8-bar sections with fills. All procedural; no samples; no melody copied from anywhere.
- In a node test environment (no `AudioContext`) every method is a no-op.

### 2.8 Persistence (`src/state/`)

Follow `ashen-veil/src/state/persistence.ts`: `StorageLike`, `browserStorage()` with a probe and `MemoryStorage` fallback, `Envelope { saveVersion, savedAt, data }`, per-key migrations, sanitize on load, discard on corruption.

- `SAVE_VERSION = 1`. Keys: `afterglow.profile`, `afterglow.settings`, each suffixed with `.<slot>` when the URL has `?slot=<a-z0-9>{1,8}` (needed so two tabs in one browser can hold two different profiles for `?net=local`).
- `MIGRATIONS: Record<number, (data: unknown) => unknown>` keyed by the version upgraded from. Ship one real migration `0 -> 1` for the pre-release shape `{ stars: Record<string, number>, name: string }` (maps to `results[id].stars` and `nickname`) so the path is exercised by tests.
- `sanitizeProfile` clamps every number, drops unknown track ids, falls back to `ember`/paint 0 when the stored car or paint is not unlocked (uses `TRACK_IDS`, `CAR_IDS` from `shared`; the unlock check is injected as a function parameter so `state` does not import `content`), trims the nickname to 12 characters after removing control characters. Default nickname: `"Racer" + two random digits` (this one use of `Math.random` is fine, it is outside the engine).
- Default settings: master 0.8, music 0.6, sfx 0.9, muted false, `controlScheme: 'buttons'`, `autoAccel: isTouchDevice`, `quality: 'auto'`, `reducedMotion` from `prefers-reduced-motion`, `forceRotate: false`, `autoFullscreen: true`, haptics true, showFps false.
- Saves are debounced 300 ms and wrapped in try/catch; a failed save never throws.

### 2.9 Debug API (`?debug`, `window.__agr`) - `src/game/debugApi.ts`

```ts
interface AgrDebug {
  version: string;
  state(): {
    screen: Screen;
    race: null | { trackId: TrackId; phase: RacePhase; tick: number; timeMs: number; lap: number; laps: number; place: number;
                   s: number; x: number; v: number; meter: number; finished: boolean;
                   cars: { slot: number; kind: number; s: number; x: number; v: number; place: number; finished: boolean; name: string }[] };
    outcome: RaceOutcome | null;
    net: { status: string; role: 'host' | 'guest' | null; code: string | null; phase: string | null; partner: string | null; link: string | null; sentPerSec: number };
    profile: Profile; settings: Settings;
  };
  startRace(trackId: TrackId, opts?: { carId?: CarId; laps?: number; seed?: number }): void;   // solo
  autopilot(on: boolean, skill?: number): void;     // botInput drives the local car, default skill 0.9
  timeScale(n: number): void;                       // 1..8
  finishNow(place?: number): void;                  // forces the local finish, for UI tests
  grantStars(perTrack: number): void; unlockAll(): void; resetProfile(): void;
  perf(): { frames: number; avgFrameMs: number; maxFrameMs: number; steps: number; heapMB: number | null; drawCalls: number };
  net: { simulate(o: { lag?: number; jitter?: number; drop?: number }): void; cut(ms: number): void };   // local/memory transports only
  input(frame: Partial<InputFrame> | null): void;   // override the local input (null = real input)
}
```

URL flags (parsed once in `main.tsx`): `?debug`, `?net=auto|lan|room|local|off` (default `auto`, see 3.2), `&lag=`, `&jitter=`, `&drop=` (simulated on receive in the `lan` and `local` adapters), `?slot=`, `?harness=render`, `?seed=`. `debug.net.cut(ms)` on the `lan` transport closes the socket and blocks reconnecting for `ms`.

---

## 3. Netcode

### 3.1 Facts and principles

- The second player usually has no claude.ai account. The primary online path is therefore the LAN hub (3.11): a relay that offers exactly the room semantics this protocol needs (a lobby, named rooms, one presence object per peer per room, a peers list, stable peer labels). The artifact `room` capability is the secondary path and offers the same semantics. The protocol in 3.3-3.9 is identical on every transport.
- Only presence is used: `setPresence(patch)` in the lobby room and in one named room. On the artifact path `emit`/`on` are never called (the second player may be a Viewer). The hub has no message-passing feature at all.
- Presence is latest-value-wins state, handed to newcomers and re-asserted on reconnect, so the whole protocol is "everyone publishes their current state; everyone derives what to do from the set of current states". There are no messages to lose.
- Everything read from another peer is untrusted: parsed, type-checked and clamped by `protocol.ts` before any other code sees it. Nicknames are rendered as text nodes only.
- Self is the peer with `sameTab === true` (not `isMe`: two tabs of one account are two different players, which is also how the owner will test).
- The lobby presence may be shown by the platform to the viewer's own Claude conversation; it contains only a nickname, a paint index and a room code. Nothing sensitive is ever published.
- Rate: at most 20 presence writes per second across all rooms per page (race: 15 Hz in the game room, lobby untouched during a race; menus: on change only, at most 4 Hz). The `room` and `lan` adapters enforce a hard floor of 50 ms between writes per room and coalesce (latest merged object wins).

### 3.2 Transport interface (`src/net/transport.ts`)

```ts
export type Unsub = () => void;
export interface NetPeer { peer: string; self: boolean; presence: Readonly<Record<string, unknown>>; updatedAt: number }
export interface NetRoom {
  readonly name: string | null;                          // null = lobby
  setPresence(patch: Record<string, unknown>): void;     // fire-and-forget; null value removes a key; never throws
  peers(): readonly NetPeer[];
  onPeers(cb: (peers: readonly NetPeer[]) => void): Unsub;
  connected(): boolean;
  onConnection(cb: (connected: boolean) => void): Unsub;
  onEnded(cb: (code: string) => void): Unsub;            // room lost (terminal or join failure after reconnect)
  leave(): void;
}
export interface NetTransport {
  readonly kind: 'lan' | 'room' | 'local' | 'memory';
  readonly lobby: NetRoom;
  join(name: string): Promise<NetRoom>;                  // rejects with Error(code)
  now(): number;                                         // ms; performance.now() or the memory hub's virtual clock
  dispose(): void;
}
export interface TransportOptions { mode: 'auto' | 'lan' | 'room' | 'local' | 'off'; lag?: number; jitter?: number; drop?: number; wsUrl?: string }
```

`createTransport` selection (`mode: 'auto'`), first success wins:
1. If `window.claude?.use` does not exist (we are not inside an artifact): probe the hub. Open `new WebSocket(wsUrl ?? (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws')` inside try/catch and wait up to 1500 ms for a valid `welcome` frame (3.11). Success -> `lan` transport.
2. If `window.claude?.use` exists: `room` adapter; if it resolves `null`, fall through.
3. Otherwise resolve `null` (solo only). `local` is used only when asked for with `?net=local`; `off` resolves `null` immediately. An explicit `lan` or `room` mode tries only that adapter.

Adapters (the `lan` adapter is specified in 3.11):
- `roomAdapter.ts`: `const room = await (window as any).claude?.use?.('room')` inside try/catch; `null`/throw -> `createTransport` resolves `null`. Maps `Peer` -> `NetPeer` (`self = sameTab`), ignores peers with `kind === 'agent'`. Presence rejections are caught: `invalid_argument` is logged once with the byte size (a bug), terminal codes (`revoked`, `not_granted`, `capability_disabled`, `capability_removed`, `transform_error`) fire `onEnded` on every room. `connected()` is debounced: a true-to-false edge is reported only after it persists 2 s. A minimal ambient type for the parts used goes in `claude-room.d.ts` (hand-written subset of the contract at `/tmp/claude-0/bundled-skills/2.1.332/2c3abf557c8472a14e9f306bdf507029/artifact-capabilities/0.2.99/room.d.ts`; read that file first).
- `localAdapter.ts`: `BroadcastChannel('agr-net-v1')`. Each tab has a random 16-char peer id. Messages: `{ t: 'p', room, peer, presence }` (full merged object) on every change, `{ t: 'hb', room, peer }` every 1000 ms, `{ t: 'bye', room, peer }` on `leave()` and `pagehide`, `{ t: 'hello', room }` on join (others answer with their `p`). A peer with no message for 3000 ms is removed. Optional simulated lag/jitter/drop applied on receive (drop never applies to `bye`). Enforces the 4 KiB merged-size limit with a console error so size bugs show up locally.
- `memoryAdapter.ts`: `class MemoryHub { constructor(seed?: number); createTransport(peerId: string): NetTransport; advance(ms: number): void; setLink(o: { lag?: number; jitter?: number; drop?: number }): void; disconnect(peerId: string): void; reconnect(peerId: string): void; kill(peerId: string): void; sent(peerId: string): number }`. Virtual clock, deterministic rng, delivery queue ordered by due time, coalescing to 30 Hz per peer per room like the real thing, `disconnect` flips `connected()` and stops delivery both ways while keeping presence (reconnect re-asserts it), `kill` removes the peer (others see it leave).

### 3.3 Rooms and pairing

- Lobby (default room): a page that is hosting an open game publishes `ag: { v: 1, n: nick, p: paint, code: 'k7mq', st: 'open' | 'full' | 'racing', trk: trackIndex }`; everyone else publishes nothing (`ag: null`). The Multiplayer screen lists peers whose `ag` parses and whose `st === 'open'`, newest first, at most 8.
- Game room name: `'agr-' + code`. Code = 4 characters from `abcdefghjkmnpqrstuvwxyz23456789`, generated with `crypto.getRandomValues` (fallback `Math.random`). Displayed upper-case in a large monospace-ish type; input accepts either case, strips spaces. The name satisfies `^[a-z0-9][a-z0-9_.-]{0,47}$`.
- Create: generate code -> `join` -> publish own room presence with `role: 'H'`, `e: 1` -> wait 1500 ms (peers trickle in) -> if another valid `H` is already there, leave and retry with a new code (max 3) -> publish the lobby ad.
- Join by code or by tapping a listed game: `join` -> publish `role: 'G'` -> wait up to 4000 ms for a valid host -> none: leave, "No game with that code". Host found but `g.gp` names another peer for 2500 ms: leave, "That game is full".
- A page is in at most one game room. Leaving a room clears the lobby ad.
- `profile.lastRoomCode` is stored on a successful join/create and offered as "Rejoin K7MQ" on the Multiplayer screen for the rest of that session.

### 3.4 Roles and host election

- The creator is the host (`role: 'H'`). The host accepts exactly one guest: the first valid `G` peer it sees (ties: smallest `peer` string) and names it in `g.gp`. The guest considers itself admitted when the host's `g.gp` equals its own peer label.
- Every host claim carries an epoch `e` (integer, starts at 1). If two valid `H` peers are visible, the one with the higher `e` wins; equal `e`: the smaller `peer` string wins. The loser demotes itself to `G` in the room lobby phase, or leaves with "code already in use" if it was still in its 1500 ms creation window.
- Host gone (peer left the room, or its presence is stale as defined in 3.9) while the phase is `lobby` or `results`: after 3000 ms the admitted guest promotes itself: `role: 'H'`, `e: oldE + 1`, keeps the code, takes over the lobby ad. If the old host comes back it sees the higher epoch and becomes the guest.
- Host gone during `load` or `count`: the guest returns to the room lobby and promotes as above.
- Host gone during `race`: split, see 3.9.

### 3.5 Presence schema in the game room (short keys; all numbers are integers unless noted)

Every peer:

| Key | Type | Meaning |
|---|---|---|
| `v` | 1 | protocol version; a peer with another `v` is ignored and the UI shows "Your partner has a different game version - both reload" |
| `role` | `'H'` or `'G'` | |
| `e` | int >= 1 | host epoch (guest copies the host's) |
| `n` | string <= 12 | nickname |
| `p` | 0..9 | paint |
| `c` | 0..5 | car index into `CAR_IDS` |
| `prog` | int 0..2^18-1 | unlocked track mask |
| `rdy` | 0/1 | ready (guest) |
| `sug` | -1..17 | guest's suggested track index, -1 none |
| `ack` | int | highest `raceId` whose track this peer has built |
| `k` | array | car packet, only during count/race: `[raceId, tMs, s*10, x*1000, v*10, flags, meter, orbs, lap, bestLapMs]` |
| `fin` | array or null | `[raceId, finishMs]` once finished |
| `solo` | int | `raceId` in which this peer declared a split (0 = none) |

Host only:

| Key | Type | Meaning |
|---|---|---|
| `g` | object | `{ ph: 'lobby' | 'load' | 'count' | 'race' | 'results', id: raceId, trk: 0..17, seed: uint32, gp: guestPeer or '', d: [hostDuelTotal, guestDuelTotal] }` |
| `ai` | array | during count/race: flat `[s*10, x*1000, v*10, flags]` x 6 in AI slot order |
| `res` | object or null | `{ id: raceId, o: [[slot, finishMs or -1], ... 8 entries in final order], orb: [hostOrbs, guestOrbs], bl: [hostBestLap, guestBestLap] }` |

Byte budget (JSON text): fixed fields about 110 bytes, `k` about 60, `g` about 95, `ai` 6 x about 20 = 120, `res` about 150. Worst case (host during results) is under 600 bytes, far below the 4096 limit. `protocol.ts` exports `presenceBytes(obj)` and a unit test asserts every phase stays under 1024 bytes with maximal field values.

`protocol.ts` exports: `encodeLobbyAd`, `parseLobbyAd`, `encodeRoomPresence(state)`, `parseRoomPresence(raw): RoomPeerMsg | null`. Parsing rules: every field is checked with `typeof`, `Number.isFinite`, `Number.isInteger` where applicable and clamped to its range; arrays must have the exact length; unknown `ph` or `role` -> the whole presence is rejected (`null`); strings have control and invisible characters removed (`/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f\u2060-\u206f\ufeff]/g`, written with these exact escapes, never literal invisible characters) and are cut to 12 code points; `trk` must index `TRACK_IDS`.

Motion plausibility (applied by the session when feeding remote cars, per remote car): `s` may not decrease by more than 5 m and may not advance by more than `MAX_PLAUSIBLE_SPEED * dtReal * 1.5 + 10` m since the last accepted packet, otherwise the value is clamped to that bound; `v` in [0, 110]; `x` in [-2.5, 2.5]; `meter` in [0, 100]; packets whose `raceId` is not the current one are ignored; packets whose `tMs` is not newer than the last accepted one are ignored.

### 3.6 Race lifecycle (state machine driven by the host's `g.ph` and `g.id`)

Host states and transitions:

| From | Trigger | To | Host does |
|---|---|---|---|
| `lobby` | host presses Start (enabled when a guest is admitted and `rdy === 1`, or immediately with "Start solo in room" if no guest) | `load` | `id += 1`, pick `seed` (uint32 from `crypto`), publish `g`, build the race locally |
| `load` | guest's `ack === id` (or no guest), or 6000 ms timeout | `count` (on ack) or back to `lobby` with notice "Partner did not load" (on timeout) | on `count`: start the local race in `countdown` phase |
| `count` | local `timeMs >= 0` | `race` | |
| `race` | local race `phase === 'done'` | `results` | publish `res`, compute outcome, add duel points to `g.d` |
| `results` | host presses Continue | `lobby` | clear `res`, `k`, `ai`, `fin` |

Guest: follows the host's `(id, ph)`. It only moves forward within one `id` (`load` < `count` < `race` < `results`) and resets on a larger `id` or on `lobby`. On `load`: build the track and race from `(trk, seed, id)`, then publish `ack: id`. On `count`: start the countdown clock (3.7). On `results`: adopt `res` (3.8). If the guest was admitted while the host is already in `count` or `race` with an `id` it has not acked, it goes to the spectate screen until the next `lobby`.

Both sides derive the same grid from the same inputs: `buildEntries({ trackId, seed, mode: 'coop', humans: [host, guest], raceId: id, localIsHost })`. Human car and paint come from each peer's presence at `load` time (frozen by the host into its own race; the guest reads the host's `c`/`p` and its own). The AI roster is derived from `(trackId, seed)` and never sent.

`CoopSession` (public surface used by UI and game):

```ts
export interface SessionIdentity { nick: string; paint: number; carId: CarId; progMask: number }
export type RoomPhase = 'lobby' | 'load' | 'count' | 'race' | 'results' | 'spectate';
export interface SessionView {
  status: 'unavailable' | 'idle' | 'joining' | 'in-room';
  transport: 'lan' | 'room' | 'local' | 'memory' | 'none';
  connected: boolean;
  openGames: { code: string; nick: string; paint: number; trackIndex: number }[];
  error: string | null;                         // last user-facing error, cleared on next action
  room: null | {
    code: string; role: 'host' | 'guest'; phase: RoomPhase; raceId: number; trackIndex: number;
    meReady: boolean; canStart: boolean;
    partner: null | { nick: string; paint: number; carIndex: number; ready: boolean; progMask: number; suggest: number; link: 'ok' | 'weak' | 'lost' };
    duel: [me: number, partner: number]; notice: string | null;
  };
}
export interface RaceStartInfo { raceId: number; trackId: TrackId; seed: number; entries: RaceEntry[]; localSlot: number; partnerSlot: number; isHost: boolean }
export interface CoopSession {
  view(): SessionView; subscribe(cb: () => void): Unsub;      // view() returns the same object until something changes (useSyncExternalStore friendly)
  setIdentity(me: SessionIdentity): void;
  create(): Promise<void>; join(code: string): Promise<void>; leave(): void;
  setReady(ready: boolean): void; suggestTrack(index: number): void;
  selectTrack(index: number): void; start(): void; continueToLobby(): void;      // host only, no-ops for the guest
  // race binding, called by game/coopController
  onRaceStart(cb: (info: RaceStartInfo) => void): Unsub;
  raceLoaded(raceId: number): void;                           // guest: sets ack; host: marks own load
  preTick(race: RaceState, nowMs: number): void;              // writes Remote cars, drives the guest countdown clock, detects split, applies remote finishes
  postTick(race: RaceState, nowMs: number): void;             // publishes k (+ ai for the host) every 4th tick, fin when finished
  onSplit(cb: (reason: 'partner-lost' | 'host-lost') => void): Unsub;
  onResults(cb: (res: { rows: FinalRow[]; partner: { orbs: number; bestLapMs: number } | null }) => void): Unsub;
  update(nowMs: number): void;                                // call at >= 4 Hz outside races (timers: promotion, join timeouts)
  dispose(): void;
}
```

With `transport === null` the session is permanently `status: 'unavailable'` and every method is a safe no-op.

### 3.7 Clocks, countdown, interpolation, ownership

There is no shared clock, so everything is expressed in race time (`tMs`, 0 at GO), which each client counts in its own simulation ticks.

- Host: at `count` it starts its race; its `timeMs` runs from -4000. Its `k[1]` carries that time.
- Guest countdown alignment: while the host is in `count`, for every host packet compute `offset = k.tMs - transport.now()` at reception and keep `best = max(best, offset)` (the sample with the least latency). The guest's estimate of host race time is `transport.now() + best`. The guest's race is created frozen in `countdown` phase; each frame the session sets the guest race clock to that estimate (in whole ticks) until it reaches 0, then the guest's race runs on its own ticks and is never slewed again. Result: the guest's GO is late by the minimum one-way latency (tens of ms), each player's finish time is measured from their own GO, so it is fair. If no host packet with `tMs` arrives within 3000 ms of seeing `count`, the guest uses `-4000` at first sight of `count`.
- What each side simulates: each client simulates its own human car (authoritative for it). The host simulates all 6 AI. The guest receives AI as Remote cars. The partner's human car is a Remote car on both sides.
- Sampling remote cars (`interp.ts`): per remote car keep a ring of the last 6 accepted snapshots `(tMs, s, x, v, flags)`. Each tick sample at `T = clamp(ownRaceTimeMs, newest.t - 500, newest.t + 250)`: between two snapshots interpolate `s` and `v` linearly; beyond the newest extrapolate `s += v * dt` for at most 250 ms, then hold `v` and decay it by 10 m/s^2 (the car visibly slows instead of teleporting later). `x` is never extrapolated: it eases toward the newest snapshot's `x` at 3 per second. After the sample, smooth the correction: the displayed `s` moves toward the sampled `s` by at most `max(2, 0.25 * abs(error))` m per tick, snapping if the error exceeds 60 m.
- Publishing: `postTick` writes `k` every 4th tick (15 Hz) with the car state after the tick; the host adds `ai`. In the room adapter the 50 ms floor may merge two writes at high debug time scales; that is fine because presence is absolute state.
- Collisions: the engine resolves collisions only for `owned` cars (2.5). Guest vs AI: the guest's car is slowed and placed behind the AI locally; on the host the AI sees the guest's Remote car and applies its own (small) response. Human vs human: each client resolves its own car against the partner's Remote car with the same rule; with latency both, one or neither may register a marginal touch, which is acceptable for an arcade co-op game (partners are meant to draft, not to wreck each other). To avoid "sticky" partner contact, bumps between the two humans do not cost meter and use `v = vOther * 0.97`.
- Drafting, clean passes and Glow Link are computed locally by each client for its own car against whatever it sees.
- Orbs are per player: each client tracks its own `orbTaken`. Only the count travels (`k[7]`).

### 3.8 Finish and results agreement

- A client that finishes publishes `fin: [raceId, finishMs]` and keeps publishing `k`.
- The host accepts the guest's finish if the guest's last accepted `s` is within 80 m of the finish distance and `finishMs >= raceDistance / MAX_PLAUSIBLE_SPEED * 1000` and `finishMs <= hostTimeMs + 3000`; out-of-range values are clamped into that window. It then calls `forceFinish` for the guest's slot. The guest does the same with the host's `fin`.
- Final Dash: when the first human finish is known, each side shows the 20 s countdown from that finish time; the host's race ends by the rule in 2.5 step 8.
- The host publishes `res.o` = `finalRows(race)` reduced to `[slot, timeMs]`, plus both orb counts and best laps.
- The guest builds its rows from `res.o` (names and cars from its own identical roster). Sanity: if its own row's time differs from its own `finishMs` by more than 100 ms it substitutes its own time and re-sorts finished rows by time. Both sides then call the same pure `computeOutcome`, so stars, badge, Tandem and duel points agree by construction.
- If the guest's race is over and no valid `res` for this `raceId` arrives within 10 000 ms, the guest computes rows from its local `finalRows` and proceeds (mode stays `coop`).
- Each side commits the outcome to its own profile.

### 3.9 Link quality, disconnects, reconnects

Link state for the partner, evaluated every tick in `preTick` from `transport.now()`:
- `ok`: a new `k` (new `tMs`) was accepted within the last 1500 ms.
- `weak`: none for 1500-5000 ms (HUD chip turns amber, the partner car is drawn at 50% alpha while frozen by the extrapolation rule).
- `lost`: none for 5000 ms, or the partner's peer left the room, or the partner published `solo === raceId`, or the game room's `onEnded` fired. `lost` is final for the race (a split).

On split:
- Both sides (each on its own evidence) publish `solo: raceId`, stop applying the other's race data for this `raceId`, call `dropCar(partnerSlot)` and show a toast "Partner disconnected - finishing solo".
- Guest only (host lost): `adoptCars(aiSlots)`: the 6 AI become owned rail cars continuing from their last sampled state; `aiDecide` runs locally from then on (the rng stream differs from the host's from here, which no longer matters).
- Outcome mode is `coop-split`: own place is the team place, no Tandem bonus, no duel points, `coop` flag still set.
- After the race both land on Results, then the room lobby. If both are present there, normal election (3.4) applies and they can start the next race. If the transport itself ended, the room view shows "Connection lost" with a Rejoin button (uses `lastRoomCode`).

Outside races: `connected() === false` for more than 2 s shows a "Reconnecting" chip; presence is re-asserted by the platform on reconnect, so nothing is resent manually (the local and memory adapters emulate this). A reload gives a new peer label: the reloaded player rejoins by code as a new guest (the host frees `g.gp` when the old peer leaves or goes stale for 5000 ms).

Tab hidden during a co-op race: the sim stops (no rAF), packets stop, so the partner sees `weak` then `lost` after 5 s. On return within 5 s the race simply continues (race time is tick-based, the sample clamp in 3.7 keeps the remote view sane).

### 3.10 Required protocol tests (memory adapter)

Listed in WS5 (5.6). They include: pairing by code, lobby ad listing, full race lifecycle with two sessions and scripted cars, countdown alignment error <= lag + 40 ms under `lag: 120, jitter: 40`, 5% drop, guest finish validation and clamping, host-loss takeover, guest-loss, host promotion in lobby, double-host resolution, version mismatch, garbage presence fuzz (random JSON never throws and never produces NaN), send rate <= 20/s, presence size bound.

### 3.11 LAN hub and the `lan` adapter (primary online path)

One laptop on the home Wi-Fi runs `npm run lan`. It serves the built game over http and relays presence over a WebSocket on the same port. Phones open the printed URL (or scan the QR code), type a nickname and play. The hub is authoritative about nothing: it stores presence objects, relays them, validates sizes and rate-limits.

Server (`racer/server/`, Node 22, TypeScript run with `tsx`, dependencies `ws` 8.23.1 and `qrcode-terminal` 0.12.0, dev dependency `@types/ws` 8.18.2):

- `hub.ts` (entry): parses `--port <n>` (default 5180, env `PORT`; `0` = random, used by tests), `--host <addr>` (default `0.0.0.0`), `--no-static` (relay only, for the Vite dev server), `--no-qr`, `--dist <dir>` (default `../dist`). Creates one `node:http` server; static handler for everything except `/ws`; `WebSocketServer({ noServer: true, maxPayload: 8192 })` attached on `upgrade` for path `/ws` only. Exports `startHub(opts): Promise<{ port: number; urls: string[]; close(): Promise<void> }>` so tests and Playwright can start it in-process; the CLI part runs only when the file is the entry point.
- `static.ts`: serves files from `dist` with correct content types (`html, js, css, svg, json, webmanifest, woff, woff2, png, ico`), `index.html` for `/`, path traversal rejected (resolve and check the prefix), `Cache-Control: no-cache` for html and `max-age=31536000, immutable` for `/assets/*`, 404 otherwise. If `dist/index.html` is missing, respond 503 with a plain text hint "Run npm run build first".
- `lanInfo.ts`: `lanUrls(port)` = every non-internal IPv4 address from `os.networkInterfaces()` as `http://<ip>:<port>/`, private ranges (192.168/16, 10/8, 172.16/12) first. On start print a banner: the game name, each URL, the QR code of the first URL (`qrcode-terminal`, `small: true`), and three lines of help: "Both phones must be on this Wi-Fi", "If the page does not load: allow Node through the firewall, and check that the router does not isolate Wi-Fi clients (AP / client isolation)", "Keep this window open while you play".
- `relay.ts`: the room logic as a class with no socket code (`class Relay { connect(send): Conn; ... }`) so it is unit-testable; `hub.ts` only adapts sockets to it.

Wire protocol (`src/net/lanWire.ts` holds the TypeScript types and the limits; JSON text frames):

```ts
export const LAN_WIRE_VERSION = 1;
export const LAN_LIMITS = { presenceBytes: 4096, frameBytes: 8192, roomsPerPeer: 4, peersPerRoom: 16, peersTotal: 64,
  msgsPerSec: 40, burst: 80, graceMs: 6000, pingMs: 5000, deadMs: 15000 } as const;
// client -> hub
export type C2S =
  | { t: 'hello'; v: 1; peer?: string; key?: string }            // peer+key to resume an identity after a reconnect
  | { t: 'join'; room: string }                                  // '' is not allowed: the lobby is joined implicitly
  | { t: 'leave'; room: string }
  | { t: 'p'; room: string; patch: Record<string, unknown> }     // room '' = lobby; top-level null deletes a key
  | { t: 'pong' };
// hub -> client
export type S2C =
  | { t: 'welcome'; app: 'agr-hub'; v: 1; peer: string; key: string; resumed: boolean }
  | { t: 'room'; room: string; peers: { peer: string; presence: Record<string, unknown> }[] }   // full snapshot after join (and for the lobby after welcome)
  | { t: 'joined'; room: string; peer: string; presence: Record<string, unknown> }
  | { t: 'updated'; room: string; peer: string; presence: Record<string, unknown> }             // full merged object
  | { t: 'left'; room: string; peer: string }
  | { t: 'error'; room?: string; code: 'invalid_argument' | 'limit_reached' | 'rate_limited' | 'bad_version' }
  | { t: 'ping' };
```

Relay rules:
- Peer label: 16 lower-case alphanumerics generated by the hub with `crypto.randomBytes`; `key` is a second random string known only to that client. A `hello` carrying a known `peer` + matching `key` resumes that peer (`resumed: true`), otherwise a new peer is created. A wrong `v` -> `error bad_version` and close.
- Room names must match `^[a-z0-9][a-z0-9_.-]{0,47}$`; the lobby is the empty string and every peer is in it from `welcome` on.
- Presence: the hub merges the patch into the stored object (top-level `null` deletes), rejects with `invalid_argument` if the merged JSON text exceeds 4096 bytes or a key is not a plain identifier (`^[A-Za-z_][A-Za-z0-9_-]{0,63}$`, never `__proto__`, `constructor`, `prototype`), then sends `updated` with the full merged object to every other peer in that room (not echoed to the sender). Outgoing `updated` frames are coalesced per (peer, room) to at most 30 per second: if one is already scheduled, only the stored object changes.
- Rate limit per socket: token bucket 40 messages per second, burst 80. Excess `p` frames are still merged into the stored object but not relayed until the next coalesce slot (state is never lost); other excess frames get `rate_limited` once per second.
- Limits: 4 named rooms per peer, 16 peers per room, 64 peers in total (`limit_reached`).
- Liveness: the hub sends `ping` every 5 s; a socket with no `pong` (or any frame) for 15 s is terminated.
- Disconnect grace: when a socket closes, the peer and its presence are kept for 6 s (others see nothing). If the peer resumes in time, the hub sends it fresh `room` snapshots for the lobby and every room it is in. If not, the peer is removed and `left` is sent to its rooms. A clean `leave` or a close with code 1000 from `pagehide` removes it at once.
- The hub never parses what is inside presence objects, never logs them, and has no HTTP API besides static files and a `GET /healthz` returning `ok`.

`lanAdapter.ts` (browser side):
- Implements `NetTransport` with `kind: 'lan'`. `self` is the peer whose label equals the one in `welcome`. `updatedAt` is `performance.now()` at reception. `peers()` returns the same frozen array until something changes; `onPeers` is batched to at most once per animation frame (fallback `setTimeout 16`) so it behaves like the artifact room.
- `setPresence` merges locally at once (own entry in `peers()` updates immediately), and sends the accumulated patch at most every 50 ms per room.
- Reconnect (Wi-Fi blips): on socket close or after 8 s without any frame, `connected()` becomes false at once for the session's link logic but the UI chip follows the debounced 2 s rule; reconnect attempts with backoff 250, 500, 1000, 2000, then every 3000 ms (plus up to 20% jitter), each sending `hello` with the stored `peer` + `key`. On `welcome` with `resumed: true`: re-send `join` for every room it holds and then the full local presence object for each room (re-assert), keep the peer label. With `resumed: false` (grace expired or the hub restarted): adopt the new label, re-join and re-assert the same way; other peers see a new peer, which the session treats exactly like a reload (3.9). After 60 s of failed attempts every room fires `onEnded('upstream_error')` and the transport keeps trying in the background at 5 s intervals so the Multiplayer screen can recover.
- `pagehide`: close with code 1000.
- Simulated `lag`/`jitter`/`drop` options apply on receive (drop only to `updated`), and `cut(ms)` for the debug API.
- Unit tests use a fake `WebSocket` class injected through an optional constructor parameter.

Development with Vite: `vite.config.ts` has `server: { host: true, proxy: { '/ws': { target: 'ws://localhost:5180', ws: true } } }`. Run `npm run hub` (relay only: `tsx server/hub.ts --no-static`) in one terminal and `npm run dev` in another; the page auto-detects the hub through the proxy. `npm run lan` = `npm run build && tsx server/hub.ts`.

Because the hub page is plain http on a LAN address it is not a secure context: no service worker, no install prompt, `crypto.randomUUID` is undefined (use `crypto.getRandomValues`), the Wake Lock API is unavailable (already optional). Fullscreen, `screen.orientation.lock`, WebAudio, WebSocket, localStorage and vibration do work over http.

---

## 4. Mobile and fullscreen

### 4.1 Layout model

- `index.html` body contains only `#root`. The app renders `<Stage>` (platform) which is a fixed, full-viewport container; everything else lives inside it.
- Stage CSS: `position: fixed; inset: 0; width: 100vw; height: 100vh; height: 100dvh; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; overscroll-behavior: none; background: #0b0a14;`. `html, body { margin: 0; height: 100%; overflow: hidden; overscroll-behavior: none; position: fixed; inset: 0; }`.
- The stage also sets CSS variables `--stage-w` and `--stage-h` in px from `window.visualViewport` (fallback `innerWidth/innerHeight`), updated on `resize`, `orientationchange` and `visualViewport.resize`. All layout inside uses these variables or `vmin` units, never `100vh`.
- Safe areas: HUD and controls pad with `max(12px, env(safe-area-inset-left))` etc. In rotated mode (4.4) the insets are remapped by the Stage (top inset becomes the left one and so on) and exposed as `--safe-l/-r/-t/-b`; components use only those variables.
- Menus work in portrait and landscape (single column in portrait, two columns in landscape). Menu screens scroll inside their own panel (`overflow-y: auto; touch-action: pan-y`) while the page itself never scrolls. The race screen requires landscape.
- Minimum touch target 44 px; body text never below 14 px; nothing causes horizontal overflow at 320 px width.

### 4.2 Viewport guards (`platform/viewport.ts`, called once at startup)

The artifact build strips the `<meta name="viewport">` tag (the host supplies its own skeleton), so at runtime: find or create `meta[name=viewport]` in `document.head` and set `content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"`. `index.html` carries the same tag for local runs. Then:

- `document.addEventListener('gesturestart' | 'gesturechange' | 'gestureend', preventDefault)` (iOS pinch).
- `touchmove` with more than one touch, or any `touchmove` whose target is inside `.play-area`: `preventDefault` (listener registered `{ passive: false }`).
- `dblclick` -> `preventDefault`; `contextmenu` inside the stage -> `preventDefault`.
- `touchend` double-tap guard on `.play-area` (two taps within 300 ms -> `preventDefault`).
- Keyboard: `preventDefault` for arrows and space while the race screen is active (no page scroll).

### 4.3 Fullscreen (`platform/fullscreen.ts`)

Two hosting situations. Served by the LAN hub the game is a top-level page: on Android Chrome `requestFullscreen()` followed by `screen.orientation.lock('landscape')` from a tap is expected to work and gives real fullscreen locked to landscape; this is the main target. On iPhone the Fullscreen API does not exist for pages, so the route to a chrome-free view is Add to Home Screen (4.5). Inside the claude.ai artifact frame fullscreen may be refused. The code path is the same everywhere: feature-detect, try, fall back silently.

- `fullscreenSupported()` = `document.fullscreenEnabled || document.webkitFullscreenEnabled` (false on iPhone Safari and possibly inside the artifact frame).
- `enterFullscreen(el = document.documentElement)`, only ever called synchronously from a click/tap handler: try `el.requestFullscreen({ navigationUI: 'hide' })` (or `webkitRequestFullscreen`); on success try `screen.orientation.lock('landscape')` (ignore rejection) and resolve `'fullscreen'`; on any failure resolve `'fallback'` silently. No error UI.
- Where it is called: (a) the fullscreen button (title screen top-right, pause menu, HUD) - hidden when `fullscreenSupported()` is false; (b) automatically from the tap that starts a race (campaign Start, room Start/Ready) when `settings.autoFullscreen` is on and the device is touch.
- On leaving the race screen: `screen.orientation.unlock?.()`; fullscreen is kept until the user leaves it.
- Fallback (no Fullscreen API): the stage already fills the viewport; nothing else to do. The settings screen shows one line of help when unsupported: "Fullscreen is not available in this browser. For the biggest view, rotate your phone; on iPhone use Share, then Add to Home Screen, and start the game from the new icon."
- Wake lock: `navigator.wakeLock?.request('screen')` on race start, released on race end, re-requested on `visibilitychange` visible. All in try/catch.

### 4.4 Orientation: rotate overlay and "play sideways"

`Stage` computes `portrait = stageH > stageW`.

- `requireLandscape` (race screen) and `portrait` and not `forceRotate`: show the rotate overlay (animated phone icon, text "Rotate your phone", and a secondary button "My screen is locked - play sideways"). In solo the race is paused while the overlay is up; in co-op the car receives neutral input.
- "Play sideways" sets `settings.forceRotate = true`: the stage content is rendered in a wrapper with `width: var(--stage-h); height: var(--stage-w); transform-origin: top left; transform: translateX(var(--stage-w)) rotate(90deg);` so the game is landscape relative to a phone held sideways even though the OS stays in portrait. `useStageSize()` then reports the swapped size and `rotated: true`. DOM buttons keep working under the transform. Code that reads raw pointer coordinates (the `slide` scheme) must convert with the exported `toStage(clientX, clientY)` helper. When the viewport becomes landscape by itself, rotation is not applied (the flag only acts in portrait).
- Menus ignore `forceRotate` unless the user is on the race screen.

### 4.5 Home-screen metadata (hub hosting)

- `public/manifest.webmanifest`: `{ "name": "Afterglow Rally", "short_name": "Afterglow", "start_url": "./", "scope": "./", "display": "fullscreen", "orientation": "landscape", "background_color": "#0b0a14", "theme_color": "#0b0a14", "icons": [{ "src": "./icon.svg", "sizes": "any", "type": "image/svg+xml", "purpose": "any maskable" }] }`. `public/icon.svg` is an original mark drawn by WS0 (a low sun cut by road stripes in the dusk gradient); `favicon.svg` may be the same file.
- `index.html` head: `<link rel="manifest" href="./manifest.webmanifest">`, `<meta name="mobile-web-app-capable" content="yes">`, `<meta name="apple-mobile-web-app-capable" content="yes">`, `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`, `<meta name="apple-mobile-web-app-title" content="Afterglow">`, `<link rel="apple-touch-icon" href="./icon.svg">`.
- Plain http on the LAN means no service worker and no browser install prompt; do not add either. The manifest still makes a manually added Android shortcut open fullscreen landscape, and the Apple metas make an iOS home-screen icon open without Safari chrome. The rotate overlay and play-sideways mode remain necessary on iOS (a standalone web app follows the device orientation).
- `prepare-artifact.mjs` drops nothing else from the head, so these tags also reach the artifact build where they are harmless; add `manifest.webmanifest` and `icon.svg` to the files list in that script (the only change against the ashen-veil original besides the header).

### 4.6 Performance on phones

- Quality `auto`: start `medium` on touch devices and `high` otherwise. `game/quality.ts` measures the mean frame time over 120-frame windows; above 20 ms it steps down one level (never below `low`), at most once every 5 s; it never steps up during a race. The chosen level is remembered for the session only.
- The canvas backing store is resized only on stage resize or quality change, never per frame.
- React never re-renders per frame (HUD writes to refs).
- The hot path (`controller.tick`, `stepRace`, `session.preTick/postTick`, `renderer.draw`, `input.read`, `audio.updateEngine`) allocates nothing. Presence packets are the one exception (15 small arrays per second); reuse a single array object per key is not possible because the platform freezes values, so this allocation is accepted.

---

## 5. Workstreams

### 5.0 Rules for every workstream

- Order: WS0 first and alone. Then WS1-WS9 and WS12 (LAN hub) in parallel. Then WS10. Then WS11.
- Touch only the files your workstream owns (2.1). Never edit `src/shared/**` after WS0. If you need a shared type or another module's API changed, do not change it: write `docs/requests/<ws>-<topic>.md` describing the change, work around it locally (a local type extension or adapter inside your own folder), and WS10 will reconcile.
- Keep the public signatures in 2.3 exactly. Adding extra exports inside your folder is fine.
- Commands, from `racer/`: `npm install` (WS0 only; later workstreams run `npm ci` only if `node_modules` is missing), `npm run typecheck`, `npm test`, `npm run build`. Never run `playwright install`. A workstream is done when typecheck and its own unit tests pass and the whole suite is still green.
- When several agents share one working tree, run only your own tests while iterating (`npx vitest run src/<folder>`) and commit only your own paths (`git add racer/src/<folder>`). Do not reformat files you do not own.
- TypeScript strict, no `any` in public signatures, no default exports, no new dependencies beyond those in 5.1.
- Every interactive element gets a `data-testid` from the list in 5.10 so e2e can be written against this plan.
- Comments: short, only where the reason is not obvious. No emoji in code or UI text. UI language: English.

### 5.1 WS0 - Foundation (Sonnet)

Goal: a repo that installs, type-checks, tests, builds and boots to a stub title screen, with every shared type, constant and module stub in place.

Owns: everything at `racer/` top level, `src/shared/**`, `src/main.tsx`, `src/App.tsx`, `src/vite-env.d.ts`, all `src/*/index.ts` stubs (handed over to their workstreams afterwards), `e2e/helpers.ts` skeleton plus one smoke spec, `public/favicon.svg`.

Tasks:
1. `package.json` (name `afterglow-rally`, version `0.1.0`, same scripts as `ashen-veil/package.json` minus `sim`, plus `"sim": "vitest run src/sim"`). Extra scripts: `"hub": "tsx server/hub.ts --no-static"`, `"lan": "npm run build && tsx server/hub.ts"`. Dependencies: `react` 18.3.1, `react-dom` 18.3.1, `zustand` 4.5.5, `@fontsource/chakra-petch` 5.3.0, `ws` 8.23.1, `qrcode-terminal` 0.12.0 (the last two are used only by `server/`; they are regular dependencies so a plain `npm i` on the laptop is enough). Dev dependencies: `@types/ws` 8.18.2, `tsx` ^4.19.2, and the same pins as ashen-veil (`@playwright/test` 1.63.0, `@types/node` 22.10.2, `@types/react` 18.3.12, `@types/react-dom` 18.3.1, `@vitejs/plugin-react` 4.3.4, `typescript` 5.6.3, `vite` 5.4.11, `vitest` 2.1.8).
2. Copy and adapt `vite.config.ts` (dev port 5183, preview 4183, `base: './'`, `server.host: true`, the `/ws` proxy from 3.11, and `test.include: ['src/**/*.test.ts', 'server/**/*.test.ts']`), add `server` to the `include` of `tsconfig.node.json`, `tsconfig*.json` (identical options), `playwright.config.ts` (`E2E_PORT` default 4189; projects `desktop` 1440x900 and `mobile` = Pixel 7 in landscape (`viewport: { width: 915, height: 412 }`, `isMobile: true`, `hasTouch: true`) with `grep: /@mobile/`, plus `mobile-portrait` = Pixel 7 default with `grep: /@portrait/`; `launchOptions.args: ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required']`; `workers: 2`; `webServer.command` is `npx vite build && npx tsx server/hub.ts --port ${PORT} --host 127.0.0.1 --no-qr`, so every e2e spec is served by the real hub. WS0 writes a minimal `server/hub.ts` that only serves `dist` statically with these flags and answers `/healthz`; WS12 replaces it).
3. `scripts/prepare-artifact.mjs`: copy from ashen-veil; changes: the comment header, and the files list also contains `manifest.webmanifest` and `icon.svg`.
4. `index.html`: the manifest link and home-screen metas from 4.5, `public/manifest.webmanifest`, `public/icon.svg`, viewport meta from 4.2, `theme-color` `#0b0a14`, title "Afterglow Rally", `#root`, noscript line.
5. `src/shared/**` exactly as in 2.2, with unit tests: rng determinism and `fork` independence, `buildTrack` (length, closure `y[segCount] === 0`, easing symmetry, throws on bad input), `segIndex` for negative and wrapped `s`, `heightAt` continuity, `maxCurveAhead`.
6. All module stubs from 2.3. `state` stub: a working in-memory zustand store with default profile and settings (no persistence yet). `ui` stub: `AppShell` showing the game name and a "Start test race" button; `Hud` stub rendering place and speed text. `net` stub: `createTransport` resolves `null`, `createSession` returns the `unavailable` session.
7. `main.tsx`: parse URL flags (2.9) into an exported `flags` object in `src/shared/flags.ts` (pure parser `parseFlags(search: string)` plus a unit test), call `installViewportGuards()`, branch to the render harness when `harness=render`, else render `<App/>`. `App.tsx`: creates transport and session once, renders `<Stage><AppShell .../></Stage>`.
8. An import-boundary test (`src/shared/boundaries.test.ts`) that reads source files with `node:fs` and asserts the dependency rules of 2.1 using a simple import regex.
9. `.gitignore` is already covered by the repo root (node_modules, dist, test-results); verify.

Acceptance: `npm run typecheck`, `npm test`, `npm run build`, `npm run build:artifact` all succeed; `npx playwright test` runs one smoke spec (page loads, `[data-testid=title-screen]` visible, no console errors) on desktop and mobile.

### 5.2 WS1 - Race engine (Sonnet)

Goal: the deterministic race simulation of sections 1.2-1.4, 2.5.

Owns: `src/engine/**`.

Consumes: `shared`, `content` (`getTrack`, `getCar`), `ai` (`aiDecide`, `botInput`). Works against the WS0 stubs of `content` and `ai`.

Provides: the `engine/index.ts` API in 2.3.

Details: `createRace` builds the track, orbs, cars on the grid (meter 25), `phase = 'countdown'`, `timeMs = -COUNTDOWN_MS`, `goTick = 240`. Rail-car integration for AI: `v` approaches `targetV` with the accelerations from 1.8, `x` approaches `targetX` at 0.8 per second, `s += v * DT`. `setRemoteCar` writes `s, x, v, flags, meter` and derives `lap`. `adoptCars` flips `kind` to `Ai`, `owned = true`, assigns `lane` from the nearest lane. `dropCar` sets `Lost`, zeroes `v`, removes the car from collision and draft checks. `finalRows` ranks: finished by `finishMs`, then running cars by `s` descending, then `Lost` cars; unfinished rows get `timeMs = -1`.

Tests (Vitest): acceleration reaches 95% of top speed within the time implied by the formula; boost spends a cell, lasts 120 ticks, cannot fire below 25; off-road slowdown; centrifugal drift direction and magnitude for a known curve; wall clamp; orb pick-up swept test at high speed (no tunnelling at 100 m/s), lap respawn, no pick-up off road; prism; drafting gain normal vs partner; clean pass award and suppression after a bump; Glow Link edge detection and cooldown; rear-end and side collision outcomes for owned vs Remote cars; lap counting and `bestLapMs`; finish detection and `finishMs` interpolated inside the tick (linear between `ps` and `s`); standings with mixed finished/running/lost cars; Final Dash expiry; determinism over 10 000 ticks; allocation guard (run 5 000 ticks and assert `race.cars`, every `CarState`, `race.order`, `race.orbTaken` are the same object references and lengths, and that the event ring never exceeds 32).

Acceptance: all tests pass; a scripted race with `botInput` on the stub oval finishes all 8 cars.

### 5.3 WS2 - AI drivers and autopilot (Sonnet)

Goal: section 1.8 plus the bot that drives a human car (used by debug autopilot, finished cars, balance sim, e2e).

Owns: `src/ai/**`.

Consumes: `shared` (including `testkit` to build race states by hand), `content` (car table).

Provides: `buildRoster`, `buildEntries`, `aiDecide`, `botInput`.

`botInput(race, slot, skill, out)`: look ahead `0.9 s * v`; target `x` = inside lane of the upcoming curve scaled by skill, shifted to the nearest free lane when a car is within 25 m ahead in the same lane; aim at an orb line or draft target when it costs less than 0.3 of lateral offset; steer proportional to the error plus a feed-forward term cancelling centrifugal drift; brake when the predicted drift exceeds the available steer rate (`skill` scales how early); boost when a cell is available, the next 150 m have `abs(curve) < 2` and `v > 0.7 * topSpeed`. Deterministic (uses `race.rng` only if it needs randomness; prefer none).

Tests: lane change around a slower car; never leaves `abs(x) <= 0.9`; corner slowdown matches `cornerK`; rubber band bounds; defend frequency cap; surge only on straights and only at `aiLevel >= 0.5`; `buildEntries` grid order and host/guest alternation by `raceId` parity, identical output for host and guest views except `localSlot`/`isPartner`/`owned`/`kind`; roster determinism by seed and car tier limit; `botInput` keeps a car on the road for a full lap of a test track with curves up to 6 using a tiny local kinematic stepper that replicates 1.3 (do not depend on WS1 being finished).

Acceptance: tests pass; no `Math.random`.

### 5.4 WS3 - Content and campaign rules (Sonnet)

Goal: all data in 1.5-1.7 and the campaign rule functions.

Owns: `src/content/**`.

Tasks: `regions.ts`, `cars.ts`, `paints.ts` straight from the tables; `tracks.ts` with 18 authored tracks following the authoring rules in 1.6; `campaign.ts` implementing every function in 2.3, including `computeOutcome` (place of the local row, team place, stars, Tandem, badge, duel as specified in 1.5 and 1.9; `mode: 'coop-split'` -> no Tandem, no duel) and `newUnlocks`.

Tests: table-driven checks of every track against the authoring rules (segment count within 2%, `sum(dy) === 0`, max curve, flat straight start and end, at least 3 long straights, unique section lists, hill amplitude within the table's max); unlock thresholds (regions, cars, paints) at boundary values; track unlock chain and "has a result means open"; `unlockedTrackMask` bit order; `computeOutcome` cases: solo P1/P3/P5/P6, co-op P2+P4 (3 stars with Tandem), co-op P1+P8, split, badge at 74.9% and 75%, duel ties; `newUnlocks` across a threshold.

Acceptance: tests pass; `TRACKS.length === 18`; every `recommendedCar` exists.

### 5.5 WS4 - Renderer and procedural art (Sonnet)

Goal: section 2.6. This is the look of the game; spend effort on silhouettes, palettes and depth cues.

Owns: `src/render/**`.

Consumes: `shared`, `content` (names only). Develops with `?harness=render`.

Tasks: projection and road drawing; six themes (`themes.ts`) with the palettes of 1.6, three parallax layers each, scenery sets (at least 5 distinct props per region plus one landmark), weather (mist/dust fog tint and density, rain streaks, snow flakes, aurora bands in the sky layer); car sprites for 6 shapes x 3 frames with paint tint, shadow, brake lights (`Braking` flag), boost trail (`Boosting`), draft streaks (`Drafting`), ghosting at 50% alpha (`Lost` or weak link via a per-car alpha field kept inside render, set through an extra exported `setCarAlpha(slot, a)` on the renderer); orbs (pulsing disc with halo) and prism; start gantry; `previews.ts` (`drawCarPreview`, `drawRegionThumb`, `drawTrackMinimap`).

Tests (node, fake 2D context that records calls; write a small `FakeContext` in `render/testing.ts`): projection maths (a point on the centre line at distance d lands at the expected screen y; scale halves when distance doubles); segment culling respects draw distance per quality; `draw` call count below 2 500 on `high` for a busy scene; no growth in any pool after 2 000 `draw` calls; sprite atlas built once per `setScene`; hill crest clipping keeps a car behind a crest hidden; `drawTrackMinimap` path closes within tolerance for a test oval.

Acceptance: tests pass; the harness shows each of the 18 tracks (stub content has one track; verify with at least the stub and a locally defined test track per theme) without errors; a manual screenshot per region is saved under `test-results/render/` by a tiny Playwright script the workstream may keep in `src/render/` docs comments (not in `e2e/`).

### 5.6 WS5 - Netcode (Sonnet)

Goal: section 3 in full.

Owns: `src/net/**`.

Consumes: `shared` only. Uses `shared/testkit` and hand-driven `RaceState` objects in tests (it never imports the engine; where a test needs cars to move it advances `s` itself and calls the session hooks).

Since `preTick` must write Remote cars and finishes without importing the engine, the session takes the needed engine functions by injection: `createSession(transport, me, deps?)` where `deps = { setRemoteCar, forceFinish, dropCar, adoptCars, finalRows, buildEntries }` with the signatures from 2.3. WS0's stub passes nothing; WS10 passes the real functions. Tests pass simple fakes.

Tests: everything in 3.10, plus adapter tests: memory hub ordering, lag/jitter/drop, coalescing; local adapter against a fake `BroadcastChannel` class (hello/presence/heartbeat/bye, expiry after 3 s, 4 KiB guard); room adapter against a fake `window.claude` object (absence -> `null`, `use` rejecting -> `null`, `sameTab` mapping, agent peers ignored, debounced connection edge, terminal error -> `onEnded`, write floor of 50 ms).

Not in WS5: `lanAdapter.ts`, `lanWire.ts` (WS12). WS5 implements `createTransport` with the selection order of 3.2 and imports `createLanTransport(opts): Promise<NetTransport | null>` from `./lanAdapter` (WS0 stubs it to resolve `null`).

Acceptance: tests pass; `grep -R "emit(" src/net` finds nothing; no direct `Date.now`/`performance.now` in `session.ts`, `clock.ts`, `interp.ts` (time only via `transport.now()` or the `nowMs` argument).

### 5.7 WS6 - Input and platform (Sonnet)

Goal: sections 1.10 and 4.

Owns: `src/input/**`, `src/platform/**`.

Tasks: `inputManager` merging keyboard, touch and gamepad into one `InputFrame` with the easing rules; `TouchControls` (pointer events with `setPointerCapture`, position-based hit testing so a sliding thumb works, multi-touch, visual pressed states, the boost button shows the meter as a ring and pulses when a cell is ready); `Stage`, rotate overlay, play-sideways mode, `toStage`; viewport guards; fullscreen; wake lock; haptics.

Test ids it must render: `touch-controls`, `touch-left`, `touch-right`, `touch-boost`, `touch-brake`, `touch-gas`, `rotate-overlay`, `rotate-sideways-btn`, `stage`.

Tests (node): steering easing curves for key down/up sequences; opposite keys cancel; boost is level-triggered; gamepad dead zone; touch hit testing as pure functions over rectangles (including rotated stage coordinate conversion round trip); `slide` scheme maths; viewport meta creation when missing and update when present (fake document object); `enterFullscreen` resolves `'fallback'` when the API is missing or rejects and never throws; orientation decision table (portrait/landscape x requireLandscape x forceRotate).

Acceptance: tests pass; on the WS0 stub app the controls render on a touch-emulated viewport and write into `input.touch`.

### 5.8 WS7 - Audio (Sonnet)

Goal: section 2.7.

Owns: `src/audio/**`.

Tests (node, with a minimal fake `AudioContext` recording node creation and parameter automation): nothing is created before `unlock()`; `unlock()` is idempotent; `updateEngine` creates no nodes; volume and mute map to bus gains; music scheduler schedules each step exactly once across timer jitter (drive it with a fake clock) and stops cleanly; every `SfxName` has a recipe; all methods are safe without `AudioContext`.

Acceptance: tests pass; a manual listen page is not required, but the workstream must run the built app once in Playwright with the autoplay flag and assert no console errors while triggering every SFX through a temporary script (not committed to `e2e/`).

### 5.9 WS8 - State and persistence (Haiku)

Goal: section 2.8 and the `GameStore` of 2.3. Mechanical: follow `ashen-veil/src/state/persistence.ts` closely.

Owns: `src/state/**`.

Tasks: `persistence.ts` (storage, envelope, migrations, slot suffix from a `slot` argument, not from `window`), `profile.ts` (`defaultProfile`, `sanitizeProfile`, `mergeOutcome(profile, outcome): Profile` taking max stars, OR-ing badge and coop, min place and times, updating stats), `settings.ts` (`defaultSettings(env)`, `sanitizeSettings`), `store.ts` (zustand store wired to persistence with a 300 ms debounced save; `commitOutcome` uses `mergeOutcome`).

Tests: round trip; corrupted JSON; wrong types in every field; unknown track ids dropped; migration 0 -> 1; future version discarded; storage that throws on `setItem` and on `getItem`; slot suffix isolation; `mergeOutcome` never lowers stars or raises best place; nickname sanitising (control characters, length, empty -> default); settings clamps.

Acceptance: tests pass; the store works with `MemoryStorage` when `localStorage` is unavailable.

### 5.10 WS9 - UI, HUD and visual identity (Sonnet)

Goal: every screen, the HUD and the CSS. It must look finished and coherent.

Owns: `src/ui/**`, `src/styles/**`.

Consumes: `state` (`useGame`), `content`, `platform`, `input` (`TouchControls`), `render/previews`, `net` types (`CoopSession`, `SessionView` via `useSyncExternalStore(session.subscribe, session.view)`), `audio` (`playSfx('click')` and friends, `playMusic('menu')`).

Visual identity ("afterglow"): deep indigo background `#0b0a14`, panels `#17152b` with a 1 px `#2c2850` border and 14 px radius, primary accent amber `#ffb000`, secondary magenta `#ff3fa4`, co-op/partner colour teal `#19c3b1`, text `#f4f1ff`, muted `#9a95c0`. A dusk gradient band (`#ff6b3d` -> `#ff3fa4` -> `#3a1e5c`) is the recurring motif (title backdrop, selected cards, star fill). Display type: Chakra Petch 700 italic, upper-case, slight letter spacing; body: Chakra Petch 500. Buttons are parallelograms (skewed -8 degrees with un-skewed labels). All tokens live in `styles/tokens.css`. Respect `prefers-reduced-motion` and `settings.reducedMotion` (no parallax or shake in menus).

Screens and required test ids:

| Screen | Content | Test ids |
|---|---|---|
| Title | Logo wordmark (CSS text, dusk gradient), animated dusk backdrop (CSS), buttons Campaign, Play Together, Garage, Settings, fullscreen button, nickname chip | `title-screen`, `btn-campaign`, `btn-multiplayer`, `btn-garage`, `btn-settings`, `btn-fullscreen`, `nickname-chip` |
| Campaign | Region cards in a horizontal scroller (thumbnail via `drawRegionThumb`, stars earned of 9, lock with required stars), then the 3 tracks of the selected region (minimap, name, blurb, laps, stars, badge, best time, co-op mark, recommended car), Start button, total stars header | `campaign-screen`, `region-<id>`, `track-<id>`, `btn-start-race`, `total-stars` |
| Garage | Car carousel with `drawCarPreview`, stat bars, lock state with required stars, paint swatches with lock state, Select | `garage-screen`, `car-<id>`, `paint-<n>`, `btn-select-car` |
| Settings | Volumes (3 sliders, mute), control scheme, auto-accelerate, quality (auto/low/medium/high), reduced motion, play sideways, auto fullscreen, haptics, FPS counter, nickname edit, reset profile (confirm) | `settings-screen`, `set-master`, `set-music`, `set-sfx`, `set-mute`, `set-scheme`, `set-autoaccel`, `set-quality`, `set-reduced`, `set-rotate`, `set-autofs`, `set-nickname`, `btn-reset` |
| Multiplayer | Connection status line; if `status === 'unavailable'`: an explanation card ("Playing together needs the home hub: on a computer on your Wi-Fi run npm run lan and open the address it prints on both phones. Solo is fully playable right here.") and nothing else. Otherwise: Create Game, code entry (4 boxes) with Join, Rejoin chip, list of open games (nick, paint dot, track name, Join) | `mp-screen`, `mp-status`, `mp-unavailable`, `btn-create`, `code-input`, `btn-join`, `btn-rejoin`, `open-game-<code>` |
| Room | Big room code with a copy button, two player cards (you / partner: nickname, car preview, paint, ready lamp, link state), duel tally, track picker (host: same campaign component in pick mode using the union mask; guest: read-only view plus Suggest), Ready toggle (guest), Start (host, disabled until ready), Leave, notices | `room-screen`, `room-code`, `player-me`, `player-partner`, `duel-score`, `btn-ready`, `btn-start-coop`, `btn-leave`, `room-notice`, `spectate-panel` |
| Race | Renders `raceSlot` (canvas, HUD and touch controls are mounted by `game/GameCanvas.tsx`) | `race-screen` |
| Pause (overlay) | Resume, Retry (solo only), Settings shortcuts (volumes, scheme), Fullscreen, Quit | `pause-menu`, `btn-resume`, `btn-retry`, `btn-quit` |
| Results | Place, final table of 8 (you and partner highlighted), stars animating in, badge, Tandem bonus line, duel line, time and best lap, unlock toasts, buttons Retry / Next / Campaign (solo) or Continue (co-op host) / "Waiting for host" (guest) | `results-screen`, `result-place`, `result-stars` (with `data-stars`), `result-badge`, `result-duel`, `btn-next`, `btn-retry-results`, `btn-continue` |

HUD layout (our own; all inside safe areas):
- Top-left: place as a large numeral with a small `/8`, under it `LAP 2/3`.
- Top-centre: progress strip, a thin horizontal bar with one dot per car (AI muted, you amber and larger, partner teal with initials), lap ticks.
- Top-right: race time, then pause and fullscreen buttons.
- Bottom-centre: speed numeral with `km/h`, and above it the glow meter as 4 slanted cells that fill left to right and flash when a cell completes.
- Partner chip (co-op): under the progress strip, `NICK +120 m` / `-45 m`, amber when the link is weak, grey "lost" state.
- Centre banners: countdown numerals, `GO`, `FINAL LAP`, `FINAL DASH 14`, `WAITING FOR PARTNER`.
- Test ids: `hud`, `hud-place`, `hud-lap`, `hud-speed`, `hud-meter` (with `data-cells`), `hud-progress`, `hud-time`, `hud-partner`, `hud-banner`, `btn-pause`.

Tests: UI logic that can be pure is pure and unit-tested (formatters `formatTime(ms)`, `formatGap(m)`, stat normalisation, code-input normalisation, view-model selectors for the campaign and the room). Visual verification is by the workstream's own Playwright screenshots of each screen at 1440x900, 915x412 and 412x915 using the stub store (temporary script, screenshots under `test-results/ui/`); check for overflow and clipped text.

Acceptance: every screen reachable with stub data, every test id present, no horizontal scroll at 320 px width, typecheck and unit tests pass.

### 5.13 WS12 - LAN hub and `lan` adapter (Sonnet; parallel with WS1-WS9)

Goal: section 3.11 in full: the Node hub and the browser adapter, the primary way two people play together.

Owns: `server/**`, `src/net/lanAdapter.ts`, `src/net/lanWire.ts`, `src/net/lanAdapter.test.ts`.

Consumes: `src/net/transport.ts` types (read-only, from WS0).

Provides: `startHub`, the CLI, `createLanTransport`.

Tests (Vitest, node): `relay.test.ts` against the socket-free `Relay` class: hello/welcome, lobby snapshot, join/leave, merge patch and null delete, 4 KiB cap, key grammar including `__proto__`, room name grammar, coalescing to 30 per second with a fake clock, token bucket (state kept, relay delayed), limits, grace period and resume with and without a valid key, removal after grace, liveness timeout. `hub.test.ts`: `startHub({ port: 0, host: '127.0.0.1' })` with real `ws` clients: two clients see each other in a named room and receive updates; oversized frame closes the socket; static file serving including traversal attempts (`/../package.json`, encoded variants) and the 503 hint; `/healthz`. `lanInfo.test.ts`: address filtering and ordering with a fake interface table. `lanAdapter.test.ts` with a fake `WebSocket`: probe timeout resolves `null`, wrong `welcome` resolves `null`, local merge is immediate, 50 ms send floor, reconnect backoff schedule, resume re-joins and re-asserts presence, non-resumed reconnect yields a new self label and the old one disappears, `onEnded` after 60 s, `cut(ms)`.

Acceptance: tests pass; `npm run lan` on the WS0 stub app prints URLs and a QR code and serves the page; two browser pages on the hub URL see each other's lobby presence (temporary Playwright script); the hub process uses no more than a few MB and survives 10 000 fuzzed frames (random JSON and binary) without throwing.

### 5.11 WS10 - Integration, balance, e2e, polish (Sonnet, the strongest available session; runs after WS1-WS9)

Goal: a complete, playable, polished game.

Owns: `src/game/**`, `src/sim/**`, `e2e/**`, `src/main.tsx`, `src/App.tsx`, `docs/DEVIATIONS.md`; may edit any file to fix integration issues (record non-trivial changes to another workstream's design in `docs/DEVIATIONS.md`), and resolves everything in `docs/requests/`.

Tasks:
1. `game/loop.ts` (2.5), `GameCanvas.tsx` (mounts canvas, HUD, TouchControls inside `.play-area`; handles resize via `useStageSize`), `raceController.ts` (solo: builds entries, creates race, each tick `input.read` -> `stepRace`, drains events to audio/haptics/HUD banners, fills `HudModel`, pause handling, on `done` builds `OutcomeInput` -> `computeOutcome` -> `newUnlocks` -> `commitOutcome`), `coopController.ts` (same plus `session.preTick/postTick`, `onRaceStart`, `onSplit`, `onResults`, no pause, partner alpha via `setCarAlpha`), `quality.ts`, `debugApi.ts`.
2. Wire `createSession` with the real engine deps; keep the session identity in sync with the profile (nickname, paint, car, `unlockedTrackMask`).
3. Audio wiring: unlock on first gesture, menu/region/results music, engine sound, SFX per event (2.2 event types).
4. Balance sim (`src/sim/balance.test.ts`): for every track run a full solo race with `botInput` skill 0.9 in the recommended car and assert the place is 1-3; with skill 0.6 assert the place is 3-7 for regions 3-6; with the car two tiers below recommended (where one exists) at skill 0.9 assert the place is not 1; assert race time between 95 s and 190 s. Tune only `aiLevel` values, the `aiTop` formula constants and bot parameters; write the final numbers back into this plan's tables in a "Tuning" appendix of `docs/DEVIATIONS.md`.
5. Co-op sim (`src/sim/coop.test.ts`): two full stacks (engine + ai + session) over a `MemoryHub`, both cars on `botInput`, with `lag 80, jitter 30, drop 0.03`: both finish, both compute identical `stars`, `teamPlace`, `badge` and mirrored duel points; and a host-kill variant at 40% race distance: the guest finishes with `mode: 'coop-split'`.
6. Perf smoke (`src/sim/perf.test.ts`): 3 laps of the longest track with the fake render context: `stepRace` + `draw` 20 000 iterations; assert no growth of any tracked pool or array length, the event ring bounded, and (when `global.gc` is available via `--expose-gc`; skip otherwise) heap growth under 5 MB between iteration 2 000 and 20 000.
7. e2e (Playwright, see below).
8. Polish pass on a 915x412 touch viewport and 1440x900: countdown feel, camera, boost feedback (trail, speed lines, FOV kick of +6 degrees eased, audio), orb pick-up feedback, results animation, first-run hint overlay on the first race ("Steer with the left thumb. Collect orbs to fill the glow meter. Tap BOOST." - shown once, stored in settings via an extra `hintsSeen` flag added through a save migration-free default), empty/error states in multiplayer. Fix anything that looks broken in screenshots.

e2e specs (all use `/?debug`, helpers in `e2e/helpers.ts`: `freshStart(page, slot?)`, `tap(page, testid)` choosing `tap` or `click` by `hasTouch`, `waitForRacePhase(page, phase)`, `agr(page, fn)`):

| Spec | What it asserts |
|---|---|
| `solo.spec.ts` | From the title: Campaign -> first track -> Start; countdown appears; `autopilot(true)`, `timeScale(8)`; race reaches `done`; results screen shows a place and `data-stars`; profile has a result for `saltglass-1`; Next/Campaign works; track 2 is unlocked after a top-5 finish (use `finishNow(1)` in a second, faster test). |
| `coop.spec.ts` | Runs over the real LAN hub (the Playwright web server is the hub). Two pages in two separate browser contexts (like two phones): `/?debug&slot=a` and `/?debug&slot=b`; `state().net` reports transport `lan` on both. A creates a game, reads the code; B sees it in the open-games list and joins (second test: joins by typing the code); both cards show nicknames; B readies, A starts; both reach `racing`; both `autopilot(true)`, `timeScale(4)`; both reach results; `outcome.stars` and `outcome.teamPlace` equal on both pages; duel numbers mirrored; both profiles (separate slots) have the result with `coop: true`. |
| `coop-reconnect.spec.ts` | Over the hub: during a race page B calls `net.cut(2000)` (a Wi-Fi blip): B's link chip goes weak then recovers, the peer label is unchanged, no split, both finish with mode `coop`. Then `net.cut(9000)`: both sides split and finish `coop-split`, and both are back in the same room lobby afterwards (B re-admitted as a new guest). |
| `coop-local.spec.ts` | One short test of the BroadcastChannel adapter: two pages in one context with `?net=local&slot=a/b` pair by code and reach `count`. |
| `coop-disconnect.spec.ts` | As `coop.spec.ts`, then close page A mid-race: B shows the partner-lost state within 8 s, finishes, results mode is `coop-split`. Second test: close B in the room lobby, A's partner card empties. |
| `mobile.spec.ts` (`@mobile`) | Landscape Pixel 7: title and campaign have no horizontal scroll (`scrollWidth <= clientWidth` on `documentElement` and the stage); start a race; touch controls visible and inside the viewport; a touchscreen press on `touch-right` changes `state().race.x` over time; `touch-boost` lowers the meter; HUD elements do not overlap the touch controls (bounding boxes). |
| `rotate.spec.ts` (`@portrait`) | Portrait Pixel 7: menus usable without horizontal scroll; starting a race shows `rotate-overlay`; pressing `rotate-sideways-btn` hides it and the stage reports `rotated`; the canvas bounding box is landscape in stage coordinates. Also, with `page.setViewportSize` to landscape the overlay disappears by itself. |
| `settings.spec.ts` | Settings persist across reload (per slot); nickname sanitised; quality switch changes canvas backing size. |
| `perf.spec.ts` | Desktop: autopilot race at `timeScale(1)` for 20 s; `perf().frames` grows; `maxFrameMs` is finite; heap (`performance.memory`, Chromium) growth under 12 MB between t=5 s and t=20 s; no console errors or unhandled rejections during the whole run. |

Acceptance: `npm run typecheck`, `npm test` (all unit, sim, coop, perf), `npm run build`, `npx playwright test` (all projects) are green three times in a row; a manual review of screenshots of every screen in both viewports shows no layout defects; `docs/requests/` is empty or each request is answered in `docs/DEVIATIONS.md`.

### 5.12 WS11 - Delivery: LAN play instructions, artifact build and publish (Haiku)

Goal: (A) make the LAN path usable by a non-developer, (B) ship the claude.ai Artifact (solo first-class, co-op for signed-in viewers).

A. LAN play (the primary way to play together). Write it into `racer/README.md` and repeat it to the user:

1. On a laptop on the home Wi-Fi (Node 22+): `git clone <repo>`, `git checkout claude/ashen-veil-deckbuilder-bplziz`, `cd racer && npm i && npm run lan`.
2. The terminal prints one or more `http://192.168.x.y:5180/` URLs and a QR code. Open the URL on both phones (same Wi-Fi), or scan the code.
3. Each player types a nickname. One taps Play Together -> Create Game, the other taps the game in the list (or types the 4-character code). Ready -> Start.
4. Android: tap the fullscreen button (or just start a race) for real fullscreen. iPhone: Share -> Add to Home Screen, start from the icon; if rotation is locked use "play sideways".
5. Troubleshooting, in this order: the laptop and phones are on the same network (not guest Wi-Fi, not mobile data); Windows shows a firewall prompt the first time, allow Node on private networks (macOS may ask too); some routers isolate wireless clients ("AP isolation" / "client isolation"), turn it off or use a phone hotspot with the laptop joined to it; if port 5180 is taken run `npm run lan -- --port 5181`; keep the laptop awake.

Verify A by running `npm run lan` and loading the printed 127.0.0.1 equivalent in Playwright (title screen visible, `/healthz` ok).

B. Artifact.

Owns: `scripts/prepare-artifact.mjs` (verification only), `README.md` in `racer/` (LAN play first, then how to run, test, build, URL flags).

Steps:
1. `cd racer && npm run build:artifact` -> `dist/artifact.html` and `dist/artifact-files.json`.
2. Verify `dist/artifact.html` has no `<html>`, `<head>`, `<body>` tags, references only relative `./assets/...` URLs and `./favicon.svg`, and that every referenced file is in `artifact-files.json` (fonts, `manifest.webmanifest`, `icon.svg` included).
3. Verify the built page boots when wrapped in a bare skeleton (write a temp HTML around `artifact.html` content in the scratch directory, serve `dist/`, open with Playwright, assert the title screen and that the viewport meta was injected at runtime).
4. Publish with the Artifact tool: load the `artifact-design` and `artifact-capabilities` skills first; `file_path: racer/dist/artifact.html`, `files` built from `artifact-files.json` with `root: racer/dist`, `title: "Afterglow Rally"`, `icon: "car"`, `description`: one sentence, `capabilities: { room: {} }` (no topics are declared because the game never emits). Report the URL.
5. Tell the user plainly: playing together with someone who has no claude.ai account works only through the LAN hub (part A); the artifact is for solo play anywhere and for co-op between signed-in people. Not verified from the build environment: the artifact `room` transport with two real accounts, fullscreen permission inside the artifact frame, and behaviour on a physical iPhone.

---

## 6. Risks and open questions (with the default we go with)

| # | Risk or question | Default decision |
|---|---|---|
| 0a | The second player has no claude.ai account. | The LAN hub is the primary co-op path and is fully tested end to end here (hub + two browser contexts). The artifact room is a bonus path. |
| 0b | Router AP/client isolation, guest Wi-Fi, or an OS firewall blocks phone-to-laptop traffic. | Startup banner and README troubleshooting (5.12 A); fallback: phone hotspot with the laptop joined. Cannot be fixed in code. |
| 0c | LAN page is plain http (not a secure context). | No service worker, no install prompt, no Wake Lock, no `crypto.randomUUID`; none are required. Fullscreen and orientation lock do not need https. |
| 0d | Wi-Fi blips drop the WebSocket. | Backoff reconnect with identity resume inside a 6 s hub grace window and presence re-assert; races tolerate 5 s of silence before a split. |
| 0e | The hub is reachable by anyone on the home network. | It relays only small presence objects, enforces size, rate and peer limits, serves only files under `dist`, and has no write API. Acceptable for a home LAN; do not expose it to the internet. |
| 0f | The laptop sleeps or its IP changes. | README note; the game shows "Connection lost" with Rejoin; restarting `npm run lan` prints the new URL. |
| 1 | The real `room` cannot be tested from the build environment. | All protocol logic sits above `NetTransport` and is covered by memory-hub and BroadcastChannel tests; the room adapter is thin (about 120 lines) and tested against a fake `window.claude` that mirrors the contract. The Multiplayer screen shows transport state and the last error string to make field debugging possible. |
| 2 | Fullscreen may be blocked by the artifact iframe (no `allow="fullscreen"`), and does not exist on iPhone Safari. | Feature-detect, hide the button when unsupported, silent fallback to the full-viewport stage. Never show an error. |
| 3 | Phones with rotation lock never become landscape. | "Play sideways" CSS-rotated stage (4.4), offered directly on the rotate overlay and in settings. |
| 4 | Presence delivery rate, latency and jitter in the real room are unknown. | 15 Hz publishing, interpolation with 250 ms bounded extrapolation, each player authoritative for their own car, finish times measured locally. Playable up to roughly 300 ms latency; beyond that the partner car stutters but the race stays fair. |
| 5 | The second player may only be a Viewer. | Presence-only protocol; no topic is declared or used. |
| 6 | The platform may hand a viewer's lobby presence to their own Claude conversation. | Lobby presence holds only nickname, paint, room code, state, track index. |
| 7 | Room codes are not secret and anyone with access can join a room. | Accept: first admitted guest wins, others are told the room is full. No private data flows. |
| 8 | A malicious or buggy peer sends garbage. | Strict parse/clamp layer plus a fuzz test; a guest can at worst lie about its own finish time within a plausibility window, which only affects a friendly duel. |
| 9 | Canvas 2D performance on low-end phones. | Pre-rendered sprite atlases, capped DPR and backing size, three quality levels with automatic step-down, zero-allocation hot path. If `low` still misses 30 fps the draw distance on `low` may be reduced to 90 (WS10 decision). |
| 10 | Headless frame timing is unreliable for perf assertions. | Perf tests assert bounded memory and stable pools, not frame time. |
| 11 | Two Playwright pages may be throttled in the background; pages in one context share `localStorage`. | Hub specs use two contexts; `?slot=` namespaces saves anyway; Chromium launch flags disable background throttling; if a page still stalls, the co-op spec calls `page.bringToFront()` alternately every 2 s as a fallback. |
| 12 | Audio autoplay rules, iOS silent switch. | Context created on the first gesture only; every gesture retries `resume()`; the game is fully playable silent. |
| 13 | AI balance cannot be judged by reading code. | Automated balance sim over all 18 tracks with bots of two skill levels (5.11 task 4); only WS10 tunes numbers. |
| 14 | Host and guest disagree on results after packet loss. | The host's order travels in presence (persistent state, not a message); both run the same pure `computeOutcome`; the guest falls back to local rows after 10 s. |
| 15 | Collisions between the two humans feel unfair under latency. | Soft partner contact (no meter loss, 3% speed loss), each side resolves only its own car. Open question for a later version: a "ghost partner" option; not in scope now. |
| 16 | Should prop collisions exist (trees, signs)? | No. Off-road slows you hard instead. Keeps physics, netcode and phone play forgiving. |
| 17 | Should progress be shared server-side for the pair? | No server state exists (nothing persists in the room and no `db` capability is declared). Each player saves the shared team result locally. |
| 18 | Third and later people opening a room code. | Told "That game is full" and returned to the Multiplayer screen. Spectating by a third peer is out of scope. |
| 19 | A new artifact version reloads every view and empties the room. | Accept; `lastRoomCode` makes rejoining one tap. |
| 20 | Name collisions with real products. | All names here were invented for this plan; WS3 and WS2 must do a quick sanity pass and rename anything that turns out to be a well-known car model or brand, recording it in `docs/requests/`. |
