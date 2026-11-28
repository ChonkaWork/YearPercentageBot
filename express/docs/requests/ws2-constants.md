# WS2: tuned constants and text that follows from them (for WS5)

`src/shared/**` is frozen after WS0, so WS2 could not edit `src/shared/constants.ts`. The balance tuning of PLAN 4.4 is therefore
carried by two override tables that sit in WS2/WS1 folders and are applied on top of the shared defaults:

- `src/engine/tuning.ts`: `TUNED` (point values, dice weights, order thresholds). The engine (`scoring`, `orders`, `game.rollRound`)
  and the bots read `TUNING` from there. `TUNING` equals the shared constants wherever `TUNED` says nothing.
- `src/content/mapgen.ts`: `MAPGEN_TUNED` (generator distances), applied on top of the shared `MAPGEN`.

## Please do (WS5 reconciliation)

1. Copy the tuned values into `src/shared/constants.ts` (they are the numbers `docs/BALANCE.md` was measured with):

   | Constant | Plan value | Tuned |
   |---|---|---|
   | `DELIVERY` | 3 | **2** |
   | `ORDER_FIRST` | 8 | **10** |
   | `ORDER_SECOND` | 4 | **5** |
   | `ORDER_TIDY_N` | 10 | **8** |
   | `TRACK_WEIGHTS` | straight 3, curve 3, switch 2, halt 2, cross 1, dcurve 1 | **straight 4, curve 4, switch 1, halt 1, cross 1, dcurve 1** |
   | `MAPGEN.sameColourMinDist` | 4 | **5** |
   | `MAPGEN.sameColourMaxDist` | 9 | **10** |
   | `MAPGEN.stationDepotMinDist` | 2 | **4** |

   Unchanged: `HALT 1`, `LOOSE_END 1`, `ORDER_LONG_N 14` (its order is out of the pool), `MAGIC_WEIGHTS`, `lakeCells 3`, `forestCells 3`.
   After that `TUNED` and `MAPGEN_TUNED` can be emptied; behaviour does not change. The order count thresholds
   (`ORDER_N`: only `sixStations: 8` differs from the plan) live in `src/engine/tuning.ts` because `shared` has no place for them.
   Any UI code that shows these numbers must read them from `TUNING` (or from `shared` once step 1 is done), not hard-code them.

2. Update `src/content/uk.ts` (the UI numbers are literals there):

   | Key | Now | Should be |
   |---|---|---|
   | `orderDescriptions.sixStations` | `Доїдь від Платформи 9¾ до шести станцій.` | `Доїдь від Платформи 9¾ до всіх восьми станцій.` |
   | `orderDescriptions.tidy` | `Десять шматків колії ...` | `Вісім шматків колії в мережі й не більше однієї колії в нікуди на всій мапі.` |
   | `orderReward` | `... отримує 8, другий - 4. ... обоє по 8.` | `Перший машиніст отримує 10, другий - 5. Упоралися в одному раунді - обоє по 10.` |
   | how-to card "delivery" | `... щораунду дає 3 пасажири ...` | `... щораунду дає 2 пасажири ...` |
   | how-to card "orders" | `... отримує 8, другий - 4.` | `... отримує 10, другий - 5.` |

3. Three orders (`twoLines`, `longLine`, `square`) are no longer drawn: `ORDER_IDS` has 9 entries (PLAN 4.4 allows down to 9).
   Their evaluators and texts stay in the code, so old saves and the engine tests keep working. Nothing in the UI needs to change,
   but `ORDER_IDS` (not the 12-entry `OrderId` union) is the list to iterate when a screen lists "all orders".
   Reason: see `docs/DEVIATIONS.md` (they are fulfilled by the strong bot in 99-100% of games at every threshold 4.4 allows).

## Bot pacing and `localSession` (for WS4)

See the section "WS2" in `docs/DEVIATIONS.md` ("Solo session").
