// The game screens' own ui state (docs/PLAN.md 14, WS-A): compose, selected, zoom, the album, the running reveal and
// what the screen has already seen. Kept in its own store so that it does not depend on the shell's store layout;
// the debug API reaches it through `gameUiDebug`.
import { create } from 'zustand';
import type { MannerId, MotifId, PaletteId } from '../shared/types.ts';
import { EMPTY_COMPOSE, merge, prune, toggle, type Compose, type Row } from './compose.ts';
import type { RevealPlan, Stage } from './reveal.ts';
import type { Hand } from '../shared/types.ts';

export type ZoomTarget = { kind: 'memory'; i: number } | { kind: 'dream'; i: number } | { kind: 'hand'; i: number };
export interface RunningReveal { plan: RevealPlan; stage: Stage; startedAt: number }

interface GameUi {
  compose: Compose;
  art: string | null;               // art deck: the engraving chosen in the ghost's hand (the tint is `compose.palette`)
  selected: number | null;          // the medium's chosen card
  zoom: ZoomTarget | null;
  album: boolean;
  confirm: 'send' | 'draft' | null;
  reveal: RunningReveal | null;     // `shownRound` of the plan: the old round stays on screen while it runs
  seen: { game: number; seq: number } | null;       // the last event seq whose pick has been played (or skipped)
  arrived: { game: number; seq: number } | null;    // the last dream that was shown to the medium in the zoom
  roleShown: boolean;               // the role card was dismissed for this game
  /** a hot-seat holder change: nothing of the previous holder's screen carries over */
  resetHolder(): void;
  setCompose(c: Compose): void;
  pickArt(id: string | null): void;
  tap(row: Row, id: MotifId | PaletteId | MannerId): void;
  pruneTo(hand: Hand | null): void;
  select(card: number | null): void;
  openZoom(z: ZoomTarget | null): void;
  setAlbum(on: boolean): void;
  setConfirm(c: GameUi['confirm']): void;
  reset(): void;
}

export const useGameUi = create<GameUi>((set) => ({
  compose: EMPTY_COMPOSE, art: null, selected: null, zoom: null, album: false, confirm: null, reveal: null, seen: null, arrived: null, roleShown: false,
  resetHolder: () => set({ compose: EMPTY_COMPOSE, art: null, selected: null, zoom: null, album: false, confirm: null }),
  setCompose: (compose) => set({ compose }),
  pickArt: (art) => set({ art }),
  tap: (row, id) => set((s) => ({ compose: toggle(s.compose, row, id) })),
  pruneTo: (hand) => set((s) => {
    const next = prune(s.compose, hand);
    const art = s.art && hand?.art?.includes(s.art) ? s.art : null;
    return next.motif === s.compose.motif && next.palette === s.compose.palette && next.manner === s.compose.manner && art === s.art ? s : { compose: next, art };
  }),
  select: (selected) => set({ selected }),
  openZoom: (zoom) => set({ zoom }),
  setAlbum: (album) => set({ album }),
  setConfirm: (confirm) => set({ confirm }),
  reset: () => set({ compose: EMPTY_COMPOSE, art: null, selected: null, zoom: null, album: false, confirm: null, reveal: null, seen: null, arrived: null, roleShown: false }),
}));

/** `window.__seance.ui` (docs/PLAN.md 7.3). Indices are 0-based. */
export const gameUiDebug = {
  compose(c: Partial<{ motif: MotifId; palette: PaletteId; manner: MannerId }>): void { useGameUi.setState((s) => ({ compose: merge(s.compose, c) })); },
  select(card: number | null): void { useGameUi.getState().select(card); },
  art(id: string | null): void { useGameUi.getState().pickArt(id); },
  zoom(what: { memory: number } | { dream: number } | null): void {
    useGameUi.getState().openZoom(what === null ? null : 'memory' in what ? { kind: 'memory', i: what.memory } : { kind: 'dream', i: what.dream });
  },
  state(): unknown {
    const s = useGameUi.getState();
    return { compose: s.compose, art: s.art, selected: s.selected, zoom: s.zoom, album: s.album, confirm: s.confirm, reveal: s.reveal ? { card: s.reveal.plan.card, hit: s.reveal.plan.hit, stage: s.reveal.stage } : null };
  },
};

// a re-export of the type for the pure helper tests
export type { Compose };
