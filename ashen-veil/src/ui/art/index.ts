import type { FC } from 'react';
import type { BackdropId, PortraitId } from '../../content/artIds';
import { BACKDROPS as BACKDROP_MAP } from './backdrops/backdrops';
import { PORTRAITS_MAJOR } from './portraits/major';
import { PORTRAITS_MINOR } from './portraits/minor';
import type { ArtProps } from './types';

export const PORTRAITS: Record<PortraitId, FC<ArtProps>> = { ...PORTRAITS_MAJOR, ...PORTRAITS_MINOR };
export const BACKDROPS: Record<BackdropId, FC<ArtProps>> = BACKDROP_MAP;
export { CardArt } from './cardArt/CardArt';
export { RELIC_ICONS } from './icons/relicIcons';
export { STATUS_ICONS } from './icons/statusIcons';
export { INTENT_ICONS } from './icons/intentIcons';
export { NODE_ICONS } from './icons/nodeIcons';
export { UI_ICONS } from './icons/uiIcons';
