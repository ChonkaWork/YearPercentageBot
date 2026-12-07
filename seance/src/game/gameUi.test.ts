import { beforeEach, describe, expect, it } from 'vitest';
import { handKey } from './compose.ts';
import { useGameUi } from './gameUi.ts';

const hand = (art: string[]) => ({ motifs: [], palettes: ['sea' as const, 'ink' as const, 'ash' as const], manners: [], art });

describe('the ghost\'s choice in the art deck', () => {
  beforeEach(() => useGameUi.getState().reset());
  it('keeps the chosen engraving while it is in the hand and drops it when the hand changes', () => {
    const ui = useGameUi.getState();
    ui.pickArt('e003');
    useGameUi.getState().pruneTo(hand(['e001', 'e003', 'e009']));
    expect(useGameUi.getState().art).toBe('e003');
    useGameUi.getState().pruneTo(hand(['e001', 'e002']));
    expect(useGameUi.getState().art).toBeNull();
  });
  it('the tint is the compose palette; a new hand without it drops that too', () => {
    const ui = useGameUi.getState();
    ui.tap('palette', 'sea');
    useGameUi.getState().pruneTo(hand(['e001']));
    expect(useGameUi.getState().compose.palette).toBe('sea');
    useGameUi.getState().pruneTo({ ...hand(['e001']), palettes: ['ink'] });
    expect(useGameUi.getState().compose.palette).toBeNull();
  });
  it('a hot-seat change of holder and a reset forget the engraving', () => {
    useGameUi.getState().pickArt('e004');
    useGameUi.getState().resetHolder();
    expect(useGameUi.getState().art).toBeNull();
    useGameUi.getState().pickArt('e004');
    useGameUi.getState().reset();
    expect(useGameUi.getState().art).toBeNull();
  });
  it('the hand key changes with the engravings', () => {
    expect(handKey(hand(['e001', 'e002']))).not.toBe(handKey(hand(['e001', 'e003'])));
  });
});
