# Deviations from PLAN.md

Maintained by WS10. Each entry says what differs from the plan and why.

## Fixes during integration

1. **Engine: a partner's `Finished` flag blocked `forceFinish` and left a finishless "finished" car** (`src/engine/index.ts`).
   Found by the co-op sim (`src/sim/coop.test.ts`): in roughly one co-op race in six the final results showed the partner on
   place 1 with `timeMs: -1` on one or both phones, so `computeOutcome` treated a finished partner as DNF and the two phones
   could disagree on stars/teamPlace. Cause: `setRemoteCar` copied the remote state's own flags, including `Finished`;
   `forceFinish` then returned early (`flags & Finished`) and never wrote `finishMs`. Fix: `setRemoteCar` ignores the
   incoming `Finished`/`Lost` bits (this side decides them via `forceFinish` / `dropCar`), and `forceFinish` also accepts a car
   that is flagged Finished but has no time. Regression test: `engine.test.ts` "remote finish regression".
2. `ai.test.ts` and `content.test.ts` were updated for the tuned constants (see below): the AI top-speed test reads
   `AI_TOP_BASE` / `AI_TOP_SPAN` instead of hard-coding 54 / 24, and the "aiLevel is monotonic" assertion became "regional means
   climb and the finale is the maximum".

## Tuning (WS10 task 4, `src/sim/balance.test.ts`)

Method: `src/sim/soloRig.ts` runs a whole solo race headless (real engine, real roster via `buildEntries`, human on `botInput`).
Skill 0.9 stands for a good player, 0.6 for a casual one. The test asserts, over seeds 1-4 (0.9 and 0.6) and seeds 1-3
(two-tiers-below car): place 1-3 at skill 0.9; casual place <=3 in region 1, <=5 in region 2, 3-7 in regions 3-6; a car two
tiers below the recommended one never wins at 0.9; race time 95-190 s; nearest AI within 10 s, 4th AI within 20 s and the last
AI within 45 s of the player at the finish line. The numbers below were chosen with an 8-seed sweep (zero violations in the
window, then the centre of the window).

### Before tuning (shipped constants: `AI_TOP = 54 + 24 * aiLevel`, bot with almost no skill spread)

- The human won every track at skill 0.9 (seeds 1-3) and 16 of 18 at skill 0.6 (worst casual result P3, on frostfell-2/3).
- AI cars trailed badly: at the finish the nearest AI was 47-976 m behind (1-15 s) and the last AI up to 1798 m (about 24 s);
  on most tracks no AI had finished when the 3 s grace after the human's finish ended. Human average speed was 62-76 m/s
  against an effective AI speed well below its nominal 56-78 m/s.
- Two tiers below the recommended car still won ochre-2, ochre-3, neonhaven-1, neonhaven-2, afterglow-1, afterglow-2 and
  afterglow-3 on every seed, and frostfell-1 on one.
- Skill 0.6 was only 0.5-3 % slower than 0.9, so no AI setting could satisfy "0.9 podiums, 0.6 does not" at once.

### What changed

| Knob | File | Was | Now | Why |
|---|---|---|---|---|
| `AI_TOP_BASE` | `ai/driver.ts` | 54 | 61 | AI cars lose about 10 % to `cornerK` and slow re-acceleration on the rail, so the nominal top has to sit above the human average (62-76 m/s) |
| `AI_TOP_SPAN` | `ai/driver.ts` | 24 | 23 | aiTop(1.0) = 84 m/s for the finale |
| `ORB_NOTICE_SCALE` (new) | `ai/bot.ts` | all orbs | a bot notices `skill / 0.9` of the orbs (hash based, deterministic) | casual players miss orbs |
| `BOOST_CURVE_BASE`, `BOOST_CURVE_SKILL_SLOPE` (new) | `ai/bot.ts` | 2 | 2 - 3 * (0.9 - skill) | casual players boost only on clear straights |
| `CAUTION_SPEED_SLOPE` (new) | `ai/bot.ts` | none | top speed cap `1 - 0.12 * (0.9 - skill)` | the bot's skill gap went from about 1 % to about 3 % of race time, about three grid places. Skill 0.9 and above are unchanged except the orb/boost rules, which equal the old behaviour at 0.9 |
| `aiLevel` per track | `content/tracks.ts` | see below | see below | calibrated per track against the recommended car |

`PACE_STEP`, the rubber band, `SURGE_*`, `CORNER_LOOKAHEAD`, the lane logic and the stepRail accelerations are unchanged.

