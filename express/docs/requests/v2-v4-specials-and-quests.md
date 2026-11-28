# V4 request to V7 / the coordinator: special pieces and the quest pool

Written by V4 (bots, sim, balance). Numbers come from `docs/BALANCE-V2.md` (strong vs strong, noise 0.6).

## 1. The two station specials are far stronger than the other four (targets N13, N15)

Marginal power of each special on its own: one strong bot may place only that kind (once, in the best round it finds) against a
strong bot that places no special at all (150 games each, 95% interval about +-4 points of win share, tuned constants of this branch):

| Special | Win share vs `noSpecials` |
|---|---|
| `kazan` | 72% |
| `kingsX` | 71% |
| `twinRail` | 65% |
| `twinRoad` | 62% |
| `weave` | 61% |
| `duo` | 58% |
| all three allowed (standard bot) | 90% |

(100 games each with the final constants; `scripts/special-power2.ts`. An earlier candidate with the plan's dice weights and `specialHold 4.5`
gave `kazan` 76%, `kingsX` 70%, `weave` 67%, `duo` 62%, `twinRail` 59%, `twinRoad` 53%. Even the weakest special is worth about one
ordinary piece, the two station specials about four of them.) With three specials per game the standard bot picks `kingsX` and `kazan`
in 93% of games and each of `twinRail` and `twinRoad` in 13%, so N13 (every kind 20-75%) fails, and a bot that never places a special
loses 88% of the games (N15 allows at most 80%).

None of the numbers allowed by 5.5 closes this: the piece set is not tunable, and NET_SCALE, ribbons, dice weights and `SPECIALS_PER_GAME`
(3 or 4) were tried without moving the kinds towards each other. Options for V7 or the owner (rule changes, so not done by V4):

- give `kingsX` and `kazan` two exits fewer power: for example make them 2-exit transfers `[[W:R, N:D]]` plus a straight, or let a special be
  placed only when it does not touch more than two existing exits;
- or make the weak four stronger: `twinRoad`/`twinRail` with a joined centre (one group of four exits is forbidden by 0.1, a group of three with a bend is not);
- or allow `SPECIALS_PER_GAME = 4` and accept N12 up to 4.0 (kind shares then rise for the weak four, `kingsX`/`kazan` stay near 95%).

## 2. Quests that are out of range with strong bots (targets N22, N23)

`threeTransfers` (99% of games), `crossTown` (97-100%) and `tidy` (10-14% even with 10 pieces) are outside 25-90% after the threshold tuning allowed by 5.5
(`threeTransfers 5`; `tidyPieces` stays 12 because `tuning.test.ts` asserts the plan value). `express` and `nightBus` are fulfilled in 21-22% of games (they need a rail-only or road-only path
between two named exits on different sides, which a bot that builds mixed networks rarely walks). `heart` and `ring` are fulfilled by both
players in the same round in 60-90% of the games where both fulfil them (the dice are identical, so simultaneous completion is structural).

5.5 says to remove such quests from `QUEST_IDS` (pool keeps 7). V4 did not: the existing `src/engine2/quests.test.ts` asserts that all ten
ids are in the pool and appear in 300 draws, and existing tests may not be edited. If V7 wants the removal, take out `threeTransfers`,
`crossTown`, `tidy` (leaves 7: `express`, `nightBus`, `fiveStops`, `fourSides`, `heart`, `ring`, `longBoth`) and update that test.

## 3. NET_SCALE and the existing fixtures test

`src/content2/fixtures.engine.test.ts` asserts `5 + 2 + 2` network points for the fixture board, so `NET_SCALE[2]` stays 2 and `NET_SCALE[3]`
stays 5 in `TUNED2`; the tuned scale is `[0, 0, 2, 5, 9, 14, 19, 24, 29, 34, 39]`. Likewise `tidyPieces` stays 12 (`tuning.test.ts`).
