import type { ComponentType } from 'react';
import type { ArtId } from '../../../shared/types';
import { Bottle } from './Bottle';
import { Choir } from './Choir';
import { ClockPlan } from './ClockPlan';
import { Portrait } from './Portrait';
import { TownMap } from './TownMap';

export interface ArtProps { labels: Record<string, string> }
export const ART: Record<ArtId, ComponentType<ArtProps>> = { bottle: Bottle, portrait: Portrait, choir: Choir, townmap: TownMap, clockplan: ClockPlan };
