# Deviations from PLAN-V2 (what, why)

## V0 (Foundation)

1. **`Settings` night fields are optional and omitted by default** (plan 3.4: `ruleset`, `hints`, `seenHowTo2` with defaults).
   The existing `settings.test.ts` asserts `defaultSettings()` and `sanitizeSettings(raw)` with `toEqual` against an object
   without these keys, and 8.0 forbids editing it. So the fields are `ruleset?`, `hints?`, `seenHowTo2?`, stored only when
   they differ from the default ("absent means pax / true / false"). Read them through `rulesetOf(s)`, `hintsOn(s)`,
   `seenHowTo2Of(s)` exported from `src/state/settings.ts` (import from `../state/settings`; `state/index.ts` is not a V0 file
   and was left alone). Writing is unchanged: `updateSettings({ ruleset: 'night' })`; writing a default value clears the field.
2. **`RoomView` is generic, default `GameState`** (plan 3.2: `game: AnyGame | null`). Widening the field broke the type check of
   the existing `server/*.test.ts`, which read `room.game` as a `GameState`. Now `RoomView<G = GameState>`, plus
   `RoomView2 = RoomView<Game2State> & { rules: 'night' }` and `nightRoomOf(room: RoomView): RoomView2 | null`. The wire frame is
   exactly as in the plan (a night room puts the `Game2State`, `v: 2`, into `game` and sets `rules: 'night'`); only the static
   type differs. V2 (hub) builds night frames with a cast to `RoomView`; `onlineSession.ts` narrows with `nightRoomOf`.
3. **`UK2` holds only the strings of section 9** (nested: `err2`, `set`, `hint`, `kind`, `face`, `questTitle`, `questDesc`).
   `content2` may import only `content/places` from `content`, so it cannot reuse `fmt`/`UK`; it has its own `fmt2`, and
   `errorText2(e)` returns `null` for errors whose text lives in v1 (`must_place`, `die_used`, `generic`...): the UI then
   falls back to v1's `errorText`. The how-to cards are a function `howTo2Cards()` and quest descriptions embed numbers
   (as words, from the constants) so they follow V7's final constants. Piece names come from the table of 2.2, magic faces from 2.3.
4. **Stubs live in `engine2/index.ts`** together with the types the plan declares inside later files (`Comp`, `Analysis2`,
   `BoardScore`, `PlaceCheck`, `Endpoint`, `Step2`, `VehiclePath`, `Link`, `BoardEvents`) plus an alias `EdgeStep2 = Step2 & { edge?: 'in' | 'out' }`.
   V1 replaces each stub block by `export * from './<file>'` and keeps the signatures. `QUEST_IDS` and `QUEST_GROUP` are real
   data in the stub (pure constants), not throwing stubs.
5. **`imports.test.ts`** also enforces the narrow rules of 3.5: `engine2` may import only `engine/path`, `content2` only
   `content/places`, `session/localSession2.ts` only `shared/engine2/content2/ai2/state`, `onlineSession.ts` additionally
   `engine2/serialize`; React is allowed in `ui2` and `game2`; `game` may import `game2`; the purity rule covers the four `*2` folders.
6. `FIXTURE_BOARD` has 20 pieces (plan: about 16), built over 5 rounds respecting the per-round limits; it also exports
   `FIXTURE_LOOSE` (the one loose end: cell 23, south).

## V1 (Engine 2)

