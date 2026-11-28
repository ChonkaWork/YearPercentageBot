export { REGIONS, getRegion } from './regions';
export { TRACKS, TRACK_TARGETS, getTrack, st, turn, hill, sweep } from './tracks';
export { CARS, getCar } from './cars';
export { PAINTS } from './paints';
export {
  starsForPlace,
  totalStars,
  totalBadges,
  isRegionUnlocked,
  isTrackUnlocked,
  isCarUnlocked,
  isPaintUnlocked,
  unlockedTrackMask,
  trackFromMask,
  computeOutcome,
  newUnlocks,
} from './campaign';
export type { OutcomeInput } from './campaign';
