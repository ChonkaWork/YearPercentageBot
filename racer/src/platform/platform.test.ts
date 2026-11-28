import { afterEach, describe, expect, it, vi } from 'vitest';
import { enterFullscreen, exitFullscreen, fullscreenSupported, isFullscreen } from './fullscreen';
import { orientationMode, screenToStage, stageToScreen } from './orientation';
import { createGuardHandlers, ensureViewportMeta, installGuardsOn, VIEWPORT_CONTENT, type GuardDocLike, type MetaLike } from './viewport';
import { vibrate } from './haptics';
import { releaseWakeLock, requestWakeLock } from './wakeLock';

class Meta implements MetaLike {
  attrs: Record<string, string> = {};
  setAttribute(n: string, v: string): void {
    this.attrs[n] = v;
  }
}
function fakeDoc(existing?: Meta) {
  const metas: Meta[] = existing ? [existing] : [];
  const listeners: { type: string; opts: unknown }[] = [];
  const doc = {
    head: {
      querySelector: (sel: string) => (sel.includes('viewport') ? (metas.find((m) => m.attrs.name === 'viewport') ?? null) : null),
      appendChild: (m: Meta) => metas.push(m),
    },
    createElement: () => new Meta(),
    addEventListener: (type: string, _cb: unknown, opts?: unknown) => listeners.push({ type, opts }),
    querySelector: () => null,
  };
  return { doc: doc as unknown as GuardDocLike, metas, listeners };
}

describe('viewport meta', () => {
  it('creates the tag when missing', () => {
    const { doc, metas } = fakeDoc();
    ensureViewportMeta(doc);
    expect(metas).toHaveLength(1);
    expect(metas[0].attrs).toEqual({ name: 'viewport', content: VIEWPORT_CONTENT });
    expect(VIEWPORT_CONTENT).toContain('user-scalable=no');
    expect(VIEWPORT_CONTENT).toContain('viewport-fit=cover');
  });
  it('updates the existing tag', () => {
    const m = new Meta();
    m.setAttribute('name', 'viewport');
    m.setAttribute('content', 'width=device-width');
    const { doc, metas } = fakeDoc(m);
    ensureViewportMeta(doc);
    expect(metas).toHaveLength(1);
    expect(m.attrs.content).toBe(VIEWPORT_CONTENT);
  });
  it('installs guards once, with non-passive touchmove', () => {
    const { doc, listeners } = fakeDoc();
    installGuardsOn(doc);
    installGuardsOn(doc);
    const types = listeners.map((l) => l.type);
    expect(types.filter((t) => t === 'touchmove')).toHaveLength(1);
    for (const t of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'contextmenu', 'touchend', 'keydown']) expect(types).toContain(t);
    expect(listeners.find((l) => l.type === 'touchmove')?.opts).toEqual({ passive: false });
  });
});

describe('guard handlers', () => {
  const ev = (o: Record<string, unknown>) => ({ target: null, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...o });
  const inside = (sel: string) => ({ closest: (s: string) => (s === sel ? {} : null) });
  it('touchmove: multi-touch or inside play-area', () => {
    const h = createGuardHandlers({ querySelector: () => null });
    const a = ev({ touches: { length: 2 } });
    h.touchmove(a);
    expect(a.defaultPrevented).toBe(true);
    const b = ev({ touches: { length: 1 }, target: inside('.play-area') });
    h.touchmove(b);
    expect(b.defaultPrevented).toBe(true);
    const c = ev({ touches: { length: 1 }, target: inside('.menu') });
    h.touchmove(c);
    expect(c.defaultPrevented).toBe(false);
  });
  it('double tap inside play-area within 300 ms is prevented', () => {
    const h = createGuardHandlers({ querySelector: () => null });
    const t = inside('.play-area');
    const first = ev({ target: t, timeStamp: 1000 });
    h.touchend(first);
    const second = ev({ target: t, timeStamp: 1200 });
    h.touchend(second);
    const third = ev({ target: t, timeStamp: 1800 });
    h.touchend(third);
    expect([first.defaultPrevented, second.defaultPrevented, third.defaultPrevented]).toEqual([false, true, false]);
  });
  it('contextmenu inside the stage; arrows only when a play area exists', () => {
    const h = createGuardHandlers({ querySelector: () => ({}) });
    const c = ev({ target: inside('.stage') });
    h.contextmenu(c);
    expect(c.defaultPrevented).toBe(true);
    const k = ev({ code: 'ArrowDown' });
    h.keydown(k);
    expect(k.defaultPrevented).toBe(true);
    const none = createGuardHandlers({ querySelector: () => null });
    const k2 = ev({ code: 'Space' });
    none.keydown(k2);
    expect(k2.defaultPrevented).toBe(false);
  });
});

