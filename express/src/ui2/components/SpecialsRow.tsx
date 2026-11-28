// The row of six special pieces (PLAN-V2 7.2, 2.4): 44 px tiles with a count «n з 3». A used kind is crossed out; all tiles are
// dimmed when this round's special is already placed or the game limit is reached. Test ids `specials-row`, `special-<kind>`,
// `specials-count`.
import type { PointerEvent as RPE } from 'react';
import { SPECIALS_PER_GAME } from '../../shared/constants2';
import { SPECIAL_KINDS } from '../../engine2/pieces';
import { specialsCountText, specialsHintText, UK2 } from '../../content2/uk2';
import type { SpecialKind } from '../../shared/types2';
import { PieceIcon2 } from '../board/Glyph2';

export interface SpecialsRowProps {
  /** `Player2.specialsUsed`: kinds already drawn this game. */
  used: readonly SpecialKind[];
  /** `specialsLeft(p).thisRound`: one special may still be placed this round. */
  thisRound: boolean;
  selected: SpecialKind | null;
  onSelect(kind: SpecialKind): void;
  onDown?(kind: SpecialKind, e: RPE): void;
}

export function SpecialsRow({ used, thisRound, selected, onSelect, onDown }: SpecialsRowProps) {
  const locked = !thisRound || used.length >= SPECIALS_PER_GAME;
  return (
    <div className={`specials2${locked ? ' locked' : ''}`} data-testid="specials-row" role="group" aria-label={`${UK2.specialsTitle}. ${specialsHintText()}`}>
      {SPECIAL_KINDS.map((k) => {
        const isUsed = used.includes(k);
        const disabled = isUsed || locked;
        return (
          <button
            key={k}
            type="button"
            className={`special2${selected === k ? ' sel' : ''}${isUsed ? ' used' : ''}`}
            data-testid={`special-${k}`}
            data-used={isUsed ? '1' : '0'}
            data-disabled={disabled ? '1' : '0'}
            aria-label={isUsed ? `${UK2.kind[k]} (${UK2.specialUsedMark})` : UK2.kind[k]}
            aria-pressed={selected === k}
            aria-disabled={disabled}
            onClick={() => { if (!disabled) onSelect(k); }}
            onPointerDown={onDown && !disabled ? (e) => onDown(k, e) : undefined}
          >
            <span className="tile-wrap"><PieceIcon2 kind={k} size={40} tile={false} /></span>
            {isUsed && <svg className="cross" viewBox="0 0 44 44" aria-hidden="true"><path d="M8 8L36 36M36 8L8 36" /></svg>}
          </button>
        );
      })}
      <span className="count2" data-testid="specials-count">{specialsCountText(used.length)}</span>
    </div>
  );
}
