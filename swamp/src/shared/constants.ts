import type { Rules } from './types';

export const HUB_PORT = 5201;
export const NAME_MAX = 16;
export const STORAGE = { name: 'swamp.name', session: 'swamp.session', local: 'swamp.local' } as const;

/** The rules of the one ruleset there is (docs/PLAN.md 2). Numbers come from docs/BALANCE.md. */
export const RULES: Rules = { size: 6, rounds: 8, rowSize: 4, bonusCosy: 5, bonusFrugal: 5, headStart: 1 };
export const BOT_DELAY_MS = 900;        // a bot "thinks" this long before each pick
