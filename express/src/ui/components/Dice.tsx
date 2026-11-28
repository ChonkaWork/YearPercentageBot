import type { PointerEvent as RPE } from 'react';
import type { Dice as DiceT } from '../../shared/types';
import { MagicIcon } from '../board/MagicIcons';
import { PieceIcon } from '../board/PieceGlyph';
import { UK } from '../../content/uk';
import { CheckIcon } from './Icons';

interface Props {
  dice: DiceT;
  used: boolean[];
  dead: boolean[];
  selected: number | null;
  tumbleKey: string;
  tumble: boolean;
  hidden: boolean;
  onSelect(i: 0 | 1 | 2 | 3): void;
  onDown(i: 0 | 1 | 2 | 3, e: RPE): void;
}

export function DiceRow({ dice, used, dead, selected, tumbleKey, tumble, hidden, onSelect, onDown }: Props) {
  return (
    <div className="dice" data-testid="dice">
      {([0, 1, 2, 3] as const).map((i) => {
        const magic = i === 3;
        const label = magic ? UK.magic[dice.magic] : UK.pieces[dice.track[i as 0 | 1 | 2]];
        return (
          <button
            key={i}
            type="button"
            className={`die${magic ? ' magic' : ''}${selected === i ? ' sel' : ''}${used[i] ? ' used' : ''}${dead[i] && !used[i] ? ' dead' : ''}${hidden ? ' hidden' : ''}`}
            data-testid={`die-${i}`}
            data-face={magic ? dice.magic : dice.track[i as 0 | 1 | 2]}
            data-used={used[i] ? '1' : '0'}
            aria-label={label}
            aria-pressed={selected === i}
            onClick={() => onSelect(i)}
            onPointerDown={(e) => onDown(i, e)}
          >
            <span key={tumbleKey} className={`cube${tumble ? ' tumble' : ''}`} style={{ animationDelay: `${i * 80}ms` }}>
              {magic ? <MagicIcon face={dice.magic} size={42} /> : <PieceIcon kind={dice.track[i as 0 | 1 | 2]} size={42} />}
            </span>
            {used[i] && <span className="tick"><CheckIcon /></span>}
          </button>
        );
      })}
    </div>
  );
}