1. **`randomRound2` lives in `engine2/random.ts`; `testkit.ts` re-exports it.** Plan 4.3 puts it in `testkit.ts`, but `testkit.ts`
   imports vitest (`usePlanDefaults2`, as v1's testkit does) and `game2/devSession.ts` needs `randomRound2` in production code.
   `index.ts` exports it from `random.ts`; tests may import it from either file. `testkit.ts` is not exported by the index.
2. **`FIXTURE_BOARD` legality is asserted in `src/content2/fixtures.engine.test.ts`**, not in `engine2/`: engine2 tests may not import
   `content2` (import rules), content2 may import engine2. It is a new file; no existing test was touched. The engine keeps its own
   copy of the fixture layout (`fixtureLayout()` in `layout.ts`, also the `drawLayout` fallback) and of the place-to-net table
   (`PLACE_NET`); the test asserts equality with `FIXTURE_LAYOUT`.
3. **`applyIntent2` `ready` is idempotent**: a second `ready` from a seat that is already ready returns `ok` with the unchanged
   state (a double tap must not produce an error toast). `ready` outside `sealed` is `wrong_phase`.
4. **`pending` stores the canonical orientation** of each action (the piece is stored canonically, the action in `pending` matches it,
   so undo and `decodeGame2` can find the piece by cell). The action a client sends may use any orientation of the same layout.
5. **`analyze2` details the plan leaves open**: `comps` hold only components that contain at least one piece group (an exit slot with
   nothing attached is not a component; `exitComp` is -1 for it); `comps` are ordered by the lowest cell they hold. With `only`,
   groups without an exit of that net do not exist (`compOf` returns -1) and `loose`, `lit`, `cycles` are computed on the restricted
   graph. `cycles` is `edges - nodes + components` of the group graph without slot nodes.
6. **`diffLinks` tie-break**: a new component is split into the parts that were separate before (an exit that had nothing attached
   is a part of its own). Parts are ordered by size, then "had nothing attached before" first (that is the newly joined exit),
   then lowest slot. Every part except the largest links from its lowest slot to the nearest exit outside the part, at most two links.
7. **Routes**: a route from a slot to the same slot is `null`. `{ cell }` endpoints start (or end) at the centre of the cell at any
   of its groups. `station` on a step means the traversed group is a station group. Stops of `buildPath2` are at the outer end of an
   edge stub, at the middle of every station traversal, and at the cell centre where a route starts or ends inside a station cell.
   The `via` kind is never a station.
8. **`tuning.ts`** also carries `LINE_POINT`, `CASTLE_CELL`, `LOOSE2`, `SPECIALS_PER_ROUND` (not tunable per 5.5, but read through
   one path), `TUNED2` (empty patch for V4), `applyTuning2` and `netPoints(n)` (clamped table lookup).
9. **Extra exports** beyond the plan, all inside engine2: `freshPlayer2`, `shapeOf`/`dirBetween`/`opposite` (board.ts, cached per-orientation
   exit tables used by the fast paths), `buildGraph` (graph.ts, group graph), `PLACE_NET`, `APART_PAIRS`, `netPatternOk`,
   `fixtureLayout`, `LONGEST_CAP`, `lastLongestExpansions`.

## V2 (Hub and client shell)

1. **`src/engine2/serialize.ts` is a placeholder** (throws `not implemented`). The import rules let `onlineSession.ts` reach only
   `engine2/serialize`, which does not exist until V1 lands. V1 owns the file: on merge take V1's version (same exports,
   `encodeGame2`/`decodeGame2`). `onlineSession` wraps the call in try/catch (a throwing decoder makes the frame invalid).
   `onlineSession2.test.ts` mocks the module, so it passes with the placeholder and with V1's version.
2. **Shell widgets live in `src/game2/shellBits.tsx`, not in `ui2`** (`RulesSwitch`, `HintsRow`, `roomBadgeText`, `nightName`),
   and the v1 screens get them through re-exports of `game/sessionHost.ts`. Reason: `imports.test.ts` lets `ui` import only
   `game` (never `game2`, `ui2` or `content2`) and 8.0 forbids editing that test. Same reason for `src/styles/shell2.css`
   (compact switch; keeps the Title inside 360x640), imported by `main.tsx`.
3. **`?rules=night|pax` is applied in `main.tsx`** by writing `settings.ruleset` (so it is stored like a click on the switch), not as
   a non-persistent override. `activeRuleset()` in `host2.ts` reads the setting.
4. **`HowTo2Screen`, `Game2Screen`, `Results2Screen` are placeholders** in `src/ui2/screens/` (HowTo2 is V5's file; V2 created it so
   `App.tsx` can mount it). The first start of a night game opens `howto2` once (`seenHowTo2`), then `game2`.
5. **Solo save key `chuh.solo2`** is computed in `host2.ts` (`solo2Key()`, with the `?slot=` suffix) because `state/persistence.ts`
   `KEY_BASE` is not a V2 file. Title `btn-resume` shows for the selected ruleset only (night: `chuh.solo2`, pax: `chuh.solo`).
6. `onlineSession.create(name, o)` also accepts a bare `MapMode` as `o` (v1 signature and tests). A night create frame carries
   `rules: 'night'` and no `mapMode`; the hub stores `mapMode: 'same'` for night rooms and the lobby hides the map control for them.
7. `RoomsOptions.rulesets?: { pax?, night? }` (any `ServerRuleset`) is the test hook of 8.3; `startHub` does not forward it.
   `hub.ts` is unchanged.
8. Night intents in a night room travel as `intent2`; a malformed `intent2` body is `bad_frame` like a malformed `intent`;
   the wrong frame type for the room's ruleset is `bad_intent`.

## V4 (Bots, sim, balance, solo session)

Numbers: `docs/BALANCE-V2.md` / `docs/balance-v2.json` (3000 strong-vs-strong games, variants 600 games each, strong vs greedy 600, greedy vs random 300).
22 of 27 targets pass. Strong bot: 95% vs greedy, greedy 100% vs random, about 0.36 s per strong-vs-strong game on one core.

### Tuned constants (all through `TUNED2` in `src/engine2/tuning.ts`; V7 copies them into `constants2.ts` and the section 9 texts)