| Track | aiLevel was | aiLevel now | aiTop (m/s) | .9 places (seeds 1-4) | .6 places | .9 time (s) |
|---|---|---|---|---|---|---|
| saltglass-1 | 0.10 | 0.09 | 63.1 | 1/1/1/1 | 1/2/1/1 | 99 |
| saltglass-2 | 0.18 | 0.15 | 64.5 | 1/1/1/1 | 2/2/1/1 | 113 |
| saltglass-3 | 0.26 | 0.24 | 66.5 | 1/1/1/1 | 3/2/1/2 | 130 |
| pinewake-1 | 0.32 | 0.25 | 66.8 | 1/1/1/1 | 3/3/2/2 | 120 |
| pinewake-2 | 0.38 | 0.45 | 71.4 | 1/1/1/1 | 3/3/3/3 | 130 |
| pinewake-3 | 0.44 | 0.39 | 70.0 | 1/2/1/2 | 2/5/4/3 | 148 |
| ochre-1 | 0.48 | 0.35 | 69.1 | 2/2/1/1 | 4/5/5/4 | 129 |
| ochre-2 | 0.54 | 0.64 | 75.7 | 1/2/2/2 | 5/4/3/4 | 101 |
| ochre-3 | 0.60 | 0.55 | 73.7 | 1/1/1/1 | 4/4/4/4 | 136 |
| neonhaven-1 | 0.64 | 0.53 | 73.2 | 1/1/1/3 | 4/4/3/5 | 114 |
| neonhaven-2 | 0.70 | 0.695 | 77.0 | 1/1/1/2 | 4/4/4/4 | 128 |
| neonhaven-3 | 0.75 | 0.67 | 76.4 | 1/1/2/1 | 4/5/4/3 | 144 |
| frostfell-1 | 0.78 | 0.79 | 79.2 | 1/2/2/2 | 4/4/4/4 | 116 |
| frostfell-2 | 0.83 | 0.64 | 75.7 | 2/1/2/1 | 4/4/4/5 | 147 |
| frostfell-3 | 0.88 | 0.67 | 76.4 | 2/1/1/1 | 5/5/4/4 | 108 |
| afterglow-1 | 0.90 | 0.88 | 81.2 | 1/1/2/1 | 5/4/4/4 | 131 |
| afterglow-2 | 0.95 | 0.975 | 83.4 | 2/1/1/1 | 5/4/4/5 | 148 |
| afterglow-3 | 1.00 | 0.98 | 83.5 | 1/1/1/1 | 4/3/4/4 | 174 |

(aiTop = 61 + 23 * aiLevel, before pace index, corner and rubber-band factors.)

Notes:
- **aiLevel is no longer monotonic per track.** The ramp depends on the recommended car and on how the track's corners treat
  the AI's `cornerK` slowdown, so frostfell-1 (Sable, fast) needs a higher level than frostfell-2/3 (Voltaic, more corner
  time lost by the AI), and pinewake-3 sits below pinewake-2. Regional means rise strictly (0.16, 0.36, 0.51, 0.63, 0.70, 0.94)
  and the finale is the maximum; `content.test.ts` asserts that. Level-gated behaviour (surge at >= 0.5, defend at >= 0.7) now
  starts one or two tracks later than the table implied, which is acceptable.
