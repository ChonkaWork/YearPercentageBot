import type { ReactNode } from 'react';

export type ExState = 'awake' | 'fresh' | 'act' | 'back';
export type Mood = 'calm' | 'glad' | 'doze';
export type Figure = (state: ExState) => ReactNode;
