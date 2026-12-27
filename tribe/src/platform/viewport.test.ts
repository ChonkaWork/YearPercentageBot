import { describe, expect, it } from 'vitest';
import { createGuardHandlers, installGuardsOn, VIEWPORT_CONTENT, type EventLike, type GuardDocLike } from './viewport.ts';

const event = (o: Partial<EventLike> & { inPlay?: boolean; tag?: string } = {}): EventLike & { prevented: boolean } => {
  const e = {
    prevented: false,
    target: { tagName: o.tag ?? 'DIV', closest: () => (o.inPlay ? {} : null) },
    preventDefault() { e.prevented = true; },
    ...(o.touches ? { touches: o.touches } : {}),
    ...(o.code ? { code: o.code } : {}),
  };
  return e;
};

describe('viewport guards', () => {
  const h = createGuardHandlers({ querySelector: () => ({}) });

  it('stops scrolling in the play area and pinching anywhere, not an ordinary swipe elsewhere', () => {
    const inside = event({ inPlay: true, touches: { length: 1 } }); h.touchmove(inside); expect(inside.prevented).toBe(true);
    const pinch = event({ touches: { length: 2 } }); h.touchmove(pinch); expect(pinch.prevented).toBe(true);
    const sheet = event({ touches: { length: 1 } }); h.touchmove(sheet); expect(sheet.prevented).toBe(false);
  });

  it('keeps the long-press menu in text fields only', () => {
    const card = event(); h.contextmenu(card); expect(card.prevented).toBe(true);
    const field = event({ tag: 'INPUT' }); h.contextmenu(field); expect(field.prevented).toBe(false);
  });

  it('locks the zoom and never cancels a tap, so a quick second tap still clicks', () => {
    const types: string[] = [];
    let content = '';
    const doc: GuardDocLike = {
      head: { querySelector: () => null, appendChild: (n) => n },
      createElement: () => ({ setAttribute: (name, value) => { if (name === 'content') content = value; } }),
      addEventListener: (type) => { types.push(type); },
      querySelector: () => null,
    };
    installGuardsOn(doc);
    installGuardsOn(doc);
    expect(content).toBe(VIEWPORT_CONTENT);
    expect(types.filter((t) => t === 'dblclick')).toHaveLength(1);
    expect(types).not.toContain('touchend');
    expect(types).not.toContain('touchstart');
  });
});
