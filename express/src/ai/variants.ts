// Weight sets for the degenerate-strategy checks (PLAN 4.2, B9/B10).
import { DEFAULT_WEIGHTS } from './weights';
import type { Weights } from './weights';

const w = (o: Partial<Weights>): Weights => ({ ...DEFAULT_WEIGHTS, loose: DEFAULT_WEIGHTS.loose.slice(), colour: { ...DEFAULT_WEIGHTS.colour }, ...o });

export const VARIANTS: Record<'noDeliveries' | 'oneColour' | 'noOrders' | 'tidyOnly' | 'haltLover', Weights> = {
  noDeliveries: w({ delivery: 0, future: 0 }),
  oneColour: w({ colour: { r: 1, g: 0, b: 0, y: 0 } }),
  noOrders: w({ order: 0 }),
  tidyOnly: w({ loose: [0, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5], mobility: 0 }),
  haltLover: w({ halt: 3 }),
};
export type VariantName = keyof typeof VARIANTS;
export const VARIANT_NAMES = Object.keys(VARIANTS) as VariantName[];
