// Small transient UI state that does not belong in the persisted store: hub reachability, debug flags, fast mode.
import { create } from 'zustand';

export interface UiState {
  hubError: boolean;
  fast: boolean;
  debug: boolean;
  setHubError(v: boolean): void;
  setFast(v: boolean): void;
}

export const useUi = create<UiState>((set) => ({
  hubError: false,
  fast: false,
  debug: false,
  setHubError: (hubError) => set({ hubError }),
  setFast: (fast) => set({ fast }),
}));
