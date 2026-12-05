// Bot evaluation weights of «Нічний рейс» (classic rules) and the search width.
export interface Weights2 {
  /** Value of the networks the board could still join (potential), per point of gain. */
  future: number;
  piecesPerRound: number;
  transferCost: number;
  /** Per cell of the longest rail and road. */
  line: number;
  /** Bonus per open end of a longest line that can still grow. */
  lineOpen: number;
  /** Per filled central cell. */
  centre: number;
  /** Bonus for a special piece still in hand, per piece that can still be used. */
  specialHold: number;
  mobility: number;
  /** Seeded evaluation noise; 0 only in deterministic tests. */
  noise: number;
  /** Greedy: a special is placed when it beats the current evaluation by more than this. */
  specialMin: number;
  /** Error cost multiplier indexed by round (index 0 unused): an error can still be closed in early rounds. */
  loose: number[];
  /** Expansions: per point of the best river (cells + 3 for both ends at the edge) and per cell of the smallest lake. */
  river: number;
  lake: number;
  /** Expansions: credit for a river path with exactly one end at the edge (it may still reach the other one). */
  riverEdge: number;
  /** Expansions: an optional die is drawn only when it improves the evaluation by more than this. */
  expMin: number;
  /** Multiplier of the network points of the board as it stands (1 default). */
  net?: number;
  /** Never place a special. */
  noSpecials?: boolean;
  /** Experiments: only these special kinds may be placed. */
  specialKinds?: string[];
}

/** Search width of the strong bot. */
export const BEAM2 = 24;
/** Evaluation noise used by every sim match and by the solo opponent. */
export const SIM_NOISE = 0.6;

export const DEFAULT_WEIGHTS2: Weights2 = {
  future: 0.75, piecesPerRound: 4, transferCost: 1.5, line: 1, lineOpen: 0.3, centre: 1,
  specialHold: 3, mobility: 0.15, noise: 0, specialMin: 1.5, river: 1, lake: 1, riverEdge: 0.8, expMin: 0.05,
  loose: [0, 0.15, 0.2, 0.3, 0.45, 0.65, 0.85, 1],
};

export const withNoise = (w: Weights2, noise: number): Weights2 => ({ ...w, loose: w.loose.slice(), noise });
