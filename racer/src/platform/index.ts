// WS0 stub. WS6 replaces the contents (keeping these exports and signatures).
export { Stage, useStageSize } from './Stage';

export function installViewportGuards(): void {
  // idempotent; WS6 implements 4.2
}
export function isTouchDevice(): boolean {
  return typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0;
}
export function fullscreenSupported(): boolean {
  return false;
}
export function isFullscreen(): boolean {
  return false;
}
export function enterFullscreen(_el?: HTMLElement): Promise<'fullscreen' | 'fallback'> {
  return Promise.resolve('fallback');
}
export function exitFullscreen(): Promise<void> {
  return Promise.resolve();
}
export function onFullscreenChange(_cb: () => void): () => void {
  return () => {};
}
export function requestWakeLock(): void {}
export function releaseWakeLock(): void {}
export function vibrate(_ms: number): void {}
