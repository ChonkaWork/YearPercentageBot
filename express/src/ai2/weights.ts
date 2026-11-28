// Bot evaluation weights of «Нічний рейс» (PLAN-V2 5.1) and the search width. Tunable per PLAN-V2 5.5.
export interface Weights2 {
  future: number;
  piecesPerRound: number;
  transferCost: number;
  line: number;
  lineOpen: number;
  ribbon: number;
  castle: number;
  castleReach: number;
  quest: number;
  specialHold: number;
  mobility: number;
  /** Seeded evaluation noise (PLAN-V2 5.2); 0 only in deterministic tests. */
  noise: number;
  /** Greedy: a special is placed when it beats the current evaluation by more than this. */
  specialMin: number;
  /** Loose-end cost multiplier indexed by round (index 0 unused). */
  loose: number[];
  /** Multiplier of the network points of the board as it stands (1 default). */
  net?: number;
  /** Never place a special. */
  noSpecials?: boolean;
  /** Experiments: only these special kinds may be placed. */
  specialKinds?: string[];
  /** Values only rail: the free die and owl pick rail when legal, road line and road potential count 0. */
  railOnly?: boolean;
}

/** Search width of the strong bot (PLAN-V2 5.2). */
export const BEAM2 = 24;
/** Evaluation noise used by every sim match and by the solo opponent (PLAN-V2 5.2). */
export const SIM_NOISE = 0.6;

export const DEFAULT_WEIGHTS2: Weights2 = {
  future: 0.75, piecesPerRound: 4, transferCost: 1.5, line: 1, lineOpen: 0.3, ribbon: 0.6, castle: 1, castleReach: 0.3,
  quest: 1.1, specialHold: 5.5, mobility: 0.15, noise: 0, specialMin: 1.5,
  loose: [0, 0.15, 0.2, 0.3, 0.45, 0.65, 0.85, 1],
};

export const withNoise = (w: Weights2, noise: number): Weights2 => ({ ...w, loose: w.loose.slice(), noise });
