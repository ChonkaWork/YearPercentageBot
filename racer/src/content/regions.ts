import type { RegionDef, RegionId } from '../shared/types';

export const REGIONS: RegionDef[] = [
  { id: 'saltglass', name: 'Saltglass Coast', tagline: 'Wide seaside boulevards at dawn.', unlockStars: 0, tracks: ['saltglass-1', 'saltglass-2', 'saltglass-3'] },
  { id: 'pinewake', name: 'Pinewake Highlands', tagline: 'Misty forest hills, crests and blind rises.', unlockStars: 4, tracks: ['pinewake-1', 'pinewake-2', 'pinewake-3'] },
  { id: 'ochre', name: 'Ochre Mesa', tagline: 'Desert canyons: long straights, hard hairpins.', unlockStars: 10, tracks: ['ochre-1', 'ochre-2', 'ochre-3'] },
  { id: 'neonhaven', name: 'Neonhaven', tagline: 'Night city, tight bends and wet overpasses.', unlockStars: 17, tracks: ['neonhaven-1', 'neonhaven-2', 'neonhaven-3'] },
  { id: 'frostfell', name: 'Frostfell Pass', tagline: 'Mountain pass, big drops, icy sweepers.', unlockStars: 25, tracks: ['frostfell-1', 'frostfell-2', 'frostfell-3'] },
  { id: 'afterglow', name: 'Afterglow Ring', tagline: 'Volcanic coast finale under the aurora.', unlockStars: 34, tracks: ['afterglow-1', 'afterglow-2', 'afterglow-3'] },
];

export function getRegion(id: RegionId): RegionDef {
  return REGIONS.find((r) => r.id === id) ?? REGIONS[0];
}
