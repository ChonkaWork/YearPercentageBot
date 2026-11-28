// The four dice of a round (PLAN-V2 7.2): rail die (silver ink on night blue), road die (amber ink), free die (half silver, half
// amber, the shape drawn in both), magic die (violet with gold ink). Tumble animation, used (dimmed with a tick) and dead (a small
// cross: no legal action) states. Test ids `die2-0`..`die2-3`.
import type { PointerEvent as RPE } from 'react';
import { UK2 } from '../../content2/uk2';
import type { Dice2 as DiceFaces, Kind2, Shape } from '../../shared/types2';
import { Glyph2 } from '../board/Glyph2';
import { OwlIcon, WandIcon } from './MagicIcons2';

export interface DiceRow2Props {
  dice: DiceFaces;
  /** Length 4: dice already used this round. */
  used: boolean[];
  /** Length 4: dice with no legal action (shown with a cross). */
  dead: boolean[];
  selected: number | null;
  /** A new key replays the tumble. */
  tumbleKey: string;
  tumble: boolean;
  hidden?: boolean;
  onSelect(i: 0 | 1 | 2 | 3): void;
  onDown?(i: 0 | 1 | 2 | 3, e: RPE): void;
}

const SHAPE_KINDS: Record<Shape, { rail: Kind2; road: Kind2 }> = {
  S: { rail: 'railS', road: 'roadS' },
  C: { rail: 'railC', road: 'roadC' },
  T: { rail: 'railT', road: 'roadT' },
};

const Tick = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const Cross = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;

/** The face of a die as SVG on a 100x100 tile. */
export function DieFace({ die, dice }: { die: 0 | 1 | 2 | 3; dice: DiceFaces }) {
  const bg = die === 3 ? '#3a2478' : '#1f2750';
  if (die === 0) return <svg className="face2" viewBox="0 0 100 100" aria-hidden="true"><Glyph2 kind={dice.rail} rot={0} flip={false} tone="die" bg={bg} /></svg>;
  if (die === 1) return <svg className="face2" viewBox="0 0 100 100" aria-hidden="true"><Glyph2 kind={dice.road} rot={0} flip={false} tone="die" bg={bg} /></svg>;
  if (die === 2) {
    const k = SHAPE_KINDS[dice.free];
    return (
      <svg className="face2" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <clipPath id="die2-clip-rail"><path d="M-10 -10 H110 L-10 110 Z" /></clipPath>
          <clipPath id="die2-clip-road"><path d="M110 -10 V110 H-10 Z" /></clipPath>
        </defs>
        <g clipPath="url(#die2-clip-rail)"><Glyph2 kind={k.rail} rot={0} flip={false} tone="die" bg={bg} /></g>
        <g clipPath="url(#die2-clip-road)"><Glyph2 kind={k.road} rot={0} flip={false} tone="die" bg={bg} /></g>
        <path d="M100 0 L0 100" stroke="#c9b693" strokeWidth={2.4} strokeDasharray="3 5" opacity={0.7} />
      </svg>
    );
  }
  const m = dice.magic;
  return (
    <svg className="face2" viewBox="0 0 100 100" aria-hidden="true">
      {m === 'owl' ? <OwlIcon /> : m === 'wand' ? <WandIcon /> : <Glyph2 kind={m} rot={m === 'stC' ? 1 : 0} flip={false} tone="die" bg={bg} />}
    </svg>
  );
}

const KIND_OF_DIE = (dice: DiceFaces, i: 0 | 1 | 2 | 3): string => (i === 0 ? dice.rail : i === 1 ? dice.road : i === 2 ? dice.free : dice.magic);
const CLASS = ['rail', 'road', 'free', 'magic'] as const;

export function DiceRow2({ dice, used, dead, selected, tumbleKey, tumble, hidden, onSelect, onDown }: DiceRow2Props) {
  return (
    <div className="dice2" data-testid="dice2">
      {([0, 1, 2, 3] as const).map((i) => {
        const label = i === 3 ? UK2.face[dice.magic] : i === 2 ? UK2.hint.free : UK2.kind[i === 0 ? dice.rail : dice.road];
        return (
          <button
            key={i}
            type="button"
            className={`die2 ${CLASS[i]}${selected === i ? ' sel' : ''}${used[i] ? ' used' : ''}${dead[i] && !used[i] ? ' dead' : ''}${hidden ? ' hidden' : ''}`}
            data-testid={`die2-${i}`}
            data-face={KIND_OF_DIE(dice, i)}
            data-used={used[i] ? '1' : '0'}
            data-dead={dead[i] && !used[i] ? '1' : '0'}
            aria-label={label}
            aria-pressed={selected === i}
            onClick={() => onSelect(i)}
            onPointerDown={onDown ? (e) => onDown(i, e) : undefined}
          >
            <span key={tumbleKey} className={`cube2${tumble ? ' tumble' : ''}`} style={{ animationDelay: `${i * 80}ms` }}>
              <DieFace die={i} dice={dice} />
            </span>
            {used[i] && <span className="tick2"><Tick /></span>}
            {dead[i] && !used[i] && <span className="dead2"><Cross /></span>}
          </button>
        );
      })}
    </div>
  );
}
