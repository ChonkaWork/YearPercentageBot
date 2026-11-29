// Weight sets for the degenerate-strategy checks.
import { DEFAULT_WEIGHTS2 } from './weights';
import type { Weights2 } from './weights';

const w = (o: Partial<Weights2>): Weights2 => ({ ...DEFAULT_WEIGHTS2, loose: DEFAULT_WEIGHTS2.loose.slice(), ...o });

export const VARIANTS2: Record<'netOnly' | 'longOnly' | 'centreOnly' | 'tidyOnly' | 'noSpecials' | 'earlySpecials', Weights2> = {
  netOnly: w({ line: 0, lineOpen: 0, centre: 0 }),
  longOnly: w({ future: 0, net: 0, centre: 0 }),
  centreOnly: w({ future: 0, net: 0, line: 0, lineOpen: 0 }),
  tidyOnly: w({ loose: [0, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5], mobility: 0, lineOpen: 0 }),
  noSpecials: w({ noSpecials: true }),
  earlySpecials: w({ specialHold: 0 }),
};
export type VariantName2 = keyof typeof VARIANTS2;
export const VARIANT_NAMES2 = Object.keys(VARIANTS2) as VariantName2[];
