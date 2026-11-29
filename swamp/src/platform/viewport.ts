// Viewport guards : locked zoom, no double-tap zoom, no gesture zoom, no scroll keys.
// Everything takes a document-like object so it can be tested without a DOM.
export const VIEWPORT_CONTENT = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';

/** Elements marked with this attribute (the own board, PLAN 5.2) never scroll or double-tap zoom. the board and the rows carry it. */
export const PLAY_AREA_SELECTOR = "[data-play-area]";

export interface MetaLike {
  setAttribute(name: string, value: string): void;
}
export interface HeadDocLike {
  head: { querySelector(sel: string): MetaLike | null; appendChild(node: MetaLike): unknown };
  createElement(tag: string): MetaLike;
}

/** Finds or creates meta[name=viewport] and sets the locked-zoom content. */
export function ensureViewportMeta(doc: HeadDocLike): MetaLike {
  let m = doc.head.querySelector('meta[name="viewport"]');
  if (!m) {
    m = doc.createElement('meta');
    m.setAttribute('name', 'viewport');
    doc.head.appendChild(m);
  }
  m.setAttribute('content', VIEWPORT_CONTENT);
  return m;
}

interface TargetLike {
  closest?(sel: string): unknown;
  tagName?: string;
  isContentEditable?: boolean;
}
export interface EventLike {
  target: unknown;
  preventDefault(): void;
  touches?: { length: number };
  timeStamp?: number;
  code?: string;
}
export interface GuardDocLike extends HeadDocLike {
  addEventListener(type: string, cb: (e: never) => void, opts?: { passive: boolean } | boolean): void;
  querySelector(sel: string): unknown;
}

function within(target: unknown, sel: string): boolean {
  const t = target as TargetLike | null;
  return !!t && typeof t.closest === 'function' && !!t.closest(sel);
}

function isEditable(target: unknown): boolean {
  const t = target as TargetLike | null;
  const n = t?.tagName;
  return n === 'INPUT' || n === 'TEXTAREA' || n === 'SELECT' || !!t?.isContentEditable;
}

const SCROLL_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);
const DOUBLE_TAP_MS = 300;

export function createGuardHandlers(doc: { querySelector(sel: string): unknown }) {
  let lastTap = -Infinity;
  return {
    prevent(e: EventLike): void {
      e.preventDefault();
    },
    touchmove(e: EventLike): void {
      if ((e.touches?.length ?? 0) > 1 || within(e.target, PLAY_AREA_SELECTOR)) e.preventDefault();
    },
    contextmenu(e: EventLike): void {
      // no long-press callout anywhere except in text fields (the name box keeps paste)
      if (!isEditable(e.target)) e.preventDefault();
    },
    touchend(e: EventLike): void {
      if (!within(e.target, PLAY_AREA_SELECTOR)) return;
      const t = e.timeStamp ?? 0;
      if (t - lastTap < DOUBLE_TAP_MS) e.preventDefault();
      lastTap = t;
    },
    keydown(e: EventLike): void {
      if (isEditable(e.target)) return;
      if (e.code && SCROLL_KEYS.has(e.code) && doc.querySelector(PLAY_AREA_SELECTOR)) e.preventDefault();
    },
  };
}

const installedDocs = new WeakSet<object>();

export function installGuardsOn(doc: GuardDocLike): void {
  if (installedDocs.has(doc)) return;
  installedDocs.add(doc);
  ensureViewportMeta(doc);
  const h = createGuardHandlers(doc);
  const on = (type: string, cb: (e: EventLike) => void, passive = true): void =>
    doc.addEventListener(type, cb as (e: never) => void, passive ? undefined : { passive: false });
  on('gesturestart', h.prevent, false);
  on('gesturechange', h.prevent, false);
  on('gestureend', h.prevent, false);
  on('touchmove', h.touchmove, false);
  on('touchend', h.touchend, false);
  on('dblclick', h.prevent, false);
  on('contextmenu', h.contextmenu, false);
  on('keydown', h.keydown, false);
}

export function installViewportGuards(): void {
  if (typeof document === 'undefined') return;
  installGuardsOn(document as unknown as GuardDocLike);
}
