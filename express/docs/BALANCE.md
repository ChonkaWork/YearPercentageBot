# Balance report
Generated: 2026-11-28  commit: 83ade44  games: 3000  bot: strong (BEAM 30)

## Constants
| Constant | Value |
|---|---|
| DELIVERY | 2 |
| HALT | 1 |
| ORDER_FIRST | 10 |
| ORDER_SECOND | 5 |
| LOOSE_END | 1 |
| ORDER_LONG_N | 14 |
| ORDER_TIDY_N | 8 |
| ORDER_N | {"twoLines":2,"sixStations":8,"twoBridges":2,"twoTunnels":2,"junctions":2,"threeHalts":3} |
| TRACK_WEIGHTS | {"straight":4,"curve":4,"switch":1,"halt":1,"cross":1,"dcurve":1} |
| MAGIC_WEIGHTS | {"bridge":1,"tunnel":1,"wand":1,"owl":1,"floo":1,"willow":1} |
| MAPGEN | {"lakeCells":3,"forestCells":3,"sameColourMinDist":5,"sameColourMaxDist":10,"stationDepotMinDist":4} |
| BEAM | 30 |
| bot weights | {"delivery":1,"future":0.7,"piecesPerRound":2.5,"halt":0.8,"order":0.6,"mobility":0.15,"loose":[0,1,1,1,1,1.2,1.3,1.3],"pieceCost":1,"plainCost":1,"terrainCost":3,"colour":{"r":1,"g":1,"b":1,"y":1}} |
| ORDER_POOL | 9 |

## Targets
| # | Metric | Target | Result | Pass |
|---|---|---|---|---|
| B1 | Win share of map A, every shipped pair | 48-52% | 46.8-52.5% (12 pairs, 1200 games each) | NO |
| B2 | Win share of seat 0 | 49-51% | 51.2% | NO |
| B3 | Mean final score | 50-85 | 54.1 | yes |
| B4 | SD of final score | 8-18 | 16.9 | yes |
| B5 | Games decided by fewer than 5 points | 25-50% | 24.5% | NO |
| B6 | Exact ties | under 7% | 0.4% | yes |
| B7 | Strong beats greedy | at least 65% | 94.7% | yes |
| B8 | Greedy beats random | at least 90% | 99.2% | yes |
| B9 | Standard strong beats noDeliveries, oneColour, tidyOnly, haltLover | at least 65% each | noDeliveries 65.8%, oneColour 61.9%, tidyOnly 53.7%, haltLover 55.4% | NO |
| B10 | Standard strong beats noOrders | 55-85% | 63.7% | yes |
| B11 | Point sources (share of positive points) | deliveries 45-70, orders 12-30, halts 8-22 | deliveries 53.7, orders 27.1, halts 19.2 | yes |
| B12 | Mean loose-end penalty | 2-8 | 6.9 | yes |
| B13 | Skip rate per face | under 10% each, under 4% for straight and curve | worst dcurve 0.4%, straight 0.1%, curve 0.1% | yes |
| B14 | Mean dice skipped per player per game | at most 1.5 | 0.03 | yes |
| B15 | Order fulfilled by at least one player (share of games in play) | 25-92% each | fourColours 93, sixStations 93.8, directHogwarts 97.6, hogwartsLoop 93.4, twoBridges 43.9, twoTunnels 44.6, junctions 78.8, threeHalts 59.9, tidy 61.1 | NO |
| B16 | Order: both fulfil in the same round (among fulfilled) | under 55% each | fourColours 27.1, sixStations 27.6, directHogwarts 30.6, hogwartsLoop 15.1, twoBridges 31, twoTunnels 34, junctions 32, threeHalts 89.3, tidy 46.4 | NO |
| B17 | Mean colours delivering at game end | 2.2-3.6 | 3.69 | NO |
| B18 | Mean round of first delivery | 2.0-4.0 | 2.49 | yes |
| B19 | Largest share of one kind among wand placements | at most 60% | 69% | NO |

