import type { CarDef, CarId } from '../shared/types';

export const CARS: CarDef[] = [
  { id: 'ember', name: 'Ember', shape: 'hatch', topSpeed: 64, accel: 11.0, grip: 1.0, boost: 0.2, unlockStars: 0, tier: 0 },
  { id: 'tidewing', name: 'Tidewing', shape: 'coupe', topSpeed: 66, accel: 12.0, grip: 1.15, boost: 0.18, unlockStars: 6, tier: 1 },
  { id: 'bruin', name: 'Bruin', shape: 'muscle', topSpeed: 71, accel: 10.5, grip: 0.88, boost: 0.24, unlockStars: 14, tier: 2 },
  { id: 'sable', name: 'Sable', shape: 'wedge', topSpeed: 72, accel: 13.0, grip: 1.08, boost: 0.2, unlockStars: 23, tier: 3 },
  { id: 'voltaic', name: 'Voltaic', shape: 'fastback', topSpeed: 74, accel: 15.5, grip: 1.0, boost: 0.16, unlockStars: 32, tier: 4 },
  { id: 'halcyon', name: 'Halcyon', shape: 'hyper', topSpeed: 79, accel: 14.0, grip: 1.05, boost: 0.24, unlockStars: 42, tier: 5 },
];

export function getCar(id: CarId): CarDef {
  return CARS.find((c) => c.id === id) ?? CARS[0];
}
