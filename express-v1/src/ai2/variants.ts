// Weight sets for the degenerate-strategy checks (PLAN-V2 5.2, N15-N18).
import { DEFAULT_WEIGHTS2 } from './weights';
import type { Weights2 } from './weights';

const w = (o: Partial<Weights2>): Weights2 => ({ ...DEFAULT_WEIGHTS2, loose: DEFAULT_WEIGHTS2.loose.slice(), ...o });

export const VARIANTS2: Record<'netOnly' | 'longOnly' | 'castleOnly' | 'tidyOnly' | 'noQuests' | 'noSpecials' | 'earlySpecials' | 'railOnly', Weights2> = {
  netOnly: w({ line: 0, lineOpen: 0, ribbon: 0, castle: 0, castleReach: 0, quest: 0 }),
  longOnly: w({ future: 0, net: 0, castle: 0, castleReach: 0, quest: 0, ribbon: 1.2 }),
  castleOnly: w({ future: 0, net: 0, line: 0, lineOpen: 0, ribbon: 0, quest: 0 }),
  tidyOnly: w({ loose: [0, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5], mobility: 0, lineOpen: 0 }),
  noQuests: w({ quest: 0 }),
  noSpecials: w({ noSpecials: true }),
  earlySpecials: w({ specialHold: 0 }),
  railOnly: w({ railOnly: true }),
};
export type VariantName2 = keyof typeof VARIANTS2;
export const VARIANT_NAMES2 = Object.keys(VARIANTS2) as VariantName2[];