## Map pairs
| Pair | Games | Win share A | Mean A | Mean B | SD A | SD B | Loose A | Loose B |
|---|---|---|---|---|---|---|---|---|
| p01 | 1200 | 50.1% | 53.2 | 52.1 | 16.1 | 18 | 7.28 | 7 |
| p02 | 1200 | 48.5% | 54 | 53.9 | 17.4 | 17.1 | 6.93 | 6.92 |
| p03 | 1200 | 52.2% | 52.6 | 51.7 | 16.9 | 17 | 6.98 | 6.82 |
| p04 | 1200 | 52.5% | 51.1 | 50.6 | 18.1 | 17.8 | 6.87 | 7.07 |
| p05 | 1200 | 50.8% | 58.5 | 57.9 | 16.1 | 15.8 | 7.42 | 7.04 |
| p06 | 1200 | 50.6% | 53.6 | 53.9 | 17.4 | 16.9 | 6.88 | 6.71 |
| p07 | 1200 | 46.8% | 51.7 | 52.7 | 16.9 | 17.3 | 6.88 | 7.29 |
| p08 | 1200 | 48% | 50.2 | 50.7 | 17.4 | 18.3 | 6.75 | 7.26 |
| p09 | 1200 | 51.5% | 62.1 | 61.6 | 14.7 | 14.9 | 6.92 | 6.55 |
| p10 | 1200 | 51.8% | 55.7 | 55.1 | 17.7 | 15.8 | 6.52 | 6.58 |
| p11 | 1200 | 49% | 56.2 | 56.1 | 15.7 | 17.5 | 6.64 | 6.93 |
| p12 | 1200 | 51.5% | 56.3 | 55.2 | 16.6 | 16.5 | 7.04 | 7.03 |

## Faces
| Face | Rolled | Skipped | Skip rate |
|---|---|---|---|
| straight | 41878 | 46 | 0.1% |
| curve | 41730 | 36 | 0.1% |
| switch | 10756 | 25 | 0.2% |
| halt | 10508 | 0 | 0% |
| cross | 10536 | 38 | 0.4% |
| dcurve | 10592 | 46 | 0.4% |
| bridge | 7112 | 1 | 0% |
| tunnel | 6986 | 3 | 0% |
| wand | 6904 | 0 | 0% |
| owl | 6992 | 14 | 0.2% |
| floo | 6896 | 0 | 0% |
| willow | 7110 | 0 | 0% |

Wand placements: kind chosen, share

| Kind | Count | Share |
|---|---|---|
| straight | 1 | 0% |
| curve | 93 | 1.3% |
| switch | 183 | 2.7% |
| cross | 2 | 0% |
| dcurve | 0 | 0% |
| halt | 4767 | 69% |
| bridge | 723 | 10.5% |
| tunnelS | 631 | 9.1% |
| tunnelC | 504 | 7.3% |

## Orders
| Order | In play | Fulfilled by >=1 | By both | Same round | Mean round of first |
|---|---|---|---|---|---|
| fourColours | 909 | 93% | 69.1% | 27.1% | 4.5 |
| sixStations | 929 | 93.8% | 70.7% | 27.6% | 4.4 |
| directHogwarts | 914 | 97.6% | 82.3% | 30.6% | 2.6 |
| hogwartsLoop | 877 | 93.4% | 49.3% | 15.1% | 2.6 |
| twoBridges | 1067 | 43.9% | 18.1% | 31% | 5.4 |
| twoTunnels | 1076 | 44.6% | 22.4% | 34% | 5.4 |
| junctions | 1078 | 78.8% | 54.8% | 32% | 3.8 |
| threeHalts | 1106 | 59.9% | 56.4% | 89.3% | 4.7 |
| tidy | 1044 | 61.1% | 32.4% | 46.4% | 2.6 |

## Score distribution
mean 54.1, sd 16.9, p10 32, p50 55, p90 75; decided by <5: 24.5%; ties: 0.4%

```
   0-4    ## 33
   5-9    # 24
  10-14   ### 46
  15-19   ##### 88
  20-24   ###### 109
  25-29   ########## 182
  30-34   ################ 291
  35-39   #################### 354
  40-44   ########################## 476
  45-49   ################################ 587
  50-54   ###################################### 692
  55-59   ######################################## 725
  60-64   ##################################### 667
  65-69   ################################### 630
  70-74   ######################### 460
  75-79   ################# 304
  80-84   ########### 198
  85-89   ##### 87
  90-94   ## 39
  95-99    3
 100-104   3
 105-109   1
 110-114   1
```

## Variants
| Opponent | Games | Standard win share |
|---|---|---|
| noDeliveries | 600 | 65.8% |
| oneColour | 600 | 61.9% |
| noOrders | 600 | 63.7% |
| tidyOnly | 600 | 53.7% |
| haltLover | 600 | 55.4% |
