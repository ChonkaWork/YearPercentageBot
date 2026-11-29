import { afterEach, describe, expect, it, vi } from 'vitest';
import { enterFullscreen, exitFullscreen, fullscreenSupported, isFullscreen } from './fullscreen';
import { createGuardHandlers, ensureViewportMeta, installGuardsOn, PLAY_AREA_SELECTOR, VIEWPORT_CONTENT, type GuardDocLike, type MetaLike } from './viewport';
import { HAPTICS, vibrate } from './haptics';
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
    expect(metas[0]!.attrs).toEqual({ name: 'viewport', content: VIEWPORT_CONTENT });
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
  const field = { tagName: 'INPUT', closest: () => null };

  it('touchmove: multi-touch or inside the play area', () => {
    const h = createGuardHandlers({ querySelector: () => null });
    const a = ev({ touches: { length: 2 } });
    h.touchmove(a);
    expect(a.defaultPrevented).toBe(true);
    const b = ev({ touches: { length: 1 }, target: inside(PLAY_AREA_SELECTOR) });
    h.touchmove(b);
    expect(b.defaultPrevented).toBe(true);
    const c = ev({ touches: { length: 1 }, target: inside('.menu') });
    h.touchmove(c);
    expect(c.defaultPrevented).toBe(false);
  });

  it('double tap inside the play area within 300 ms is prevented', () => {
    const h = createGuardHandlers({ querySelector: () => null });
    const t = inside(PLAY_AREA_SELECTOR);
    const first = ev({ target: t, timeStamp: 1000 });
    h.touchend(first);
    const second = ev({ target: t, timeStamp: 1200 });
    h.touchend(second);
    const third = ev({ target: t, timeStamp: 1800 });
    h.touchend(third);
    expect([first.defaultPrevented, second.defaultPrevented, third.defaultPrevented]).toEqual([false, true, false]);
  });

  it('long-press callout is blocked outside text fields only', () => {
    const h = createGuardHandlers({ querySelector: () => null });
    const outside = ev({ target: { closest: () => null } });
    h.contextmenu(outside);
    expect(outside.defaultPrevented).toBe(true);
    const typing = ev({ target: field });
    h.contextmenu(typing);
    expect(typing.defaultPrevented).toBe(false);
  });

  it('arrows and space scroll only when a play area exists, never inside a text field', () => {
    const h = createGuardHandlers({ querySelector: () => ({}) });
    const k = ev({ code: 'ArrowDown' });
    h.keydown(k);
    expect(k.defaultPrevented).toBe(true);
    const none = createGuardHandlers({ querySelector: () => null });
    const k2 = ev({ code: 'Space' });
    none.keydown(k2);
    expect(k2.defaultPrevented).toBe(false);
    const k3 = ev({ code: 'Space', target: field });
    h.keydown(k3);
    expect(k3.defaultPrevented).toBe(false);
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

  it('enters fullscreen without touching the orientation', async () => {
    const lock = vi.fn(() => Promise.resolve());
    const req = vi.fn(() => Promise.resolve());
    vi.stubGlobal('document', { fullscreenEnabled: true, documentElement: { requestFullscreen: req } });
    vi.stubGlobal('screen', { orientation: { lock } });
    expect(fullscreenSupported()).toBe(true);
    expect(await enterFullscreen()).toBe('fullscreen');
    expect(req).toHaveBeenCalledWith({ navigationUI: 'hide' });
    expect(lock).not.toHaveBeenCalled();
  });

  it('uses the webkit prefix', async () => {
    const req = vi.fn();
    vi.stubGlobal('document', { webkitFullscreenEnabled: true, documentElement: { webkitRequestFullscreen: req } });
    expect(await enterFullscreen()).toBe('fullscreen');
    expect(req).toHaveBeenCalled();
  });
});

describe('wake lock and haptics', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('never throw without any browser support', () => {
    expect(() => {
      requestWakeLock();
      releaseWakeLock();
      vibrate(15);
      vibrate(HAPTICS.complete);
    }).not.toThrow();
  });

  it('vibrates with a number or a pattern when available', () => {
    const v = vi.fn();
    vi.stubGlobal('navigator', { vibrate: v });
    vibrate(15);
    expect(v).toHaveBeenLastCalledWith(15);
    vibrate([20, 40, 20]);
    expect(v).toHaveBeenLastCalledWith([20, 40, 20]);
  });

  it('keeps the PLAN 5.2 haptic table', () => {
    expect(HAPTICS).toEqual({ select: 8, confirm: 15, complete: [20, 40, 20], error: 30 });
  });

  it('a throwing vibrate API is swallowed', () => {
    vi.stubGlobal('navigator', { vibrate: () => { throw new Error('blocked'); } });
    expect(() => vibrate(8)).not.toThrow();
  });
});
