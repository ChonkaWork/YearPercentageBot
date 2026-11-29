import type { BranchId, Rules } from './types';

export const HUB_PORT = 5221;
export const NAME_MAX = 16;
export const STORAGE = { name: 'office.name', session: 'office.session', local: 'office.local', speed: 'office.speed' } as const;
export const BRANCHES: BranchId[] = ['scranton', 'stamford', 'utica', 'nashua'];

/** The one ruleset there is (docs/PLAN.md 2). Numbers come from docs/BALANCE.md. */
export const RULES: Rules = {
  health: 40, handSize: 5, boardMax: 7,
  staffCost: 3, sellValue: 1, refreshCost: 1, shredCost: 1,
  stipend: [2, 2, 3, 3, 4, 4, 5],
  upCost: [4, 6, 7, 8],
  upDrop: 1,
  staffSlots: [3, 4, 4, 5, 5],
  cardSlots: 3,
  copies: [8, 7, 6, 5, 4],
  cardCopies: 3,
  starter: { coffee: 7, spam: 3 },
  pressureFrom: 9,
  maxRounds: 14,
  battleCap: 400,
};
export const BOT_READY_MS = 6000;       // solo: the bot says «ready» this long after the round started (docs/PLAN.md 9)
