// Fullscreen with silent fallback (PLAN 5.2). Every function is safe to call anywhere and never throws.
// Unlike racer, there is no orientation lock: the game is portrait first.
interface FsDoc {
  fullscreenEnabled?: boolean;
  webkitFullscreenEnabled?: boolean;
  fullscreenElement?: Element | null;
  webkitFullscreenElement?: Element | null;
  documentElement?: FsEl;
  exitFullscreen?: () => Promise<void> | void;
  webkitExitFullscreen?: () => Promise<void> | void;
  addEventListener?: (t: string, cb: () => void) => void;
  removeEventListener?: (t: string, cb: () => void) => void;
}
interface FsEl {
  requestFullscreen?: (o?: { navigationUI: string }) => Promise<void> | void;
  webkitRequestFullscreen?: (o?: { navigationUI: string }) => Promise<void> | void;
}

const doc = (): FsDoc | null => ((globalThis as { document?: unknown }).document as FsDoc | undefined) ?? null;

export function fullscreenSupported(): boolean {
  const d = doc();
  return !!d && !!(d.fullscreenEnabled || d.webkitFullscreenEnabled);
}

export function isFullscreen(): boolean {
  const d = doc();
  return !!d && !!(d.fullscreenElement || d.webkitFullscreenElement);
}

/** Must be called synchronously from a tap/click handler. */
export async function enterFullscreen(el?: HTMLElement): Promise<'fullscreen' | 'fallback'> {
  try {
    const d = doc();
    const target = (el ?? d?.documentElement) as FsEl | undefined;
    if (!d || !target) return 'fallback';
    // The request itself runs synchronously (before the first await) to stay inside the gesture.
    if (target.requestFullscreen) await target.requestFullscreen.call(target, { navigationUI: 'hide' });
    else if (target.webkitRequestFullscreen) await target.webkitRequestFullscreen.call(target, { navigationUI: 'hide' });
    else return 'fallback';
    return 'fullscreen';
  } catch {
    return 'fallback';
  }
}

export async function exitFullscreen(): Promise<void> {
  try {
    const d = doc();
    if (!d || !isFullscreen()) return;
    if (d.exitFullscreen) await d.exitFullscreen();
    else if (d.webkitExitFullscreen) await d.webkitExitFullscreen();
  } catch {
    /* ignore */
  }
}

export function onFullscreenChange(cb: () => void): () => void {
  const d = doc();
  if (!d?.addEventListener) return () => {};
  d.addEventListener('fullscreenchange', cb);
  d.addEventListener('webkitfullscreenchange', cb);
  return () => {
    d.removeEventListener?.('fullscreenchange', cb);
    d.removeEventListener?.('webkitfullscreenchange', cb);
  };
}
