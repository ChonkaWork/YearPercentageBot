# Balance report
Generated: 2026-11-29  commit: ebccf96  games: 3000  bot: strong (BEAM 30)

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
| MAPGEN | {"lakeCells":4,"forestCells":4,"sameColourMinDist":6,"sameColourMaxDist":12,"stationDepotMinDist":5} |
| BEAM | 30 |
| bot weights | {"delivery":1,"future":0.7,"piecesPerRound":2.5,"halt":0.8,"order":0.6,"mobility":0.15,"loose":[0,1,1,1,1,1.2,1.3,1.3],"pieceCost":1,"plainCost":1,"terrainCost":3,"colour":{"r":1,"g":1,"b":1,"y":1}} |
| ORDER_POOL | 9 |

## Targets
| # | Metric | Target | Result | Pass |
|---|---|---|---|---|
| B1 | Win share of map A, every shipped pair | 47-53% | 46.5-53.6% (12 pairs, 1200 games each) | NO |
| B2 | Win share of seat 0 | 49-51% | 51.3% | NO |
| B3 | Mean final score | 50-85 | 55.7 | yes |
| B4 | SD of final score | 8-24 | 20.5 | yes |
| B5 | Games decided by fewer than 5 points | 25-50% | 18.6% | NO |
| B6 | Exact ties | under 7% | 0.1% | yes |
| B7 | Strong beats greedy | at least 65% | 96.2% | yes |
| B8 | Greedy beats random | at least 90% | 99.3% | yes |
| B9 | Standard strong beats noDeliveries, oneColour, tidyOnly, haltLover | at least 65% each | noDeliveries 69.2%, oneColour 63.6%, tidyOnly 47.3%, haltLover 49.9% | NO |
| B10 | Standard strong beats noOrders | 55-85% | 58.3% | yes |
| B11 | Point sources (share of positive points) | deliveries 45-70, orders 12-30, halts 8-26 | deliveries 49.5, orders 25.5, halts 25 | yes |
| B12 | Mean loose-end penalty | 2-8 | 7.4 | yes |
| B13 | Skip rate per face | under 10% each, under 4% for straight and curve | worst cross 0%, straight 0%, curve 0% | yes |
| B14 | Mean dice skipped per player per game | at most 1.5 | 0 | yes |
| B15 | Order fulfilled by at least one player (share of games in play) | 25-92% each | fourColours 81.7, sixStations 87.8, directHogwarts 96.3, hogwartsLoop 89.7, twoBridges 47.7, twoTunnels 53.3, junctions 86.5, threeHalts 70.3, tidy 53.8 | NO |
| B16 | Order: both fulfil in the same round (among fulfilled) | under 55% each | fourColours 18.4, sixStations 18.5, directHogwarts 19.4, hogwartsLoop 10.8, twoBridges 23.6, twoTunnels 29.3, junctions 32.5, threeHalts 90.9, tidy 40.6 | NO |
| B17 | Mean colours delivering at game end | 2.2-3.6 | 3.37 | yes |
| B18 | Mean round of first delivery | 2.0-4.0 | 3.32 | yes |
| B19 | Largest share of one kind among wand placements | at most 60% | 73.6% | NO |

