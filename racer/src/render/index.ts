// Public API of the render module (PLAN 2.3). Signatures are frozen; extra exports are fine.
export type { Renderer } from './renderer';
export { createRenderer, createRendererWith } from './renderer';
export type { RendererDebug, RendererOptions } from './renderer';
export { drawCarPreview, drawRegionThumb, drawTrackMinimap, trackOutline } from './previews';
export { mountRenderHarness } from './harness';
