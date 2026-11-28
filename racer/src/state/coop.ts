// The co-op loadout: its own car and paint choice (everything is unlocked in a room), falling back to the garage.
import { CAR_IDS, PAINT_COUNT } from '../shared/constants';
import type { CarId, Profile, Settings } from '../shared/types';

export function coopLoadout(profile: Pick<Profile, 'carId' | 'paint'>, settings: Pick<Settings, 'coopCar' | 'coopPaint'>): { carId: CarId; paint: number } {
  const carId: CarId = settings.coopCar !== '' && CAR_IDS.includes(settings.coopCar) ? settings.coopCar : profile.carId;
  const paint = Number.isInteger(settings.coopPaint) && settings.coopPaint >= 0 && settings.coopPaint < PAINT_COUNT ? settings.coopPaint : profile.paint;
  return { carId, paint };
}
