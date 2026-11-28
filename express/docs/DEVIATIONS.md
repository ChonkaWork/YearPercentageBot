# Deviations and interpretations

Where PLAN.md is ambiguous the engine takes the reading closest to sections 1 and 1.9. Each entry says what and why.

## WS1 (engine)

- **Station-station and station-depot adjacency.** 1.6 says nodes are joined when "each has an exit facing the other
  (stations and the depot have exits on all sides)". 1.2 says adjacent stations "would not be connected to each other
  directly". The engine follows 1.2: stations and the depot are never joined to each other by adjacency alone; only a piece
  exit joins them.
- **`cycles`** is `E - V + C` over the whole track-only graph (all components, not only N). `loop` completions therefore
  also fire for a loop outside N.
- **`analysis.piecesInN`** counts a piece whose at least one group is in N (so one half of a `dcurve` counts it), as 1.8 defines "in N".
- **`reset` with nothing pending** returns `nothing_to_undo`, like `undo`.
- **Auto-pass of the willow phase.** A player with no legal target counts as "picked" while their `willowPick` stays `null`.
  The check runs after every pick and also when a round starts (`newGame`, end of round), so a round in which nobody has a legal
  target goes straight to `place`.
- **`legalActions` / `hasLegalAction`** return `[]` / `false` when the phase is not `place`, the seat is done or the die is used.
  `legalActions` lists distinct rotations only (`distinctRots`); `applyIntent` accepts any rotation that passes `canPlace`.
- **Merged completions (5.4).** When one action produces a `pair` and an `order`, the `order` completion reuses the first
  pair's `from`/`to` so the director plays one run and then the order fanfare. `diffCompletions` returns
  pairs (r, g, b, y), then orders (in `orders` order), then the loop.
- **`pair.from`** is the station with the shorter `routeBetween` from the depot (tie: lower cell).
- **Routes.** `routeBetween` returns one step per visited node. A cell can appear twice only if the route uses both groups of a
  `dcurve`. `enter`/`exit` are the sides of that cell facing the previous/next cell. `to` or `from` may be a piece cell (order
  completions); the route then ends/starts in the middle of that piece (a half segment of length 50). `from === to` gives one step.
  A Floo edge is a step with `floo: true` and `exit: null`; the next step has `enter: null`.
- **`loopThrough`** returns the shortest track cycle through the cell, starting and ending at it.
- **Orders `progress`** is a heuristic in `[0, 0.95]` while unfulfilled and exactly 1 when fulfilled; it is monotone when pieces are only added
  (except `tidy`, which drops when an added piece creates a second loose end).
- **Serialisation** is plain JSON of the state; `decodeGame` rebuilds the state from validated fields (extra fields are dropped)
  and also checks consistency (pieces not on stations/depot, fireplaces on stations, `phase over` iff `final` and `winner` are set,
  a map has 8 stations, 2 per colour, exactly one Hogwarts).
- **Extra exports** beyond 2.3: `PIECE_KINDS`, `opposite`, `groupsOf`, `exitMask`, `groupIndexOf`, `isTunnel`, `buildGraph`,
  `UnionFind`, `COLORS`, `decideWinner`, `ORDER_GROUP`, `mapIndex`, `pieceGrid`, `hogwartsCell`, `canPlaceFast`, `exitConnected`.
