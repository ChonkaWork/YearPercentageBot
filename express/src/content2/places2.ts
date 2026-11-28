// The ten named exits of the night map (PLAN-V2 2.1). Names are code-owned strings (section 9 tone).
import type { IconId } from '../content/places';
import type { Net, PlaceId2 } from '../shared/types2';

/** `icon: 'depot'` means the v1 depot drawing (`depotIcon()` of `ui/board/stationIcons`). */
export const PLACES2: Record<PlaceId2, { name: string; net: Net; icon: IconId | 'depot' }> = {
  platform: { name: 'Платформа 9¾', net: 'rail', icon: 'depot' },
  hogsmeade: { name: 'Гоґсмід', net: 'rail', icon: 'village' },
  gringotts: { name: 'Ґрінґотс', net: 'rail', icon: 'bank' },
  quidditch: { name: 'Квідичне поле', net: 'rail', icon: 'pitch' },
  shack: { name: 'Верескли́ва Халупа', net: 'rail', icon: 'shack' },
  cauldron: { name: 'Дірявий Казан', net: 'road', icon: 'pub' },
  privet: { name: 'Тисова вулиця, 4', net: 'road', icon: 'house' },
  burrow: { name: 'Барліг', net: 'road', icon: 'burrow' },
  godric: { name: 'Ґодрикова Долина', net: 'road', icon: 'valley' },
  diagon: { name: 'Алея Діаґон', net: 'road', icon: 'street' },
};
export const PLACE_IDS2: PlaceId2[] = ['platform', 'hogsmeade', 'gringotts', 'quidditch', 'shack',
  'cauldron', 'privet', 'burrow', 'godric', 'diagon'];
