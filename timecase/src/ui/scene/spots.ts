// Hotspots of the two scenes (docs/PLAN.md 11, viewBox px of the 360 x 420 scene) and the helpers that tell what each one holds.
import type { GameView, NodeStub, OpenNode, Side } from '../../shared/types';

export const SCENE_W = 360;
export const SCENE_H = 420;

export const HOTSPOTS: Record<Side, Record<string, [number, number, number, number]>> = {
  past: {
    clock: [136, 108, 88, 100], portrait: [256, 44, 80, 102], liqueur: [10, 170, 84, 84], journal: [258, 156, 94, 62],
    cabinet: [264, 222, 88, 92], tray: [30, 318, 96, 70], calendar: [140, 322, 70, 70], papers: [224, 340, 110, 60],
  },
  present: { clock: [130, 110, 100, 130], folder: [16, 280, 120, 90], index: [244, 150, 104, 150], lab: [220, 318, 124, 84] },
};

export type Entry = { id: string; kind: 'card' | 'doc'; title: string; opened: boolean; seq: number };

/** The nodes found at a spot: not yet opened ones first (in the order the view lists them), then opened ones, oldest first. */
export function entriesAt(v: GameView, spot: string): Entry[] {
  const at = `spot:${spot}`;
  const fresh = v.available.filter((n: NodeStub) => n.at === at).map((n, i): Entry => ({ id: n.id, kind: n.kind, title: n.title, opened: false, seq: -1000 + i }));
  const done = v.opened.filter((n: OpenNode) => n.at === at).map((n): Entry => ({ id: n.id, kind: n.kind, title: n.title, opened: true, seq: n.seq }));
  return [...fresh, ...done.sort((a, b) => a.seq - b.seq)];
}

/** A hotspot pulses while it holds something not opened yet; the clock also counts its parts. */
export function hasNew(v: GameView, spot: string): boolean {
  if (spot === 'clock') return v.available.some((n) => n.at.startsWith('part:'));
  return v.available.some((n) => n.at === `spot:${spot}`);
}

/** Spots whose sheet has more than the list of papers. */
export function hasExtras(v: GameView, spot: string): boolean {
  if (spot === 'tray') return v.tray !== null;
  if (spot === 'lab') return v.lab !== null;
  if (spot === 'cabinet') return entriesAt(v, spot).length === 0;
  return false;
}