describe('orientation decision table', () => {
  const cases: [boolean, boolean, boolean, boolean, boolean][] = [
    // portrait, requireLandscape, forceRotate -> rotated, overlay
    [false, false, false, false, false],
    [false, false, true, false, false],
    [false, true, false, false, false],
    [false, true, true, false, false],
    [true, false, false, false, false],
    [true, false, true, false, false],
    [true, true, false, false, true],
    [true, true, true, true, false],
  ];
  it.each(cases)('portrait=%s require=%s force=%s', (portrait, requireLandscape, forceRotate, rotated, overlay) => {
    expect(orientationMode({ portrait, requireLandscape, forceRotate })).toEqual({ rotated, overlay });
  });
});

describe('rotated stage coordinates', () => {
  it('round trips and matches the CSS transform', () => {
    const vw = 412;
    for (const [sx, sy] of [[0, 0], [915, 0], [0, 412], [300, 123.5]]) {
      const s = stageToScreen(sx, sy, vw, true);
      const back = screenToStage(s.x, s.y, vw, true);
      expect(back.x).toBeCloseTo(sx);
      expect(back.y).toBeCloseTo(sy);
    }
    // stage top-left lands on the screen's top-right corner; stage x runs down the screen
    expect(stageToScreen(0, 0, vw, true)).toEqual({ x: vw, y: 0 });
    expect(stageToScreen(100, 0, vw, true)).toEqual({ x: vw, y: 100 });
    expect(screenToStage(5, 6, vw, false)).toEqual({ x: 5, y: 6 });
  });
});

describe('fullscreen', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('resolves fallback without a document or API', async () => {
    expect(fullscreenSupported()).toBe(false);
    expect(isFullscreen()).toBe(false);
    expect(await enterFullscreen()).toBe('fallback');
    await expect(exitFullscreen()).resolves.toBeUndefined();
    vi.stubGlobal('document', { documentElement: {} });
    expect(await enterFullscreen()).toBe('fallback');
  });
  it('resolves fallback when the request rejects or throws', async () => {
    vi.stubGlobal('document', { documentElement: { requestFullscreen: () => Promise.reject(new Error('denied')) } });
    expect(await enterFullscreen()).toBe('fallback');
    vi.stubGlobal('document', { documentElement: { requestFullscreen: () => { throw new Error('x'); } } });
    expect(await enterFullscreen()).toBe('fallback');
  });
  it('enters fullscreen, locks landscape, and survives a lock rejection', async () => {
    const lock = vi.fn(() => Promise.reject(new Error('nope')));
    const req = vi.fn(() => Promise.resolve());
    vi.stubGlobal('document', { fullscreenEnabled: true, documentElement: { requestFullscreen: req } });
    vi.stubGlobal('screen', { orientation: { lock } });
    expect(fullscreenSupported()).toBe(true);
    expect(await enterFullscreen()).toBe('fullscreen');
    expect(req).toHaveBeenCalledWith({ navigationUI: 'hide' });
    expect(lock).toHaveBeenCalledWith('landscape');
  });
  it('uses the webkit prefix', async () => {
    const req = vi.fn();
    vi.stubGlobal('document', { webkitFullscreenEnabled: true, documentElement: { webkitRequestFullscreen: req } });
    expect(await enterFullscreen()).toBe('fullscreen');
    expect(req).toHaveBeenCalled();
  });
});

describe('wake lock and haptics never throw', () => {
  it('works without any browser support', () => {
    expect(() => {
      requestWakeLock();
      releaseWakeLock();
      vibrate(15);
    }).not.toThrow();
  });
  it('vibrates when available', () => {
    const v = vi.fn();
    vi.stubGlobal('navigator', { vibrate: v });
    vibrate(15);
    expect(v).toHaveBeenCalledWith(15);
    vi.unstubAllGlobals();
  });
});
