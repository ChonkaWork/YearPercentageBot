// Bots of «Нічний рейс» (PLAN-V2 5.1, 5.2). Imports `shared`, `engine2`, `content2` only.
export { botRound2, fastLegalActions } from './bot';
export type { BotLevel2 } from './bot';
export { evaluate2, evalCtx, evalWork } from './eval';
export { BEAM2, DEFAULT_WEIGHTS2, SIM_NOISE, withNoise } from './weights';
export type { Weights2 } from './weights';
export { VARIANTS2, VARIANT_NAMES2 } from './variants';
export type { VariantName2 } from './variants';