| Constant | Plan | Tuned | Why |
|---|---|---|---|
| `NET_SCALE` | 2 5 8 12 16 21 27 33 40 | 2 5 9 14 19 24 29 34 39 | Flatter top, richer middle: networks 37-39% of positive points and lines at 32.5% (N8), a smaller premium for the three-way merges of the station specials. `[2]`, `[3]` stay because the existing `fixtures.engine.test.ts` asserts 5+2+2. Convex, increments 2..5, equal to `4(n-1)` only at n = 7. |
| `QUEST_FIRST` | 6 | 7 | Quests 15.5% of points, noQuests loses to the standard bot 60% (N18). |
| `QUEST_N.fiveStops`, `threeTransfers`, `longBoth` | 5, 3, 6 | 7, 5, 8 | Strong bots build big networks; the largest allowed steps (+-2). `tidyPieces` stays 12 (the existing `tuning.test.ts` asserts the plan value). |
| `RAIL_WEIGHTS.railT`, `ROAD_WEIGHTS.roadT`, `FREE_WEIGHTS.T` | 2 | 3 | N20: a wand face was worth +6 points over a plain game; more T pieces on the dice bring it to +3.3. |
| `MAGIC2_WEIGHTS.via` | 2 | 1 | The viaduct was the weakest magic face; the face table in the report shows the stations and the viaduct are within -1.2..0 points, owl +2.2, wand +3.3. |
| bot weights | `specialHold 2.2`, `quest 0.6` | `5.5`, `1.1` | First special in round 2.9 on average instead of round 1 (N14); quests are pursued. |

`SPECIALS_PER_GAME` stays 3 (4 was no better for N13 and breaks N12). Everything else of 5.5 is at its plan value.

### Targets that miss, and why (kept as measured)

- **N13 (kind shares) and N15 (noSpecials 88%).** `kingsX` and `kazan` are used in 93% of games, `twinRail`/`twinRoad` in 13%. The marginal power of each special
  (one bot may place only that kind, against a bot with no special) is `kazan` 72%, `kingsX` 71%, `twinRail` 65%, `twinRoad` 62%, `weave` 61%, `duo` 58% win share,
  and all three together 90%. The two three-exit stations are worth about four ordinary pieces each. No allowed number moves them (dice weights, `NET_SCALE`,
  ribbons, `SPECIALS_PER_GAME`, bot weights were tried); a rule change is needed. See `docs/requests/v2-v4-specials-and-quests.md`.
- **N22 and N23 (quests).** With strong bots `threeTransfers` (99%), `crossTown` (97%), `fourSides` (97%), `fiveStops` (91%) are too easy and `tidy` (14%), `express`
  and `nightBus` (21-22%) too hard; the named-pair quests need a rail-only or road-only path, which bots that build mixed networks rarely walk.
  `heart` is fulfilled by both players in the same round in 81% of the games where both fulfil it (identical dice). Thresholds went to their allowed limits.
  5.5 says to drop such quests from `QUEST_IDS`; V4 did not, because the existing `quests.test.ts` asserts all ten ids are in the pool and appear in 300 draws.
  Recommended removal (leaves 7): `threeTransfers`, `crossTown`, `tidy`. See the request file.
- **N24.** Mean scoring networks 1.06 (target 1.2-2.2): strong bots merge everything into one network (largest network 7.3 exits, all ten in 1.5% of games, both fine).
  Making small networks more valuable would break the existing fixtures test and the convexity rule.

### Other deviations and notes

1. `Weights2` gained optional fields: `net` (multiplier of the network points now, for `longOnly`/`castleOnly`), `noSpecials`, `railOnly`, `specialKinds` (experiments). `variants.ts` follows the table of 5.2.
2. The bots use only information a player has: my board, and the opponent's board through `redactFor2` (so the ribbon term sees last round's lines only).
3. Evaluation simplifications of 5.1: a loose end is "permanent" (weight 1 in every round) when it faces an occupied cell's blank side; the dead-pocket rule is not implemented.
   Network potential walks empty cells with one BFS per net from the open ends of the best network (a net change costs `transferCost`).
4. `strong`: the beam expands the dice only; specials are expanded at the root (best 12) and, for the best 4 finished boards, as a last step followed by a greedy fill of dice a special may have opened.
   Seeded noise is a hash of the board key, the game seed, the round and the seat, so equal boards get equal noise.
5. `random` is the engine's `randomRound2`.
6. `localSession2` writes its own envelope under `chuh.solo2` / `chuh.solo2.<slot>` (state/persistence has no `solo2` key base), same envelope shape and version.
   The bot sends `ready` with no delay in `sealed`; all other intents 500-900 ms apart (0 when `fast`).
7. `scripts/balance2.ts` takes `--only <tags>` and the `CHUH2_TUNING` / `CHUH2_WEIGHTS` environment overrides (`scripts/lib2/env2.ts`); `scripts/special-power2.ts` measures the per-special table.
   A variant match uses the same seed in both seat orders (game i: seed `seedBase + floor(i/2)`, subject in seat `i % 2`).
8. N10 counts games where the networks stage (after castle and networks) has a strict leader who does not end as the winner (a tie counts as not winning); N11 compares the sign of the lead before and after the loose-end stage.
9. The report has one extra table (`Magic face power`), used for N20 and the per-face neutrality check.
