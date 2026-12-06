// The contract between the clock (WS-B) and the screens that use it (docs/PLAN.md 5.1). Written in step 0; nobody changes it without PLAN.md.
import type { Hands, ItemId, RosetteId, Side, SignId } from '../shared/types.ts';

export type PartId = 'dial' | 'rosette0' | 'rosette1' | 'rosette2' | 'rosette3' | 'drawer' | 'backdoor' | 'plate' | 'bflap' | 'letter' | 'under';
export interface ClockModel {
  side: Side;
  hands: Hands;                         // what to show; a change animates
  preview: Hands | null;                // past, while the hands sheet is open: shown instead of `hands`, no animation
  signs: (SignId | null)[];             // 12, hour 1..12
  rosettes: (RosetteId | null)[];       // 4, left to right
  pressed: number;                      // 0..3 presses in the current attempt: only for the dots under the canvas, the rosettes themselves show nothing
  drawer: 'locked' | 'unlocked';
  drawerOpen: boolean;                  // ui state
  drawerItem: ItemId | null;
  keyInDrawer: boolean;
  backOpen: boolean;                    // ui state (present)
  bFlap: 'shut' | 'open';
  tilted: boolean;                      // ui state (present): the underside faces the camera
  inscriptions: { maker: string; under: string[]; plate: string[] };
}
export interface ClockProps {
  model: ClockModel;
  reducedMotion: boolean;
  onTap(part: PartId): void;
  onHandle?(handle: ClockHandle | null): void;
}
export interface CameraState { azimuth: number; polar: number; distance: number; target: [number, number, number] }
export interface SceneStats { kind: '3d' | 'flat'; frames: number; drawCalls: number; triangles: number; lastFrameMs: number; idle: boolean; pixelRatio: number }
export interface ClockHandle {
  kind: '3d' | 'flat';
  resetView(which: 'front' | 'back'): void;
  partPoint(part: PartId): { x: number; y: number } | null;   // client coordinates of the middle of a part, null when it cannot be tapped now
  pick(x: number, y: number): PartId | null;                   // what a tap there would hit
  camera(): CameraState;
  setCamera(c: Partial<CameraState>): void;
  stats(): SceneStats;
}