- Narrowest windows: neonhaven-3 and ochre-2 (about 0.02-0.03 of aiLevel between "the good player drops to P4" and "the
  casual player podiums"), because on those two the 0.9/0.6 gap is only about two grid places. Both are deterministic for fixed
  seeds, but if a physics number changes they are the first to need a re-run of the sweep.
- Region 1 is winnable at skill 0.6 (P1-P3 on all three tracks, seeds 1-4) and always at 0.9.
- Race times with the authored lap lengths and lap counts are 99-174 s (skill 0.9) and 103-181 s (skill 0.6), inside 95-190 s,
  so no laps or track lengths were changed. saltglass-1 at 99 s is the shortest and the only one within 5 s of the lower bound.
- Field spread at the line (skill 0.9, seed 1): nearest AI -2 to 4 s, fourth AI 3-6 s, last AI 8-14 s behind (afterglow-3 is the
  longest at 14 s). Casual skill: the three rubber-banded leaders finish 0-5 s ahead of the player, the last AI is 3-9 s behind.
- Two tiers below the recommended car at 0.9 (ochre-2 to afterglow-3, 11 tracks): P3-P8 over seeds 1-3, never P1 or P2. The
  closest calls are neonhaven-1 with Ember (P3-P4) and frostfell-2 / afterglow-1 with Bruin (P4-P5).

### Retune 2026-11-28: bots one notch harder (feedback "raise the bots' difficulty a bit")

Targets (enforced in `src/sim/balance.test.ts`, seeds 1-4, and the new `src/sim/coopBalance.test.ts`): skill 0.9 wins region 1
(at least 75 % of races, margin under 5 s, never worse than P2) and places P1-P4 in regions 2-6 with a median of P2-P3 and at
most half of them wins; skill 0.6 places P2-P5 in region 1 and P4-P7 in regions 2-6; two tiers below never wins; nearest AI
within 3.5 s of a good player at the line, last AI within 13 s (casual: 20 s).

| Lever | Was | Now |
|---|---|---|
| `AI_TOP_BASE` (`ai/driver.ts`) | 61 | 62.5 (about +2 % AI pace, every track) |
| rubber-band reference (`ai/driver.ts`) | best human | best human in solo; the mean of both humans in co-op |
| `aiLevel` (`content/tracks.ts`) | pinewake-3 0.39, neonhaven-1 0.53, frostfell-1 0.79, frostfell-2 0.64, frostfell-3 0.88 | 0.38, 0.50, 0.76, 0.60, 0.85 (these five came out too hard after the global bump) |

Unchanged: `AI_TOP_SPAN`, `PACE_STEP`, the rubber-band curve itself, `SURGE_*`, the corner factor, bot skill model, physics, tracks.
The global bump alone made the rubber band do the rest, so no asymmetry change was needed.

Co-op: the mean of both humans stops a strong partner from dragging the bots away from a weaker one, and stops a weak one
from letting them coast. It is identical to the old rule in solo.

Before / after, skill 0.9 and 0.6, places over seeds 1-4 (before = the table above, regions 2-6 median of 0.9 was P1):

| Track | .9 before | .9 after | gap now (s) | .6 before | .6 after |
|---|---|---|---|---|---|
| saltglass-1 | 1/1/1/1 | 1/1/1/1 | 1.6-2.5 | 1/2/1/1 | 4/3/3/2 |
| saltglass-2 | 1/1/1/1 | 1/1/1/1 | 1.9-2.5 | 2/2/1/1 | 2/3/4/4 |
| saltglass-3 | 1/1/1/1 | 1/1/1/1 | 0.3-2.1 | 3/2/1/2 | 4/3/4/4 |
| pinewake-1 | 1/1/1/1 | 1/1/2/1 | -0.3-0.9 | 3/3/2/2 | 4/4/4/4 |
| pinewake-2 | 1/1/1/1 | 2/2/2/2 | -1.1-0 | 3/3/3/3 | 5/5/5/6 |
| pinewake-3 | 1/2/1/2 | 1/3/1/1 | -1.8-0.2 | 2/5/4/3 | 6/4/6/5 |
| ochre-1 | 2/2/1/1 | 3/2/2/2 | -1.5-(-0.3) | 4/5/5/4 | 5/6/7/5 |
| ochre-2 | 1/2/2/2 | 3/3/4/3 | -2.6-(-1.2) | 5/4/3/4 | 5/6/6/6 |
| ochre-3 | 1/1/1/1 | 1/2/3/2 | -1.7-0.1 | 4/4/4/4 | 6/5/4/5 |
| neonhaven-1 | 1/1/1/3 | 2/3/3/1 | -2.3-0.1 | 4/4/3/5 | 6/6/5/6 |
| neonhaven-2 | 1/1/1/2 | 2/3/3/2 | -2.8-(-0.1) | 4/4/4/4 | 5/4/6/5 |
| neonhaven-3 | 1/1/2/1 | 2/3/4/3 | -3.6-(-0.6) | 4/5/4/3 | 5/6/6/5 |
| frostfell-1 | 1/2/2/2 | 3/3/3/3 | -2.6-(-1.9) | 4/4/4/4 | 5/5/5/5 |
| frostfell-2 | 2/1/2/1 | 2/2/2/1 | -1.9-0.2 | 4/4/4/5 | 4/4/5/4 |
| frostfell-3 | 2/1/1/1 | 3/2/2/2 | -1.4-(-0.3) | 5/5/4/4 | 5/6/5/5 |
| afterglow-1 | 1/1/2/1 | 2/2/2/2 | -1.5-(-1.1) | 5/4/4/4 | 5/5/5/5 |
| afterglow-2 | 2/1/1/1 | 2/3/3/2 | -3-(-0.1) | 5/4/4/5 | 6/6/5/5 |
| afterglow-3 | 1/1/1/1 | 2/3/3/2 | -2.2-(-0.3) | 4/3/4/4 | 6/5/5/6 |

Summary: region 1 wins 12/12 at 0.9 by 0.3-2.5 s. Regions 2-6 at 0.9: P1-P4, median P2, 15 % wins (before: median P1). Casual:
P2-P4 in region 1, P4-P7 elsewhere (median P5). Two tiers below at 0.9: P4-P8, never P1-P3. Field at the line (0.9, seed 1):
nearest AI 0-2.5 s from the player (one ahead or behind), last AI 6-12 s behind.

Co-op (`coopBalance.test.ts`, six tracks, one per region, seeds 11/21/31, real net rig, authored laps): a good pair gets team
place 1 or 2 in 17 of 18 races (worst P3, ochre-2) and the tandem bonus in all 18; a casual pair gets team place 2-5, and the
tandem bonus only on saltglass-2 (3 of 18). The tandem bonus is thus certain for a good pair on these tracks but out of reach
for a casual one; it is not guaranteed in general.

## Co-op sim (WS10 task 5)

`src/sim/coopRig.ts` runs two real stacks over a `MemoryHub` (lag 80, jitter 30, drop 0.03), laps overridden to 2 on
saltglass-1 (co-op sim only). Findings: both finish, identical stars/teamPlace/badge/tandem, mirrored duel; the guest's GO
lands 83 ms after the host's (5 ticks; limit lag + 40 = 120 ms); host-kill and guest-kill at 40 % of the distance both end in
`coop-split` on the survivor. The Finished-flag bug above surfaced here.
