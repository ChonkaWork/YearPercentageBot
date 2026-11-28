import type { PlaceId } from '../shared/types';
import { UK } from './uk';

export type IconId = 'castle' | 'village' | 'street' | 'burrow' | 'hut' | 'shack' | 'valley'
  | 'bank' | 'pub' | 'pitch' | 'sweets' | 'house';

export const PLACES: Record<PlaceId, { name: string; icon: IconId }> = {
  hogwarts: { name: UK.places.hogwarts, icon: 'castle' },
  hogsmeade: { name: UK.places.hogsmeade, icon: 'village' },
  diagon: { name: UK.places.diagon, icon: 'street' },
  burrow: { name: UK.places.burrow, icon: 'burrow' },
  hagrid: { name: UK.places.hagrid, icon: 'hut' },
  shack: { name: UK.places.shack, icon: 'shack' },
  godric: { name: UK.places.godric, icon: 'valley' },
  gringotts: { name: UK.places.gringotts, icon: 'bank' },
  cauldron: { name: UK.places.cauldron, icon: 'pub' },
  quidditch: { name: UK.places.quidditch, icon: 'pitch' },
  honeydukes: { name: UK.places.honeydukes, icon: 'sweets' },
  privet: { name: UK.places.privet, icon: 'house' },
};

export const DEPOT_NAME: string = UK.depot;