## Map pairs
| Pair | Games | Win share A | Mean A | Mean B | SD A | SD B | Loose A | Loose B |
|---|---|---|---|---|---|---|---|---|
| p01 | 1200 | 52.8% | 52.7 | 53 | 19 | 17.8 | 6.67 | 6.87 |
| p02 | 1200 | 52.1% | 58.6 | 58 | 20.7 | 20.5 | 7.56 | 7.51 |
| p03 | 1200 | 50.1% | 59.7 | 59.4 | 18.8 | 19.1 | 7.32 | 7.19 |
| p04 | 1200 | 48.4% | 60.3 | 60.7 | 18.6 | 20.1 | 7.9 | 7.7 |
| p05 | 1200 | 52.9% | 50.1 | 48.9 | 20.2 | 19.7 | 7.28 | 7.24 |
| p06 | 1200 | 48.9% | 58.5 | 58.3 | 19.4 | 20.2 | 7.52 | 6.97 |
| p07 | 1200 | 53.6% | 62.7 | 63 | 21.1 | 18.1 | 7.04 | 7.83 |
| p08 | 1200 | 50.4% | 52.9 | 53.4 | 21 | 21.8 | 7.77 | 7.3 |
| p09 | 1200 | 53.6% | 61.6 | 61 | 20.1 | 18.7 | 7.45 | 6.96 |
| p10 | 1200 | 53.6% | 53.4 | 51.7 | 19.2 | 19.6 | 6.87 | 7.62 |
| p11 | 1200 | 46.5% | 57.1 | 58.4 | 20.2 | 19.9 | 7.69 | 7.18 |
| p12 | 1200 | 50.3% | 56.4 | 54 | 19.2 | 22.7 | 7.24 | 7.58 |

## Faces
| Face | Rolled | Skipped | Skip rate |
|---|---|---|---|
| straight | 47816 | 9 | 0% |
| curve | 47718 | 5 | 0% |
| switch | 12242 | 0 | 0% |
| halt | 12076 | 0 | 0% |
| cross | 11992 | 4 | 0% |
| dcurve | 12156 | 3 | 0% |
| bridge | 8762 | 0 | 0% |
| tunnel | 8676 | 2 | 0% |
| wand | 8488 | 0 | 0% |
| owl | 8762 | 2 | 0% |
| floo | 4538 | 0 | 0% |
| willow | 8774 | 0 | 0% |

Wand placements: kind chosen, share

| Kind | Count | Share |
|---|---|---|
| straight | 8 | 0.1% |
| curve | 129 | 1.5% |
| switch | 129 | 1.5% |
| cross | 1 | 0% |
| dcurve | 0 | 0% |
| halt | 6251 | 73.6% |
| bridge | 624 | 7.4% |
| tunnelS | 714 | 8.4% |
| tunnelC | 632 | 7.4% |

## Orders
| Order | In play | Fulfilled by >=1 | By both | Same round | Mean round of first |
|---|---|---|---|---|---|
| fourColours | 909 | 81.7% | 45.9% | 18.4% | 5.5 |
| sixStations | 929 | 87.8% | 51% | 18.5% | 5.4 |
| directHogwarts | 914 | 96.3% | 68.1% | 19.4% | 3.3 |
| hogwartsLoop | 877 | 89.7% | 42.6% | 10.8% | 3.1 |
| twoBridges | 1067 | 47.7% | 17.1% | 23.6% | 6.2 |
| twoTunnels | 1076 | 53.3% | 26.3% | 29.3% | 6.1 |
| junctions | 1078 | 86.5% | 65.3% | 32.5% | 4.3 |
| threeHalts | 1106 | 70.3% | 67.1% | 90.9% | 5 |
| tidy | 1044 | 53.8% | 26.4% | 40.6% | 2.7 |

## Score distribution
mean 55.7, sd 20.5, p10 28, p50 57, p90 81; decided by <5: 18.6%; ties: 0.1%

```
   0-4    #### 57
   5-9    #### 63
  10-14   ##### 76
  15-19   ####### 105
  20-24   ############ 168
  25-29   ############### 221
  30-34   ################### 274
  35-39   ###################### 316
  40-44   ########################## 383
  45-49   ################################## 492
  50-54   ####################################### 575
  55-59   ##################################### 536
  60-64   ####################################### 567
  65-69   ######################################## 583
  70-74   ################################## 493
  75-79   ######################### 362
  80-84   ##################### 307
  85-89   ############## 197
  90-94   ######## 119
  95-99   #### 63
 100-104  ## 31
 105-109   7
 110-114   5
```

## Variants
| Opponent | Games | Standard win share |
|---|---|---|
| noDeliveries | 600 | 69.2% |
| oneColour | 600 | 63.6% |
| noOrders | 600 | 58.3% |
| tidyOnly | 600 | 47.3% |
| haltLover | 600 | 49.9% |
